use super::{Claims, Firebase, Method, PublicConfig, Token, User};
use crate::{Error, Result};
use reqwest::{RequestBuilder, StatusCode};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::time::{SystemTime, UNIX_EPOCH};
use uuid::Uuid;

pub struct CloudSession {
    client: reqwest::Client,
    database: String,
    uid: String,
    token: Token,
    expires_at: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CloudConversation {
    id: String,
    title: String,
    text: String,
    update_time: String,
}

#[derive(Deserialize)]
#[serde(
    tag = "action",
    rename_all = "snake_case",
    rename_all_fields = "camelCase"
)]
pub enum CloudWrite {
    Create {
        title: String,
        text: String,
    },
    Update {
        id: String,
        update_time: String,
        title: String,
        text: String,
    },
    Delete {
        id: String,
        update_time: String,
    },
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Page {
    #[serde(default)]
    documents: Vec<Document>,
    next_page_token: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Document {
    name: String,
    update_time: String,
    fields: Fields,
}

#[derive(Deserialize)]
struct Fields {
    title: TextField,
    text: TextField,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct TextField {
    string_value: String,
}

impl Firebase {
    pub(super) async fn cloud_session(
        &self,
        method: Method,
        config: PublicConfig,
        token: Token,
        claims: Claims,
        user: User,
    ) -> Result<CloudSession> {
        if !user.email_verified {
            if matches!(method, Method::Register) {
                self.client
                    .post("https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode")
                    .query(&[("key", &config.api_key)])
                    .json(&json!({ "requestType": "VERIFY_EMAIL", "idToken": token.as_str() }))
                    .send().await.and_then(reqwest::Response::error_for_status)
                    .map_err(|_| Error::user("A conta foi criada. Abra o Recall na web para solicitar a confirmação do e-mail."))?;
            }
            return Err(Error::user(
                "Confirme seu e-mail e entre de novo para abrir suas conversas. Você pode solicitar outro link no Recall na web.",
            ));
        }
        if !document_segment(&claims.sub) {
            return Err(Error::user("A conta Firebase é inválida."));
        }
        Ok(CloudSession {
            client: self.client.clone(),
            database: format!("projects/{}/databases/(default)", self.project),
            uid: claims.sub,
            token,
            expires_at: claims.exp,
        })
    }
}

impl CloudSession {
    pub async fn list(&self) -> Result<Vec<CloudConversation>> {
        let mut url = reqwest::Url::parse(&format!(
            "https://firestore.googleapis.com/v1/{}/documents/accounts",
            self.database,
        ))
        .map_err(|_| connection_error())?;
        url.path_segments_mut()
            .map_err(|_| connection_error())?
            .extend([&self.uid, "transcripts"]);
        url.query_pairs_mut()
            .append_pair("pageSize", "100")
            .append_pair("orderBy", "updatedAt desc");
        let mut conversations = Vec::new();
        let mut next_page = None;
        loop {
            let mut request = self.client.get(url.clone());
            if let Some(token) = next_page.as_ref() {
                request = request.query(&[("pageToken", token)]);
            }
            let page: Page = self
                .send(request)
                .await?
                .json()
                .await
                .map_err(|_| connection_error())?;
            for document in page.documents {
                let (_, id) = document
                    .name
                    .rsplit_once('/')
                    .ok_or_else(connection_error)?;
                conversations.push(CloudConversation {
                    id: id.to_owned(),
                    title: document.fields.title.string_value,
                    text: document.fields.text.string_value,
                    update_time: document.update_time,
                });
            }
            next_page = page.next_page_token.filter(|token| !token.is_empty());
            if next_page.is_none() {
                return Ok(conversations);
            }
        }
    }

    pub async fn write(&self, change: CloudWrite) -> Result<()> {
        let document = |id: &str| {
            format!(
                "{}/documents/accounts/{}/transcripts/{id}",
                self.database, self.uid
            )
        };
        let write = match change {
            CloudWrite::Create { title, text } => {
                let name = document(&Uuid::new_v4().to_string());
                json!({
                    "update": { "name": name, "fields": transcript_fields(title, text)? },
                    "currentDocument": { "exists": false },
                    "updateTransforms": [server_time("createdAt"), server_time("updatedAt")],
                })
            }
            CloudWrite::Update {
                id,
                update_time,
                title,
                text,
            } => {
                let name = checked_document(&id, &update_time, document)?;
                json!({
                    "update": { "name": name, "fields": transcript_fields(title, text)? },
                    "updateMask": { "fieldPaths": ["title", "text"] },
                    "currentDocument": { "updateTime": update_time },
                    "updateTransforms": [server_time("updatedAt")],
                })
            }
            CloudWrite::Delete { id, update_time } => {
                let name = checked_document(&id, &update_time, document)?;
                json!({ "delete": name, "currentDocument": { "updateTime": update_time } })
            }
        };
        self.send(
            self.client
                .post(format!(
                    "https://firestore.googleapis.com/v1/{}/documents:commit",
                    self.database
                ))
                .json(&json!({ "writes": [write] })),
        )
        .await?;
        Ok(())
    }

    fn expired(&self) -> bool {
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or(true, |now| now.as_secs() >= self.expires_at)
    }

    async fn send(&self, request: RequestBuilder) -> Result<reqwest::Response> {
        let expired =
            || Error::user("Sua sessão expirou. Saia da conta e entre novamente no Recall.");
        if self.expired() {
            return Err(expired());
        }
        let response = request
            .bearer_auth(self.token.as_str())
            .send()
            .await
            .map_err(|_| connection_error())?;
        match response.status() {
            status if status.is_success() => Ok(response),
            StatusCode::UNAUTHORIZED => Err(expired()),
            StatusCode::FORBIDDEN => Err(Error::user(
                "O Firebase recusou o acesso às suas conversas. Confira se o e-mail foi confirmado e se o Firestore está configurado.",
            )),
            _ => {
                let error = response.json::<Value>().await.unwrap_or_default();
                if error.pointer("/error/status").and_then(Value::as_str)
                    == Some("FAILED_PRECONDITION")
                {
                    return Err(Error::user(
                        "A conversa mudou em outro dispositivo. Feche a edição e abra a versão atual.",
                    ));
                }
                Err(connection_error())
            }
        }
    }
}

fn connection_error() -> Error {
    Error::user(
        "Não foi possível acessar suas conversas. Verifique a conexão com o Recall e tente novamente.",
    )
}

fn document_segment(value: &str) -> bool {
    !value.is_empty() && value.len() <= 1500 && !matches!(value, "." | "..") && !value.contains('/')
}

fn checked_document(
    id: &str,
    update_time: &str,
    document: impl FnOnce(&str) -> String,
) -> Result<String> {
    if !document_segment(id) || update_time.is_empty() || update_time.len() > 40 {
        return Err(Error::user(
            "A versão da conversa é inválida. Abra a conversa novamente.",
        ));
    }
    Ok(document(id))
}

fn transcript_fields(title: String, text: String) -> Result<Value> {
    let title = title.trim();
    let text = text.trim();
    if !(1..=140).contains(&title.chars().count()) || !(1..=100_000).contains(&text.chars().count())
    {
        return Err(Error::user(
            "Preencha o título e o texto dentro dos limites.",
        ));
    }
    Ok(json!({ "title": { "stringValue": title }, "text": { "stringValue": text } }))
}

fn server_time(field: &str) -> Value {
    json!({ "fieldPath": field, "setToServerValue": "REQUEST_TIME" })
}
