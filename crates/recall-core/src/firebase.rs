//! Desktop Firebase login using the system browser and a single-use loopback callback.
mod cloud;

use crate::{App, CloudAccess, Error, Result, store};
use axum::{
    Json, Router,
    extract::{DefaultBodyLimit, State},
    http::{HeaderMap, StatusCode, header},
    response::{Html, IntoResponse},
    routing::get,
};
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
pub use cloud::{CloudConversation, CloudSession, CloudWrite};
use serde::Deserialize;
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use std::path::Path;
use std::{
    sync::{Arc, Mutex},
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tokio::{net::TcpListener, sync::oneshot};
use uuid::Uuid;
use zeroize::Zeroizing;

const CALLBACK: &str = include_str!("firebase-callback.html");

#[derive(Clone)]
pub struct Firebase {
    project: String,
    attempt: Arc<tokio::sync::Mutex<()>>,
    client: reqwest::Client,
}

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Method {
    Google,
    Apple,
    Email,
    Register,
    Anonymous,
}
impl Method {
    fn path(self) -> &'static str {
        match self {
            Self::Google => "google",
            Self::Apple => "apple",
            Self::Email => "email",
            Self::Register => "register",
            Self::Anonymous => "anonymous",
        }
    }
    fn provider(self) -> &'static str {
        match self {
            Self::Google => "google.com",
            Self::Apple => "apple.com",
            Self::Anonymous => "anonymous",
            Self::Email | Self::Register => "password",
        }
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct PublicConfig {
    project_id: String,
    api_key: String,
}
#[derive(Deserialize)]
struct Claims {
    sub: String,
    aud: String,
    iss: String,
    auth_time: u64,
    exp: u64,
    firebase: ProviderClaims,
}
#[derive(Deserialize)]
struct ProviderClaims {
    sign_in_provider: String,
}
#[derive(Deserialize)]
struct Lookup {
    users: Vec<User>,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct User {
    local_id: String,
    #[serde(default)]
    disabled: bool,
    #[serde(default)]
    email_verified: bool,
}

type Token = Zeroizing<String>;
pub type ProtectKey = dyn Fn(&str) -> Result<()> + Send + Sync;
pub trait DeviceKeys: Send + Sync {
    fn load(&self, file: &Path) -> Result<Option<Zeroizing<String>>>;
    fn create(&self, file: &Path, key: &str) -> Result<()>;
}

pub enum LoginStorage {
    Device(Box<dyn DeviceKeys>),
    Manual {
        password: Zeroizing<String>,
        create: bool,
    },
}

impl App {
    // Called only after Firebase verified the identity. A local password-only
    // database must never get attached to whoever happens to sign in first.
    fn open_profile(
        &self,
        account: &str,
        keys: &dyn DeviceKeys,
        cloud: Option<CloudAccess>,
    ) -> Result<Value> {
        let mut session = self.session()?;
        if session.db.is_some() {
            return Err(Error::user("Saia da sessão atual antes de entrar."));
        }
        let root = self
            .path
            .parent()
            .ok_or_else(|| Error::user("Pasta de dados inválida."))?;
        use std::fmt::Write;
        let mut folder = String::with_capacity(64);
        for byte in Sha256::digest(account.as_bytes()) {
            write!(&mut folder, "{byte:02x}").expect("writing to String");
        }
        let profile = root.join("profiles").join(folder);
        let db_path = profile.join("cofre.sqlite");
        let key_path = profile.join("vault-key.dpapi");
        // Prefer an existing profile. Reuse a pre-update Windows vault only
        // when its protected key works AND its stored Firebase ID matches.
        if !db_path.try_exists()?
            && self.path.try_exists()?
            && let Ok(Some(key)) = keys.load(&root.join("vault-key.dpapi"))
            && let Ok(db) = store::connect(&self.path, &key, false)
            && store::setting(&db, "firebase_account")? == account
        {
            db.execute(
                "UPDATE captures SET state='gap' WHERE state IN ('active','paused')",
                [],
            )?;
            return Self::activate(&mut session, db, cloud, Some(key));
        }

        let key = match keys.load(&key_path)? {
            Some(key) => key,
            None if db_path.try_exists()? => {
                return Err(Error::user(
                    "Não foi possível abrir os dados desta conta neste perfil do Windows. O arquivo foi preservado.",
                ));
            }
            None => {
                let key = Zeroizing::new(format!("{}{}", store::id(), store::id()));
                keys.create(&key_path, &key)?;
                key
            }
        };
        let create = !db_path.try_exists()?;
        let mut db = store::connect(&db_path, &key, create)?;
        let tx = db.transaction()?;
        if create {
            store::set_setting(&tx, "firebase_account", account)?;
        } else if store::setting(&tx, "firebase_account")? != account {
            return Err(Error::user("Estes dados pertencem a outra conta."));
        }
        tx.execute(
            "UPDATE captures SET state='gap' WHERE state IN ('active','paused')",
            [],
        )?;
        tx.commit()?;
        Self::activate(&mut session, db, cloud, Some(key))
    }
}

struct CallbackState {
    origin: String,
    token: Mutex<Option<oneshot::Sender<Token>>>,
}

fn security_headers() -> [(header::HeaderName, &'static str); 5] {
    [
        (header::CACHE_CONTROL, "no-store"),
        (header::REFERRER_POLICY, "no-referrer"),
        (header::X_FRAME_OPTIONS, "DENY"),
        (header::X_CONTENT_TYPE_OPTIONS, "nosniff"),
        (
            header::CONTENT_SECURITY_POLICY,
            "default-src 'none'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
        ),
    ]
}

async fn receive(
    State(state): State<Arc<CallbackState>>,
    headers: HeaderMap,
    Json(token): Json<String>,
) -> StatusCode {
    if headers.get(header::ORIGIN).and_then(|v| v.to_str().ok()) != Some(&state.origin)
        || !(24..=8192).contains(&token.len())
    {
        return StatusCode::BAD_REQUEST;
    }
    let token = Zeroizing::new(token);
    let Ok(mut sender) = state.token.lock() else {
        return StatusCode::INTERNAL_SERVER_ERROR;
    };
    if sender
        .take()
        .is_some_and(|sender| sender.send(token).is_ok())
    {
        StatusCode::NO_CONTENT
    } else {
        StatusCode::GONE
    }
}

fn callback_router(path: &str, state: Arc<CallbackState>) -> Router {
    Router::new()
        .route(
            path,
            get(|| async { (security_headers(), Html(CALLBACK)) }).post(receive),
        )
        .route(
            "/complete.js",
            get(|| async {
                (
                    security_headers(),
                    [(header::CONTENT_TYPE, "text/javascript; charset=utf-8")],
                    include_str!("firebase-callback.js"),
                )
                    .into_response()
            }),
        )
        .layer(DefaultBodyLimit::max(8448))
        .with_state(state)
}

impl Firebase {
    pub fn new(project: &str) -> Result<Self> {
        let project = project.trim();
        if !(6..=30).contains(&project.len())
            || !project.as_bytes()[0].is_ascii_lowercase()
            || project.ends_with('-')
            || !project
                .bytes()
                .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        {
            return Err(Error::user("O ID do projeto Firebase é inválido."));
        }
        let client = reqwest::Client::builder()
            .https_only(true)
            .redirect(reqwest::redirect::Policy::none())
            .timeout(Duration::from_secs(15))
            .build()
            .map_err(|_| {
                Error::user("Não foi possível iniciar a conexão segura com o Firebase.")
            })?;
        Ok(Self {
            project: project.into(),
            attempt: Arc::default(),
            client,
        })
    }

    pub fn site_url(&self) -> String {
        format!("https://{}.web.app/", self.project)
    }

    pub async fn open(
        &self,
        app: Arc<App>,
        method: Method,
        storage: LoginStorage,
        launch: impl FnOnce(&str) -> Result<()>,
    ) -> Result<Value> {
        let anonymous = matches!(method, Method::Anonymous);
        if !anonymous && let LoginStorage::Manual { password, create } = &storage {
            store::validate(password, if *create { 12 } else { 1 }, 512, "Senha")?;
            if app.path.exists() == *create {
                return Err(Error::user(
                    "Os dados locais mudaram. Volte ao início e tente novamente.",
                ));
            }
        }
        if app.session()?.db.is_some() {
            return Err(Error::user(
                "Saia da sessão atual antes de entrar pelo Firebase.",
            ));
        }
        let _attempt = self
            .attempt
            .try_lock()
            .map_err(|_| Error::user("Já há um login pelo Firebase em andamento."))?;
        let (config, token, claims, user) = self.browser_sign_in(method, launch).await?;
        let account = format!("{}:{}", self.project, claims.sub);
        let cloud = if anonymous {
            None
        } else {
            Some(
                self.cloud_session(method, config, token, claims, user)
                    .await
                    .map(Arc::new)
                    .map_err(|e| e.to_string()),
            )
        };
        tokio::task::spawn_blocking(move || {
            if anonymous {
                app.open_temporary(&mut *app.session()?, true)
            } else {
                match storage {
                    LoginStorage::Device(keys) => app.open_profile(&account, keys.as_ref(), cloud),
                    LoginStorage::Manual { password, create } => {
                        app.open_vault(&password, create, None, Some(&account), None, cloud)
                    }
                }
            }
        })
        .await
        .map_err(|_| Error::user("Não foi possível abrir o cofre."))?
    }

    async fn browser_sign_in(
        &self,
        method: Method,
        launch: impl FnOnce(&str) -> Result<()>,
    ) -> Result<(PublicConfig, Token, Claims, User)> {
        let hosting = self.site_url();
        let config = self
            .client
            .get(format!("{hosting}__/firebase/init.json"))
            .send()
            .await
            .and_then(reqwest::Response::error_for_status)
            .map_err(|_| Error::user("Não foi possível conectar ao site do Recall. Confira sua conexão e se o Firebase Hosting foi publicado."))?
            .json::<PublicConfig>()
            .await
            .map_err(|_| Error::user("A configuração pública do Firebase está incompleta."))?;
        if config.project_id != self.project || config.api_key.is_empty() {
            return Err(Error::user("O Firebase Hosting pertence a outro projeto."));
        }

        let listener = TcpListener::bind("127.0.0.1:0").await?;
        let origin = format!("http://{}", listener.local_addr()?);
        let path = format!("/complete/{}", Uuid::new_v4());
        let (sender, receiver) = oneshot::channel();
        let state = Arc::new(CallbackState {
            origin: origin.clone(),
            token: Mutex::new(Some(sender)),
        });
        let router = callback_router(&path, state);
        let mut url = reqwest::Url::parse(&format!("{hosting}recall-auth/"))
            .map_err(|_| Error::user("Endereço do Firebase inválido."))?;
        url.query_pairs_mut()
            .append_pair("method", method.path())
            .append_pair("return", &format!("{origin}{path}"));
        launch(url.as_str())?;
        let token = wait_for_callback(listener, router, receiver).await?;
        let (claims, user) = self.verify(&config.api_key, &token, method).await?;
        Ok((config, token, claims, user))
    }

    pub fn open_recovery(&self, launch: impl FnOnce(&str) -> Result<()>) -> Result<()> {
        launch(&format!(
            "https://{}.web.app/recall-auth/?method=reset",
            self.project
        ))
    }

    async fn verify(&self, api_key: &str, token: &str, method: Method) -> Result<(Claims, User)> {
        let invalid =
            || Error::user("O Firebase não confirmou este login. Tente entrar novamente.");
        let claims: Claims = token
            .split('.')
            .nth(1)
            .and_then(|part| URL_SAFE_NO_PAD.decode(part).ok())
            .and_then(|bytes| serde_json::from_slice(&bytes).ok())
            .ok_or_else(invalid)?;
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_err(|_| invalid())?
            .as_secs();
        if claims.aud != self.project
            || claims.iss != format!("https://securetoken.google.com/{}", self.project)
            || claims.exp <= now
            || claims.auth_time > now + 60
            || now.saturating_sub(claims.auth_time) > 360
            || claims.firebase.sign_in_provider != method.provider()
            || claims.sub.is_empty()
        {
            return Err(invalid());
        }

        // Identity Toolkit must verify the actual ID token before any claim is trusted.
        let lookup = self
            .client
            .post("https://identitytoolkit.googleapis.com/v1/accounts:lookup")
            .query(&[("key", api_key)])
            .json(&json!({ "idToken": token }))
            .send()
            .await
            .and_then(reqwest::Response::error_for_status)
            .map_err(|_| invalid())?
            .json::<Lookup>()
            .await
            .map_err(|_| invalid())?;
        let mut users = lookup.users.into_iter();
        let user = users.next().ok_or_else(invalid)?;
        if users.next().is_some() || user.disabled || user.local_id != claims.sub {
            return Err(invalid());
        }
        Ok((claims, user))
    }
}

async fn wait_for_callback(
    listener: TcpListener,
    router: Router,
    receiver: oneshot::Receiver<Token>,
) -> Result<Token> {
    // When the sender completes, stop accepting requests and finish the callback response.
    let (shutdown, closing) = oneshot::channel::<()>();
    let server = async {
        let _ = axum::serve(listener, router)
            .with_graceful_shutdown(async {
                let _ = closing.await;
            })
            .await;
    };
    let completion = async {
        let result = receiver.await;
        let _ = shutdown.send(());
        result
    };
    let (_, token) = tokio::time::timeout(Duration::from_secs(300), async {
        tokio::join!(server, completion)
    })
    .await
    .map_err(|_| Error::user("O tempo de login expirou. Volte ao Recall e tente novamente."))?;
    token.map_err(|_| Error::user("O login foi interrompido."))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[derive(Default)]
    struct TestKeys(Mutex<std::collections::HashMap<std::path::PathBuf, Zeroizing<String>>>);

    impl DeviceKeys for TestKeys {
        fn load(&self, file: &Path) -> Result<Option<Zeroizing<String>>> {
            Ok(self.0.lock().unwrap().get(file).cloned())
        }
        fn create(&self, file: &Path, key: &str) -> Result<()> {
            let mut keys = self.0.lock().unwrap();
            assert!(!keys.contains_key(file));
            keys.insert(file.to_owned(), Zeroizing::new(key.to_owned()));
            Ok(())
        }
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn legacy_file_without_key_never_blocks_login_or_gets_overwritten() {
        let temp = tempfile::tempdir().unwrap();
        let path = temp.path().join("cofre.sqlite");
        let keys = TestKeys::default();
        let app = App::new(path.clone()).unwrap();
        let password = store::id();
        let lock = json!({"op":"lock"});
        let list = json!({"op":"list"});
        let item = |title: &str| json!({"op":"create","title":title,"origin":"manual"});
        app.open_vault(&password, true, None, None, None, None)
            .unwrap();
        app.call(item("Antiga")).await.unwrap();
        app.call(lock.clone()).await.unwrap();
        let original = std::fs::read(&path).unwrap();
        let user = "recall:test-one";
        let state = app.open_profile(user, &keys, None).unwrap();
        assert_eq!(state["device_key"], true);
        assert_eq!(app.call(list.clone()).await.unwrap(), json!([]));
        app.call(item("Amostra")).await.unwrap();
        let backup = app
            .call(json!({"op":"backup","password":password}))
            .await
            .unwrap();
        app.call(lock.clone()).await.unwrap();
        let restored = App::new(temp.path().join("restored.sqlite")).unwrap();
        restored
            .call(json!({"op":"restore","password":password,"backup":backup}))
            .await
            .unwrap();
        restored
            .open_vault(&password, false, None, Some(user), None, None)
            .unwrap();
        assert_eq!(
            restored.call(list.clone()).await.unwrap()[0]["title"],
            "Amostra"
        );
        app.open_profile("recall:test-two", &keys, None).unwrap();
        assert_eq!(app.call(list.clone()).await.unwrap(), json!([]));
        app.call(lock.clone()).await.unwrap();
        drop(app);
        let app = App::new(path.clone()).unwrap();
        app.open_profile(user, &keys, None).unwrap();
        assert_eq!(app.call(list.clone()).await.unwrap()[0]["title"], "Amostra");
        app.call(lock.clone()).await.unwrap();
        assert_eq!(std::fs::read(&path).unwrap(), original);
        app.open_vault(&password, false, None, None, None, None)
            .unwrap();
        assert_eq!(app.call(list).await.unwrap()[0]["title"], "Antiga");
        app.call(lock).await.unwrap();
        assert!(app.open_profile(user, &TestKeys::default(), None).is_err());
        app.open_profile(user, &keys, None).unwrap();
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn managed_legacy_profile_is_reused_only_for_its_owner() {
        let temp = tempfile::tempdir().unwrap();
        let path = temp.path().join("cofre.sqlite");
        let keys = TestKeys::default();
        let app = App::new(path).unwrap();
        let key = store::id();
        let account = "recall:test-owner";
        keys.create(&temp.path().join("vault-key.dpapi"), &key)
            .unwrap();
        app.open_vault(&key, true, None, Some(account), None, None)
            .unwrap();
        app.call(json!({"op":"create","title":"Original","origin":"manual"}))
            .await
            .unwrap();
        app.call(json!({"op":"lock"})).await.unwrap();
        app.open_profile("recall:other", &keys, None).unwrap();
        assert_eq!(app.call(json!({"op":"list"})).await.unwrap(), json!([]));
        app.call(json!({"op":"lock"})).await.unwrap();
        app.open_profile(account, &keys, None).unwrap();
        assert_eq!(
            app.call(json!({"op":"list"})).await.unwrap()[0]["title"],
            "Original"
        );
    }

    #[tokio::test]
    async fn callback_accepts_only_the_expected_origin_and_path() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let origin = format!("http://{}", listener.local_addr().unwrap());
        let path = "/complete/test-callback";
        let (sender, receiver) = oneshot::channel();
        let state = Arc::new(CallbackState {
            origin: origin.clone(),
            token: Mutex::new(Some(sender)),
        });
        let server = tokio::spawn(wait_for_callback(
            listener,
            callback_router(path, state),
            receiver,
        ));
        let client = reqwest::Client::new();
        let token = "fixture-for-the-local-callback";
        let endpoint = format!("{origin}{path}");
        let request = || client.post(&endpoint).json(&token);
        assert_eq!(
            request()
                .header(header::ORIGIN, "https://example.invalid")
                .send()
                .await
                .unwrap()
                .status(),
            StatusCode::BAD_REQUEST
        );
        assert_eq!(
            client
                .post(format!("{origin}/complete/other"))
                .header(header::ORIGIN, &origin)
                .json(&token)
                .send()
                .await
                .unwrap()
                .status(),
            StatusCode::NOT_FOUND
        );
        assert_eq!(
            request()
                .header(header::ORIGIN, &origin)
                .send()
                .await
                .unwrap()
                .status(),
            StatusCode::NO_CONTENT
        );
        let delivered = tokio::time::timeout(Duration::from_secs(2), server)
            .await
            .unwrap()
            .unwrap()
            .unwrap();
        assert_eq!(delivered.as_str(), token);
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn linked_vault_requires_the_same_identity_and_the_vault_password() {
        let temp = tempfile::tempdir().unwrap();
        let app = App::new(temp.path().join("test.sqlite")).unwrap();
        let password = "senha-ficticia-de-teste";
        app.open_vault(
            password,
            true,
            Some("teste@example.invalid"),
            None,
            None,
            None,
        )
        .unwrap();
        app.call(json!({"op":"lock"})).await.unwrap();
        let denied = "Confirme seu e-mail para acessar as conversas da conta.";
        let status = app
            .open_vault(
                password,
                false,
                None,
                Some("project-one:test-uid"),
                None,
                Some(Err(denied.to_owned())),
            )
            .unwrap();
        assert_eq!(status["cloud"], true);
        assert_eq!(app.cloud_session().err().unwrap().to_string(), denied);
        assert!(app.call(json!({"op":"list"})).await.unwrap().is_array());
        let closed = app.call(json!({"op":"lock"})).await.unwrap();
        assert_eq!(closed["cloud"], false);
        assert!(app.session().unwrap().cloud.is_none());

        assert!(
            app.open_vault(
                password,
                false,
                Some("teste@example.invalid"),
                None,
                None,
                None
            )
            .is_err()
        );
        assert!(
            app.open_vault(
                password,
                false,
                None,
                Some("project-two:test-uid"),
                None,
                None
            )
            .is_err()
        );
        assert!(
            app.open_vault(
                password,
                false,
                None,
                Some("project-one:other-uid"),
                None,
                None
            )
            .is_err()
        );
        assert!(
            app.open_vault(
                "senha-incorreta",
                false,
                None,
                Some("project-one:test-uid"),
                None,
                None
            )
            .is_err()
        );
        assert!(
            app.open_vault(
                password,
                false,
                None,
                Some("project-one:test-uid"),
                None,
                None
            )
            .is_ok()
        );
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn protected_vault_backup_can_be_recovered_with_its_own_password() {
        let temp = tempfile::tempdir().unwrap();
        let app = App::new(temp.path().join("protected.sqlite")).unwrap();
        let protect = |_: &str| Ok(());
        let key = "chave-ficticia-protegida";
        let account = "project-one:test-uid";
        let password = "senha-ficticia-para-backup";
        app.open_vault(key, true, None, Some(account), Some(&protect), None)
            .unwrap();
        let original = app
            .call(json!({"op":"create","title":"Sessão protegida","origin":"empty","segments":[]}))
            .await
            .unwrap();
        let backup = app
            .call(json!({"op":"backup","password":password}))
            .await
            .unwrap();
        app.call(json!({"op":"lock"})).await.unwrap();
        let guest = app
            .open_temporary(&mut app.session().unwrap(), true)
            .unwrap();
        assert_eq!(guest["guest"], true);
        assert_eq!(app.call(json!({"op":"list"})).await.unwrap(), json!([]));
        app.call(json!({"op":"lock"})).await.unwrap();
        app.open_vault(key, false, None, Some(account), Some(&protect), None)
            .unwrap();
        let list = app.call(json!({"op":"list"})).await.unwrap();
        assert_eq!(list[0]["id"], original);
        let restored = App::new(temp.path().join("restored.sqlite")).unwrap();
        restored
            .call(json!({"op":"restore","password":password,"backup":backup}))
            .await
            .unwrap();
        restored
            .open_vault(password, false, None, Some(account), None, None)
            .unwrap();
        assert_eq!(
            restored.call(json!({"op":"list"})).await.unwrap()[0]["title"],
            "Sessão protegida"
        );
    }
}
