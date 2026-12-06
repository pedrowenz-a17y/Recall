use std::{path::PathBuf, process::Stdio, time::Duration};
use tokio::{io::AsyncWriteExt, process::Command, sync::Semaphore};

static WORKER: Semaphore = Semaphore::const_new(1);

pub(crate) async fn transcribe(pcm: &[u8]) -> Result<String, &'static str> {
    if !pcm.len().is_multiple_of(2) || pcm.len() > 640_000 {
        return Err("Bloco de áudio inválido.");
    }
    let dir = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(PathBuf::from))
        .ok_or("Pasta do Recall indisponível.")?
        .join("whisper");
    let cli = dir.join(if cfg!(windows) {
        "whisper-cli.exe"
    } else {
        "whisper-cli"
    });
    let model = dir.join("ggml-small-q5_1.bin");
    if !cli.is_file() || !model.is_file() {
        return Err("Instale a versão do Recall com Whisper neste computador.");
    }

    let _guard = WORKER
        .try_acquire()
        .map_err(|_| "Já existe uma transcrição em andamento.")?;
    let mut cmd = Command::new(cli);
    #[cfg(windows)]
    cmd.creation_flags(0x08000000);
    cmd.current_dir(&dir)
        .kill_on_drop(true)
        .stderr(Stdio::null());
    if pcm.is_empty() {
        let result = tokio::time::timeout(
            Duration::from_secs(10),
            cmd.arg("--version").stdout(Stdio::null()).status(),
        )
        .await;
        if !matches!(result, Ok(Ok(status)) if status.success()) {
            return Err(
                "Confira a instalação do Whisper e do Microsoft Visual C++ Redistributable x64.",
            );
        }
        return Ok(String::new());
    }
    let len = pcm.len() as u32;
    let mut wav = Vec::with_capacity(44 + pcm.len());
    wav.extend(b"RIFF");
    wav.extend((len + 36).to_le_bytes());
    wav.extend(b"WAVEfmt ");
    wav.extend(16u32.to_le_bytes());
    wav.extend(1u16.to_le_bytes());
    wav.extend(1u16.to_le_bytes());
    wav.extend(16000u32.to_le_bytes());
    wav.extend(32000u32.to_le_bytes());
    wav.extend(2u16.to_le_bytes());
    wav.extend(16u16.to_le_bytes());
    wav.extend(b"data");
    wav.extend(len.to_le_bytes());
    wav.extend(pcm);

    let mut child = cmd
        .arg("-m")
        .arg(model)
        // With stdin, whisper.cpp defaults the output name to "-". In v1.9.2
        // the text exporter then opens CON on Windows instead of the stdout pipe.
        // A distinct basename enables the stdout callback. With no exporter
        // selected, whisper.cpp never creates a file for this basename.
        .args(["-l", "pt", "-nt", "-np", "-of", "recall", "-f", "-"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .map_err(|_| "Falha ao iniciar o Whisper.")?;
    tokio::time::timeout(Duration::from_secs(120), async {
        let mut stdin = child.stdin.take().ok_or("Entrada de áudio indisponível.")?;
        stdin
            .write_all(&wav)
            .await
            .map_err(|_| "Whisper recusou o áudio.")?;
        drop(stdin);
        let output = child
            .wait_with_output()
            .await
            .map_err(|_| "Falha ao ler a transcrição.")?;
        if !output.status.success() {
            return Err("O Whisper interrompeu a transcrição.");
        }
        Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
    })
    .await
    .map_err(|_| "Tempo de transcrição excedido.")?
}

#[cfg(test)]
mod tests {
    #[tokio::test]
    #[ignore = "requires the packaged Whisper engine next to the test executable"]
    async fn transcribes_synthetic_portuguese_through_pipes() {
        // Synthetic pt-BR speech, mono 16 kHz signed 16-bit little-endian PCM.
        let pcm = include_bytes!("../../../tests/fixtures/whisper-pt.pcm");
        let text = super::transcribe(pcm).await.expect("Whisper must run");
        let text = text.to_lowercase();
        assert!(text.contains("teste de áudio"));
        assert!(text.contains("três horas da tarde"));
    }
}
