use axum::{
    Json, Router,
    extract::{DefaultBodyLimit, State},
    http::{HeaderMap, StatusCode},
    routing::post,
};
use recall_core::App;
use serde_json::{Value, json};
use std::{path::PathBuf, sync::Arc};

async fn call(
    headers: HeaderMap,
    State(app): State<Arc<App>>,
    Json(input): Json<Value>,
) -> (StatusCode, Json<Value>) {
    let host = headers.get("host").and_then(|v| v.to_str().ok());
    let origin = headers.get("origin").and_then(|v| v.to_str().ok());
    if !matches!(host, Some("127.0.0.1:5173" | "127.0.0.1:47641"))
        || origin.is_some_and(|value| {
            !matches!(value, "http://127.0.0.1:5173" | "http://127.0.0.1:47641")
        })
    {
        return (
            StatusCode::FORBIDDEN,
            Json(json!({"error":"Origem não autorizada."})),
        );
    }
    match app.call(input).await {
        Ok(data) => (StatusCode::OK, Json(data)),
        Err(error) => (
            StatusCode::BAD_REQUEST,
            Json(json!({"error":error.to_string()})),
        ),
    }
}
#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let path = std::env::var_os("RECALL_DEV_VAULT")
        .map(PathBuf::from)
        .ok_or(
            "Defina RECALL_DEV_VAULT com um caminho exclusivo para o cofre de desenvolvimento.",
        )?;
    let app = Arc::new(App::new(path)?);
    tokio::spawn(recall_core::capture::serve(app.clone()));
    let router = Router::new()
        .route("/api/call", post(call))
        .layer(DefaultBodyLimit::max(17_000_000))
        .with_state(app);
    let listener = tokio::net::TcpListener::bind("127.0.0.1:47641").await?;
    println!("Núcleo de desenvolvimento pronto em 127.0.0.1:47641");
    axum::serve(listener, router).await?;
    Ok(())
}
