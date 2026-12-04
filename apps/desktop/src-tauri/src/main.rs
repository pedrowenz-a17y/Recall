#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use recall_core::App;
use serde_json::Value;
use std::sync::Arc;
use tauri::{Manager, State};

#[tauri::command]
async fn call(app: State<'_, Arc<App>>, request: Value) -> Result<Value, String> {
    app.call(request).await.map_err(|error| error.to_string())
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
        .invoke_handler(tauri::generate_handler![call])
        .run(tauri::generate_context!())
        .expect("Falha ao iniciar Recall AI");
}
