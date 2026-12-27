#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use recall_core::{
    App, Error,
    firebase::{CloudConversation, CloudWrite, Firebase, Method},
};
use serde_json::Value;
use zeroize::Zeroizing;
#[cfg(windows)]
mod device_vault;
use std::sync::Arc;
use tauri::{AppHandle, Manager, State, path::BaseDirectory};

#[tauri::command]
async fn call(app: State<'_, Arc<App>>, request: Value) -> Result<Value, String> {
    if request.get("op").and_then(Value::as_str) == Some("demo") {
        return Err("Entre com sua conta ou como visitante para usar o Recall.".into());
    }
    app.call(request).await.map_err(|error| error.to_string())
}

struct FirebaseConfiguration(Result<Option<Firebase>, String>, std::path::PathBuf);

#[tauri::command]
fn firebase_enabled(
    config: State<'_, FirebaseConfiguration>,
    app: State<'_, Arc<App>>,
) -> Result<Value, String> {
    let enabled = config
        .0
        .as_ref()
        .map(Option::is_some)
        .map_err(Clone::clone)?;
    let mut needs_password = app.vault_exists();
    #[cfg(windows)]
    if enabled && needs_password {
        needs_password = device_vault::DeviceVault(config.1.clone())
            .load()
            .map_or(true, |key| key.is_none());
    }
    #[cfg(not(windows))]
    {
        needs_password = true;
    }
    Ok(serde_json::json!({ "enabled": enabled, "needsPassword": needs_password }))
}

#[tauri::command]
async fn firebase_open(
    config: State<'_, FirebaseConfiguration>,
    app: State<'_, Arc<App>>,
    window: tauri::WebviewWindow,
    method: Method,
    password: Option<String>,
    create: bool,
) -> Result<Value, String> {
    let firebase = config
        .0
        .as_ref()
        .map_err(Clone::clone)?
        .as_ref()
        .ok_or("O Firebase ainda não foi configurado neste Recall.")?;
    let mut password = Zeroizing::new(password.unwrap_or_default());
    let anonymous = matches!(method, Method::Anonymous);
    #[cfg(windows)]
    let protect: Option<Box<recall_core::firebase::ProtectKey>> = if anonymous {
        None
    } else {
        let vault = device_vault::DeviceVault(config.1.clone());
        let using_saved_key = !create && password.is_empty();
        if create {
            password = Zeroizing::new(format!("{}{}", uuid::Uuid::new_v4(), uuid::Uuid::new_v4()));
        } else if using_saved_key {
            password = vault
                .load()
                .map_err(|e| e.to_string())?
                .ok_or("Use a senha atual do cofre para vinculá-lo a este Windows.")?;
        }
        Some(Box::new(move |key| {
            if using_saved_key {
                Ok(())
            } else {
                vault.save(key)
            }
        }))
    };
    #[cfg(not(windows))]
    let protect = None;
    #[cfg(not(windows))]
    let _ = anonymous;
    let result = firebase
        .open(
            app.inner().clone(),
            method,
            password,
            create,
            protect,
            open_system_browser,
        )
        .await;
    let _ = window.unminimize();
    let _ = window.set_focus();
    if !window.is_focused().unwrap_or(false) {
        let _ = window.request_user_attention(Some(tauri::UserAttentionType::Informational));
    }
    result.map_err(|error| error.to_string())
}

#[tauri::command]
async fn firebase_cloud_list(app: State<'_, Arc<App>>) -> Result<Vec<CloudConversation>, String> {
    app.cloud_session()
        .map_err(|error| error.to_string())?
        .list()
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
async fn firebase_cloud_write(app: State<'_, Arc<App>>, change: CloudWrite) -> Result<(), String> {
    app.cloud_session()
        .map_err(|error| error.to_string())?
        .write(change)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn firebase_recover(config: State<'_, FirebaseConfiguration>) -> Result<(), String> {
    config
        .0
        .as_ref()
        .map_err(Clone::clone)?
        .as_ref()
        .ok_or("O Firebase ainda não foi configurado neste Recall.")?
        .open_recovery(open_system_browser)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn firebase_web(
    config: State<'_, FirebaseConfiguration>,
    method: Option<String>,
) -> Result<(), String> {
    let firebase = config
        .0
        .as_ref()
        .map_err(Clone::clone)?
        .as_ref()
        .ok_or("O Firebase ainda não foi configurado neste Recall.")?;
    let mut url = firebase.site_url();
    if let Some(method) = method.as_deref() {
        match method {
            "google" | "apple" | "email" | "register" | "reset" => {
                url.push_str("?signin=");
                url.push_str(method);
            }
            _ => return Err("Método de entrada inválido.".into()),
        }
    }
    open_system_browser(&url).map_err(|e| e.to_string())
}

#[cfg(windows)]
fn open_system_browser(url: &str) -> recall_core::Result<()> {
    use std::ptr::null;
    use windows_sys::Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL};

    let url: Vec<u16> = url.encode_utf16().chain([0]).collect();
    // The null-terminated strings remain valid for the duration of the call.
    let result = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            windows_sys::w!("open"),
            url.as_ptr(),
            null(),
            null(),
            SW_SHOWNORMAL,
        )
    } as isize;
    if result <= 32 {
        return Err(Error::user(
            "O Windows não conseguiu abrir o link. Verifique o navegador padrão nas Configurações.",
        ));
    }
    Ok(())
}

#[cfg(not(windows))]
fn open_system_browser(url: &str) -> recall_core::Result<()> {
    #[cfg(target_os = "macos")]
    let browser = "open";
    #[cfg(all(unix, not(target_os = "macos")))]
    let browser = "xdg-open";
    std::process::Command::new(browser)
        .arg(url)
        .spawn()
        .map_err(|_| Error::user("Não foi possível abrir o navegador para entrar no Firebase."))?;
    Ok(())
}

fn firebase_configuration(folder: &std::path::Path) -> Result<Option<Firebase>, String> {
    let project = match std::env::var("RECALL_FIREBASE_PROJECT") {
        Ok(project) => Some(project),
        Err(std::env::VarError::NotPresent) => {
            match std::fs::read_to_string(folder.join("firebase-project.txt")) {
                Ok(project) => Some(project),
                Err(error) if error.kind() == std::io::ErrorKind::NotFound => Some(
                    option_env!("RECALL_FIREBASE_PROJECT")
                        .unwrap_or("recall-806ea")
                        .to_owned(),
                ),
                Err(_) => return Err("Não foi possível ler firebase-project.txt.".into()),
            }
        }
        Err(_) => return Err("O ID do projeto Firebase é inválido.".into()),
    };
    project
        .as_deref()
        .map(Firebase::new)
        .transpose()
        .map_err(|e| e.to_string())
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

#[tauri::command]
fn play_chime() {
    #[cfg(windows)]
    {
        #[link(name = "winmm")]
        unsafe extern "system" {
            fn PlaySoundW(sound: *const u8, module: usize, flags: u32) -> i32;
        }
        // SND_MEMORY | SND_ASYNC | SND_NODEFAULT. The WAV lives for the process lifetime.
        unsafe {
            PlaySoundW(
                include_bytes!("../../src/assets/opening.wav").as_ptr(),
                0,
                7,
            );
        }
    }
}

#[tauri::command]
async fn install_local_model(app: State<'_, Arc<App>>, model: String) -> Result<String, String> {
    #[cfg(windows)]
    return app
        .install_local_model(&model)
        .await
        .map_err(|e| e.to_string());
    #[cfg(not(windows))]
    {
        let _ = (app, model);
        Err("A instalação integrada requer o Recall para Windows.".into())
    }
}

fn main() {
    tauri::Builder::default()
        .setup(|handle| {
            let folder = handle.path().app_local_data_dir()?;
            let app = App::new(folder.join("cofre.sqlite"))?;
            #[cfg(windows)]
            let app = app.use_bundled_ollama();
            let app = Arc::new(app);
            handle.manage(FirebaseConfiguration(
                firebase_configuration(&folder),
                folder.join("vault-key.dpapi"),
            ));
            handle.manage(app.clone());
            tauri::async_runtime::spawn(recall_core::capture::serve(app));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            call,
            install_local_model,
            firebase_enabled,
            firebase_cloud_list,
            firebase_cloud_write,
            firebase_open,
            firebase_web,
            firebase_recover,
            play_chime,
            bundled_chrome_extension,
            open_audio_panel,
            open_extensions_page
        ])
        .build(tauri::generate_context!())
        .expect("Falha ao iniciar Recall AI")
        .run(|_handle, _event| {
            #[cfg(windows)]
            if let tauri::RunEvent::Exit = _event {
                let app = _handle.state::<Arc<App>>();
                tauri::async_runtime::block_on(app.stop_bundled_ollama());
            }
        });
}
