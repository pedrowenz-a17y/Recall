// Keep download URLs, signatures and executable paths out of frontend control.
use recall_core::App;
use serde_json::{Value, json};
use std::{
    io::{Read, Seek, Write},
    sync::Arc,
    time::Duration,
};
use tauri::{AppHandle, State, ipc::Channel};
use tauri_plugin_updater::{Update, UpdaterExt};
use tokio::sync::Mutex;

struct Package {
    update: Update,
    file: std::fs::File,
}

#[derive(Default)]
pub struct Updates(Mutex<Option<Package>>);

const BUSY: &str = "Já há uma atualização em andamento.";
const CHECK_FAILED: &str =
    "Não foi possível verificar as atualizações. Confira a conexão e tente novamente.";
const DOWNLOAD_FAILED: &str =
    "Falha no download ou na verificação da assinatura. A versão atual foi mantida.";
const STORAGE_FAILED: &str = "Não foi possível guardar a atualização. Confira o espaço livre.";

async fn latest(app: &AppHandle) -> Result<Option<Update>, String> {
    let updater = app
        .updater_builder()
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|_| CHECK_FAILED)?;
    let mut update = updater.check().await.map_err(|_| CHECK_FAILED)?;
    if let Some(candidate) = &mut update {
        let expected = format!(
            "https://github.com/pedrowenz-a17y/Recall/releases/download/v{}/Recall-AI-Setup-Windows-x64.exe",
            candidate.version
        );
        if candidate.download_url.as_str() != expected {
            return Err(CHECK_FAILED.into());
        }
        candidate.timeout = Some(Duration::from_secs(3600));
    }
    Ok(update)
}

#[tauri::command]
pub async fn check_update(app: AppHandle, updates: State<'_, Updates>) -> Result<Value, String> {
    let cached = updates.0.try_lock().map_err(|_| BUSY)?;
    let available = match cached.as_ref() {
        Some(package) => Some(package.update.version.clone()),
        None => latest(&app).await?.map(|update| update.version),
    };
    Ok(
        json!({"current":app.package_info().version.to_string(),"available":available,"ready":cached.is_some()}),
    )
}

#[tauri::command]
pub async fn download_update(
    app: AppHandle,
    updates: State<'_, Updates>,
    version: String,
    progress: Channel<u8>,
) -> Result<(), String> {
    let mut cached = updates.0.try_lock().map_err(|_| BUSY)?;
    let update = latest(&app)
        .await?
        .filter(|u| u.version == version)
        .ok_or("A versão disponível mudou. Verifique novamente.")?;
    let mut received = 0u64;
    let mut last = 0;
    let bytes = update
        .download(
            |chunk, total| {
                received += chunk as u64;
                if let Some(size) = total.filter(|v| *v > 0) {
                    let percent = (received * 100 / size).min(99) as u8;
                    if percent > last {
                        let _ = progress.send(percent);
                        last = percent;
                    }
                }
            },
            || {},
        )
        .await
        .map_err(|_| DOWNLOAD_FAILED)?;
    // The anonymous temporary file is removed by the OS when the app exits.
    let mut file = tempfile::tempfile().map_err(|_| STORAGE_FAILED)?;
    file.write_all(&bytes).map_err(|_| STORAGE_FAILED)?;
    file.sync_all().map_err(|_| STORAGE_FAILED)?;
    *cached = Some(Package { update, file });
    Ok(())
}

#[tauri::command]
pub async fn install_update(
    core: State<'_, Arc<App>>,
    updates: State<'_, Updates>,
    version: String,
) -> Result<(), String> {
    let mut cached = updates.0.try_lock().map_err(|_| BUSY)?;
    let package = cached
        .as_mut()
        .filter(|p| p.update.version == version)
        .ok_or("Verifique a atualização novamente.")?;
    core.check_restart().map_err(|e| e.to_string())?;
    package.file.rewind().map_err(|_| STORAGE_FAILED)?;
    let mut bytes = Vec::new();
    package
        .file
        .read_to_end(&mut bytes)
        .map_err(|_| STORAGE_FAILED)?;
    core.check_restart().map_err(|e| e.to_string())?;
    core.stop_bundled_ollama().await;
    // Tauri verifies the signed version and bytes again before launching NSIS.
    package.update.install(bytes).map_err(|_| {
        "Não foi possível instalar. Verifique o espaço livre e tente novamente.".to_owned()
    })
}
