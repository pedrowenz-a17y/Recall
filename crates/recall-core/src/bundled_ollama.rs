//! The Windows installer owns a CPU-only Ollama process, separate from port 11434.
use crate::{App, Error, Result};
use std::{
    net::TcpListener,
    os::windows::process::CommandExt,
    path::PathBuf,
    process::{Child, Command, Stdio},
    time::Duration,
};
use tokio::sync::Mutex;

// Validate the IPC argument before starting Ollama or contacting its registry.
fn validate_download(model: &str) -> Result<()> {
    match model {
        "qwen2.5:1.5b" | "granite3.3:2b" => Ok(()),
        _ => Err(Error::user("Modelo indisponível para download no Recall.")),
    }
}

#[derive(Default)]
pub(crate) struct BundledOllama {
    server: Mutex<Option<Server>>,
    pull: Mutex<()>,
}

struct Server {
    child: Child,
    base: String,
}

impl Drop for Server {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

fn executable() -> Result<PathBuf> {
    let mut location = std::env::current_exe()?;
    location.pop();
    Ok(location.join("ollama/ollama.exe"))
}

impl Server {
    fn spawn() -> Result<Self> {
        let listener = TcpListener::bind(("127.0.0.1", 0))?;
        let host = listener.local_addr()?;
        let exe = executable()?;
        let mut command = Command::new(&exe);
        command
            .arg("serve")
            .current_dir(exe.parent().unwrap())
            .env("OLLAMA_HOST", host.to_string())
            .env("OLLAMA_NO_CLOUD", "1")
            .env("OLLAMA_NOPRUNE", "1")
            .env("OLLAMA_NUM_PARALLEL", "1")
            .env("OLLAMA_KEEP_ALIVE", "1m")
            .env_remove("OLLAMA_ORIGINS")
            .env_remove("OLLAMA_DEBUG")
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .creation_flags(0x08000000); // CREATE_NO_WINDOW
        drop(listener);
        let child = command.spawn().map_err(|_| {
            Error::user("Não foi possível iniciar o Ollama incluído. Reinstale o Recall.")
        })?;
        Ok(Self {
            child,
            base: format!("http://{host}"),
        })
    }
}

impl BundledOllama {
    pub(crate) async fn url(&self, client: &reqwest::Client, path: &str) -> Result<String> {
        let mut guard = self.server.lock().await;
        if let Some(server) = guard.as_mut()
            && server.child.try_wait()?.is_none()
        {
            return Ok(format!("{}{path}", server.base));
        }
        let mut server = Server::spawn()?;
        for _ in 0..80 {
            if server.child.try_wait()?.is_some() {
                break;
            }
            if let Ok(response) = client
                .get(format!("{}/api/version", server.base))
                .timeout(Duration::from_millis(300))
                .send()
                .await
                && response.status().is_success()
                && server.child.try_wait()?.is_none()
            {
                let url = format!("{}{path}", server.base);
                *guard = Some(server);
                return Ok(url);
            }
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
        Err(Error::user(
            "O Ollama incluído não iniciou. Tente novamente.",
        ))
    }
}

impl App {
    pub fn use_bundled_ollama(mut self) -> Self {
        self.bundled_ollama = Some(BundledOllama::default());
        self
    }

    pub async fn stop_bundled_ollama(&self) {
        if let Some(runtime) = &self.bundled_ollama {
            runtime.server.lock().await.take();
        }
    }

    /// Called exclusively by desktop IPC after a click on the model download button.
    pub async fn install_local_model(&self, model: &str) -> Result<String> {
        self.session()?.db()?;
        validate_download(model)?;
        let runtime = self
            .bundled_ollama
            .as_ref()
            .ok_or_else(|| Error::user("Ollama integrado indisponível."))?;
        let _pull = runtime
            .pull
            .try_lock()
            .map_err(|_| Error::user("Download em andamento."))?;
        let failure = || {
            Error::user(
                "Falha ao baixar o modelo. Confira sua conexão e o espaço livre e tente novamente.",
            )
        };
        let url = runtime.url(&self.ollama, "/api/pull").await?;
        let result = self
            .ollama
            .post(url)
            .json(&serde_json::json!({ "model": model, "stream": false }))
            .timeout(Duration::from_secs(3600))
            .send()
            .await
            .map_err(|_| failure())?
            .error_for_status()
            .map_err(|_| failure())?
            .json::<serde_json::Value>()
            .await
            .map_err(|_| failure())?;
        if result["status"] != "success" {
            return Err(failure());
        }
        Ok(model.to_owned())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn download_only_accepts_offered_models() {
        for name in ["qwen2.5:1.5b", "granite3.3:2b"] {
            assert!(validate_download(name).is_ok());
        }
        for name in [
            "",
            "granite3.3",
            "granite3.3:8b",
            "example.org/qwen2.5:1.5b",
        ] {
            assert!(validate_download(name).is_err());
        }
    }

    #[tokio::test]
    #[ignore = "requires installed Windows bundle"]
    async fn installed_runtime_lists_models() {
        let folder = tempfile::tempdir().unwrap();
        let app = App::new(folder.path().join("test.sqlite"))
            .unwrap()
            .use_bundled_ollama();
        assert!(app.install_local_model("granite3.3:2b").await.is_err());
        assert!(app.models().await.unwrap()["models"].is_array());
        app.stop_bundled_ollama().await;
    }
}
