#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use recall_core::App;
use serde_json::Value;
use std::sync::Arc;
use tauri::{AppHandle, Manager, State, path::BaseDirectory};

#[tauri::command]
async fn call(app: State<'_, Arc<App>>, request: Value) -> Result<Value, String> {
    app.call(request).await.map_err(|error| error.to_string())
}

#[tauri::command]
fn bundled_chrome_extension(app: AppHandle) -> Option<String> {
    let folder = app
        .path()
        .resolve("chrome-extension", BaseDirectory::Resource)
        .ok()?;
    if !folder.join("manifest.json").is_file() {
        return None;
    }
    folder.to_str().map(str::to_owned)
}

#[tauri::command]
fn open_audio_panel(app: State<'_, Arc<App>>) -> Result<(), String> {
    let id = app
        .paired_extension_id()
        .map_err(|error| error.to_string())?;
    let url = format!("chrome-extension://{id}/audio.html");
    launch_chrome(&url)
        .map_err(|_| "Na extensão do Chrome, escolha Transcrever áudio de uma aba.".to_owned())
}

#[tauri::command]
fn open_extensions_page() -> Result<(), String> {
    launch_chrome("chrome://extensions")
}

fn launch_chrome(url: &str) -> Result<(), String> {
    for base in ["ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"] {
        if let Some(dir) = std::env::var_os(base) {
            let chrome = std::path::PathBuf::from(dir).join("Google/Chrome/Application/chrome.exe");
            if chrome.is_file() && std::process::Command::new(chrome).arg(url).spawn().is_ok() {
                return Ok(());
            }
        }
    }
    Err("Abra o Chrome manualmente para continuar.".into())
}

fn main() {
    tauri::Builder::default()
        .setup(|handle| {
            let app = Arc::new(App::new(
                handle.path().app_local_data_dir()?.join("cofre.sqlite"),
            )?);
            handle.manage(app.clone());
            tauri::async_runtime::spawn(recall_core::capture::serve(app));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            call,
            bundled_chrome_extension,
            open_audio_panel,
            open_extensions_page
        ])
        .run(tauri::generate_context!())
        .expect("Falha ao iniciar Recall AI");
}
