use std::{
    path::{Path, PathBuf},
    process::{Output, Stdio},
    time::Duration,
};
use tokio::{io::AsyncWriteExt, process::Command, sync::Semaphore};

pub(crate) const MODEL_ID: &str = "large-v3-turbo-q5_0";
const MODEL_BYTES: u64 = 574_041_195;

mod denoise;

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
    let model = dir.join(format!("ggml-{MODEL_ID}.bin"));
    // The installer verifies SHA-256. Check the length without rereading 574 MB per block.
    if !cli.is_file()
        || !model
            .metadata()
            .is_ok_and(|m| m.is_file() && m.len() == MODEL_BYTES)
    {
        return Err("Reinstale o Recall para restaurar o Whisper Large v3 Turbo.");
    }

    let _guard = WORKER
        .try_acquire()
        .map_err(|_| "Já existe uma transcrição em andamento.")?;
    let mut cmd = local_command(&dir, &cli);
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
    let wav = pcm_wav(pcm);
    // A negative decision skips decoding. For speech, preserve the full block
    // (including initial consonants and short pauses) as input to Whisper.
    if matches!(contains_voice(&dir, &wav).await, Ok(false)) {
        return Ok(String::new());
    }

    // Run the detector on the original audio, before any noise suppression.
    let (filtered, context) = denoise::prepare(pcm);
    let wav = match filtered {
        std::borrow::Cow::Borrowed(_) => wav,
        std::borrow::Cow::Owned(samples) => pcm_wav(&samples),
    };

    cmd.arg("-m")
        .arg(model)
        .arg("--audio-ctx")
        .arg(context.to_string())
        // Match the local web decoder. Never raise the sampling temperature
        // on uncertain audio and suppress special non-speech tokens.
        .args(["--temperature", "0", "--no-fallback", "--suppress-nst"])
        // With stdin, whisper.cpp defaults the output name to "-". In v1.9.2
        // the text exporter then opens CON on Windows instead of the stdout pipe.
        // A distinct basename enables the stdout callback. With no exporter
        // selected, whisper.cpp never creates a file for this basename.
        .args(["-l", "pt", "-nt", "-np", "-of", "recall", "-f", "-"]);
    let output = pipe_audio(cmd, &wav, Duration::from_secs(120)).await?;
    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}

fn pcm_wav(pcm: &[u8]) -> Vec<u8> {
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

    wav
}

fn local_command(dir: &Path, executable: &Path) -> Command {
    let mut cmd = Command::new(executable);
    #[cfg(windows)]
    cmd.creation_flags(0x08000000);
    cmd.current_dir(dir)
        .kill_on_drop(true)
        .stderr(Stdio::null());
    cmd
}

async fn pipe_audio(
    mut cmd: Command,
    wav: &[u8],
    timeout: Duration,
) -> Result<Output, &'static str> {
    let mut child = cmd
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .map_err(|_| "Falha ao iniciar o motor de áudio.")?;
    tokio::time::timeout(timeout, async {
        let mut stdin = child.stdin.take().ok_or("Entrada de áudio indisponível.")?;
        stdin
            .write_all(wav)
            .await
            .map_err(|_| "O motor recusou o áudio.")?;
        drop(stdin);
        let output = child
            .wait_with_output()
            .await
            .map_err(|_| "Falha ao ler a resposta do motor de áudio.")?;
        if !output.status.success() {
            return Err("O motor de áudio interrompeu a operação.");
        }
        Ok(output)
    })
    .await
    .map_err(|_| "Tempo de transcrição excedido.")?
}

async fn contains_voice(dir: &Path, wav: &[u8]) -> Result<bool, &'static str> {
    let exe = dir.join(format!(
        "whisper-vad-speech-segments{}",
        std::env::consts::EXE_SUFFIX
    ));
    let mut cmd = local_command(dir, &exe);
    cmd.arg("-vm")
        .arg(dir.join("silero-v6.2.0-ggml.bin"))
        .args(["-np", "-t", "1", "-vt", "0.35", "-vspd", "80", "-f", "-"]);
    let output = pipe_audio(cmd, wav, Duration::from_secs(8)).await?;
    // Fall through to recognition for unrecognized output, including changed CLI formats.
    Ok(!String::from_utf8_lossy(&output.stdout)
        .lines()
        .any(|s| s.trim() == "Detected 0 speech segments:"))
}

#[cfg(test)]
mod tests {
    use super::pcm_wav;
    #[tokio::test]
    #[ignore = "requires the packaged voice detector next to the test executable"]
    async fn packaged_detector_distinguishes_speech_from_background() {
        let dir = std::env::current_exe()
            .unwrap()
            .parent()
            .unwrap()
            .join("whisper");
        let pcm = include_bytes!("../../../tests/fixtures/whisper-pt.pcm");
        let wav = pcm_wav(pcm);
        assert!(super::contains_voice(&dir, &wav).await.unwrap());
        let mut hum = Vec::new();
        for i in 0..64000 {
            let sample = (600.0 * (std::f32::consts::TAU * 60.0 * i as f32 / 16000.0).sin()) as i16;
            hum.extend_from_slice(&sample.to_le_bytes());
        }
        assert!(!super::contains_voice(&dir, &pcm_wav(&hum)).await.unwrap());
    }

    #[tokio::test]
    #[ignore = "requires the packaged Whisper engine next to the test executable"]
    async fn transcribes_synthetic_portuguese_through_pipes() {
        // Synthetic pt-BR speech, mono 16 kHz signed 16-bit little-endian PCM.
        let pcm = include_bytes!("../../../tests/fixtures/whisper-pt.pcm");
        assert_eq!(super::transcribe(&[]).await.unwrap(), "");
        let text = super::transcribe(pcm).await.expect("Whisper must run");
        let text = text.to_lowercase();
        assert!(text.contains("teste de áudio"));
        assert!(text.contains("três horas da tarde") || text.contains("3 horas da tarde"));
    }
}
