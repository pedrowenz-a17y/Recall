mod ai;
mod audio_drafts;
mod backup;
#[cfg(windows)]
mod bundled_ollama;
pub mod capture;
mod care;
mod compare;
pub mod firebase;
mod maps;
mod model;
mod skills;
mod store;
mod whisper;

use model::{Command, Status};
use rusqlite::{Connection, OptionalExtension, params};
use serde::Serialize;
use serde_json::{Value, json};
use std::{collections::HashMap, fmt, path::PathBuf, sync::Mutex};
use tokio_util::sync::CancellationToken;
use zeroize::Zeroizing;

#[derive(Debug)]
pub struct Error(String);
impl Error {
    pub fn user(message: impl Into<String>) -> Self {
        Self(message.into())
    }
}
impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        self.0.fmt(f)
    }
}
impl std::error::Error for Error {}
impl From<rusqlite::Error> for Error {
    fn from(_: rusqlite::Error) -> Self {
        Self::user("O cofre não conseguiu concluir a operação.")
    }
}
impl From<std::io::Error> for Error {
    fn from(_: std::io::Error) -> Self {
        Self::user("Não foi possível acessar o armazenamento local.")
    }
}
impl From<serde_json::Error> for Error {
    fn from(_: serde_json::Error) -> Self {
        Self::user("Os dados da solicitação são inválidos ou incompatíveis.")
    }
}
pub type Result<T> = std::result::Result<T, Error>;
fn value(data: impl Serialize) -> Result<Value> {
    Ok(serde_json::to_value(data)?)
}

type CloudAccess = std::result::Result<std::sync::Arc<firebase::CloudSession>, String>;

struct Session {
    cloud: Option<CloudAccess>,
    db: Option<Connection>,
    demo: bool,
    guest: bool,
    managed_key: Option<Zeroizing<String>>,
    epoch: u64,
    jobs: HashMap<String, CancellationToken>,
    pair: Option<capture::Pairing>,
    invitation: Option<capture::Invitation>,
}
impl Session {
    fn db(&self) -> Result<&Connection> {
        self.db
            .as_ref()
            .ok_or_else(|| Error::user("Desbloqueie o cofre para continuar."))
    }
    fn db_mut(&mut self) -> Result<&mut Connection> {
        self.db
            .as_mut()
            .ok_or_else(|| Error::user("Desbloqueie o cofre para continuar."))
    }
    fn change(&mut self, db: Option<Connection>, demo: bool) {
        for (_, job) in self.jobs.drain() {
            job.cancel();
        }
        self.cloud = None;
        self.pair = None;
        self.invitation = None;
        self.epoch = self.epoch.wrapping_add(1);
        self.db = db;
        self.demo = demo;
        self.guest = false;
        self.managed_key = None;
    }
}

pub struct App {
    path: PathBuf,
    session: Mutex<Session>,
    capture_ready: std::sync::atomic::AtomicBool,
    ollama: reqwest::Client,
    #[cfg(windows)]
    bundled_ollama: Option<bundled_ollama::BundledOllama>,
    #[cfg(test)]
    ollama_test_url: Option<String>,
}
impl App {
    pub fn check_restart(&self) -> Result<()> {
        let session = self.session()?;
        if let Some(db) = &session.db {
            let active: bool = db.query_row(
                "SELECT EXISTS(SELECT 1 FROM captures WHERE state IN ('active','paused'))
                 OR EXISTS(SELECT 1 FROM audio_drafts WHERE updated_at > unixepoch()-30)",
                [],
                |row| row.get(0),
            )?;
            let recent_audio = session
                .pair
                .as_ref()
                .and_then(|p| p.last_audio)
                .is_some_and(|last| last.elapsed().as_secs() < 30);
            if active || recent_audio || !session.jobs.is_empty() {
                return Err(Error::user(
                    "Conclua a captura e as tarefas em andamento. Aguarde 30 segundos após o último trecho.",
                ));
            }
        }
        Ok(())
    }

    pub fn cloud_session(&self) -> Result<std::sync::Arc<firebase::CloudSession>> {
        self.session()?
            .cloud
            .clone()
            .ok_or_else(|| Error::user("Entre na conta para acessar suas conversas."))?
            .map_err(Error::user)
    }

    pub fn new(path: PathBuf) -> Result<Self> {
        let ollama = reqwest::Client::builder()
            .no_proxy()
            .redirect(reqwest::redirect::Policy::none())
            .connect_timeout(std::time::Duration::from_secs(2))
            .timeout(std::time::Duration::from_secs(180))
            .build()
            .map_err(|_| Error::user("Não foi possível configurar o cliente do Ollama."))?;
        Ok(Self {
            path,
            ollama,
            #[cfg(windows)]
            bundled_ollama: None,
            #[cfg(test)]
            ollama_test_url: None,
            capture_ready: false.into(),
            session: Mutex::new(Session {
                cloud: None,
                db: None,
                demo: false,
                guest: false,
                managed_key: None,
                epoch: 0,
                jobs: HashMap::new(),
                pair: None,
                invitation: None,
            }),
        })
    }
    fn session(&self) -> Result<std::sync::MutexGuard<'_, Session>> {
        self.session
            .lock()
            .map_err(|_| Error::user("A sessão local foi interrompida. Reinicie o Recall."))
    }
    pub async fn call(&self, request: Value) -> Result<Value> {
        let command = serde_json::from_value(request)?;
        match command {
            Command::Compare {
                ids,
                question,
                confirmed,
            } => self.compare(ids, question, confirmed).await,
            Command::Models => self.models().await,
            Command::GenerateMap { id } => self.generate_map(&id).await,
            Command::Ask {
                id,
                request_id,
                question,
                skill,
                segment_id,
            } => {
                self.generate(
                    &id,
                    &request_id,
                    &question,
                    None,
                    skill.as_deref(),
                    segment_id.as_deref(),
                )
                .await
            }
            Command::Summarize {
                id,
                request_id,
                kind,
            } => {
                self.generate(&id, &request_id, "", Some(&kind), None, None)
                    .await
            }
            Command::Open {
                password,
                create,
                email,
            } => {
                let password = Zeroizing::new(password);
                tokio::task::block_in_place(|| {
                    self.open_vault(&password, create, email.as_deref(), None, None, None)
                })
            }
            other => tokio::task::block_in_place(|| self.local(other)),
        }
    }
    fn open_vault(
        &self,
        password: &str,
        create: bool,
        email: Option<&str>,
        firebase_account: Option<&str>,
        device_key: Option<&firebase::ProtectKey>,
        cloud: Option<CloudAccess>,
    ) -> Result<Value> {
        let mut session = self.session()?;
        if session.db.is_some() {
            return Err(Error::user("Saia da sessão atual antes de abrir o cofre."));
        }
        let email = email.map(store::normalize_account_email).transpose()?;
        if create && let Some(protect) = device_key {
            protect(password)?;
        }
        let mut db = store::connect(&self.path, password, create)?;
        let tx = db.transaction()?;
        let registered = store::setting(&tx, "account_email")?;
        let linked = store::setting(&tx, "firebase_account")?;
        match firebase_account {
            Some(account) if linked.is_empty() => {
                store::set_setting(&tx, "firebase_account", account)?
            }
            Some(account) if account == linked => {}
            Some(_) => {
                return Err(Error::user(
                    "Entre com a conta Firebase vinculada a este cofre.",
                ));
            }
            None if !linked.is_empty() => {
                return Err(Error::user("Este cofre usa a entrada pelo Firebase."));
            }
            None => match email {
                Some(email) if registered.is_empty() => {
                    store::set_setting(&tx, "account_email", &email)?
                }
                Some(email) if email == registered => {}
                None if registered.is_empty() => {}
                _ => {
                    return Err(Error::user(
                        "Confira o e-mail cadastrado neste dispositivo.",
                    ));
                }
            },
        }
        tx.execute(
            "UPDATE captures SET state='gap' WHERE state IN ('active','paused')",
            [],
        )?;
        if !create && let Some(protect) = device_key {
            protect(password)?;
        }
        tx.commit()?;
        Self::activate(
            &mut session,
            db,
            cloud,
            device_key.map(|_| Zeroizing::new(password.to_owned())),
        )
    }

    fn activate(
        session: &mut Session,
        db: Connection,
        cloud: Option<CloudAccess>,
        key: Option<Zeroizing<String>>,
    ) -> Result<Value> {
        session.change(Some(db), false);
        session.cloud = cloud;
        session.managed_key = key;
        value(Status {
            cloud: session.cloud.is_some(),
            exists: true,
            unlocked: true,
            demo: false,
            guest: false,
            device_key: session.managed_key.is_some(),
        })
    }

    fn open_temporary(&self, session: &mut Session, guest: bool) -> Result<Value> {
        if session.db.is_some() {
            return Err(Error::user("Saia da sessão atual antes de abrir outra."));
        }
        let db = store::initialize(Connection::open_in_memory()?, &store::id())?;
        if !guest {
            store::seed(&db)?;
        }
        session.change(Some(db), true);
        session.guest = guest;
        value(Status {
            cloud: session.cloud.is_some(),
            exists: self.path.exists(),
            unlocked: true,
            demo: true,
            guest,
            device_key: false,
        })
    }

    fn local(&self, command: Command) -> Result<Value> {
        let mut session = self.session()?;
        match command {
            Command::Status => value(Status {
                cloud: session.cloud.is_some(),
                exists: self.path.exists(),
                unlocked: session.db.is_some(),
                demo: session.demo,
                guest: session.guest,
                device_key: session.managed_key.is_some(),
            }),
            Command::Open { .. } => unreachable!("open handled before taking the session lock"),
            Command::Backup { password } => {
                if session.demo {
                    return Err(Error::user(
                        "O modo de demonstração fica apenas em memória.",
                    ));
                }
                let password = Zeroizing::new(password);
                let key = session.managed_key.clone();
                // A managed login can be using a different file from the legacy database.
                let active_path = session
                    .db()?
                    .path()
                    .map(PathBuf::from)
                    .ok_or_else(|| Error::user("Arquivo de backup indisponível."))?;
                value(backup::export_with_key(
                    session.db_mut()?,
                    &active_path,
                    &password,
                    key.as_deref().map(String::as_str),
                )?)
            }
            Command::Restore { password, backup } => {
                if session.db.is_some() || self.path.exists() {
                    return Err(Error::user(
                        "A restauração exige uma instalação sem cofre e uma sessão fechada.",
                    ));
                }
                let password = Zeroizing::new(password);
                backup::restore(&self.path, &password, &backup)?;
                value(Status {
                    cloud: session.cloud.is_some(),
                    exists: true,
                    unlocked: false,
                    demo: false,
                    guest: false,
                    device_key: false,
                })
            }
            Command::Demo => self.open_temporary(&mut session, false),
            Command::Lock => {
                if let Some(db) = &session.db {
                    db.execute(
                        "UPDATE captures SET state='gap' WHERE state IN ('active','paused')",
                        [],
                    )?;
                }
                session.change(None, false);
                value(Status {
                    cloud: session.cloud.is_some(),
                    exists: self.path.exists(),
                    unlocked: false,
                    demo: false,
                    guest: false,
                    device_key: false,
                })
            }
            Command::AudioDrafts => audio_drafts::list(session.db()?),
            Command::RecoverAudioDraft { id, revision } => {
                value(audio_drafts::recover(session.db_mut()?, &id, revision)?)
            }
            Command::DiscardAudioDraft { id, revision } => {
                value(audio_drafts::discard(session.db_mut()?, &id, revision)?)
            }
            Command::List { query } => value(store::list(session.db()?, &query)?),
            Command::Get { id } => value(store::workspace(session.db()?, &id)?),
            Command::PatientHistory { patient } => value(care::history(session.db()?, &patient)?),
            Command::EditFollowup { id, task_id, text } => value(care::update_task(
                session.db()?,
                &id,
                &task_id,
                None,
                Some(&text),
            )?),
            Command::Clients => value(care::clients(session.db()?)?),
            Command::SaveClient { client } => value(care::save_client(session.db()?, &client)?),
            Command::Patients => value(care::patients(session.db()?)?),
            Command::SessionCare { id } => care::session(session.db()?, &id),
            Command::SetPatient { id, patient } => {
                value(care::set_patient(session.db()?, &id, &patient)?)
            }
            Command::AddFollowup { id, text } => value(care::add_task(session.db()?, &id, &text)?),
            Command::CheckFollowup { id, task_id, done } => value(care::update_task(
                session.db()?,
                &id,
                &task_id,
                Some(done),
                None,
            )?),
            Command::SaveTerm { heard, preferred } => {
                value(care::save_term(session.db()?, &heard, &preferred)?)
            }
            Command::DeleteTerm { heard } => value(
                session
                    .db()?
                    .execute("DELETE FROM glossary WHERE heard=?", [heard])?,
            ),
            Command::Create {
                patient,
                title,
                origin,
                segments,
            } => {
                if origin == "meet" {
                    return Err(Error::user("Inicie a captura pela extensão autorizada."));
                }
                let demo = session.demo;
                let tx = session.db_mut()?.transaction()?;
                let id = store::create(&tx, &title, &origin, &segments, demo)?;
                care::set_patient(&tx, &id, &patient)?;
                tx.commit()?;
                value(id)
            }
            Command::Update {
                id,
                title,
                pinned,
                archived,
                folder,
                tags,
            } => {
                store::validate(&title, 1, 200, "Título")?;
                store::validate(&folder, 0, 160, "Pasta")?;
                if tags.len() > 20 {
                    return Err(Error::user("Use até 20 tags."));
                }
                for tag in &tags {
                    store::validate(tag, 1, 80, "Tag")?;
                }
                let db = session.db()?;
                store::get_conversation(db, &id)?;
                db.execute("UPDATE conversations SET title=?,pinned=?,archived=?,folder=?,tags=?,updated_at=unixepoch() WHERE id=?",
                    params![title.trim(),pinned,archived,folder.trim(),serde_json::to_string(&tags)?,id])?;
                value(true)
            }
            Command::Delete { id } => {
                let db = session.db()?;
                if db.execute("DELETE FROM conversations WHERE id=?", [id])? != 1 {
                    return Err(Error::user("Conversa não encontrada."));
                }
                value(true)
            }
            Command::AddSegment { id, segment } => {
                let tx = session.db_mut()?.transaction()?;
                store::get_conversation(&tx, &id)?;
                store::add_segment(&tx, &id, &segment)?;
                store::touch(&tx, &id)?;
                tx.commit()?;
                value(true)
            }
            Command::EditSegment {
                id,
                segment_id,
                revision,
                speaker,
                text,
                marked,
            } => {
                store::validate(&speaker, 0, 160, "Participante")?;
                store::validate(&text, 1, 24_000, "Trecho")?;
                let tx = session.db_mut()?.transaction()?;
                let current: Option<(String,String,i64)> = tx.query_row("SELECT speaker,text,revision FROM segments WHERE id=? AND conversation_id=?",
                    params![segment_id,id], |r| Ok((r.get(0)?,r.get(1)?,r.get(2)?))).optional()?;
                let (previous_speaker, previous_text, current_rev) =
                    current.ok_or_else(|| Error::user("Trecho não encontrado."))?;
                if revision != current_rev {
                    return Err(Error::user(
                        "O trecho mudou. Reabra a conversa e tente novamente.",
                    ));
                }
                let changed = speaker.trim() != previous_speaker || text.trim() != previous_text;
                if changed {
                    tx.execute(
                        "INSERT INTO revisions(segment_id,version,speaker,text) VALUES(?,?,?,?)",
                        params![segment_id, revision, previous_speaker, previous_text],
                    )?;
                }
                tx.execute("UPDATE segments SET speaker=?,text=?,marked=?,revision=revision+? WHERE id=? AND conversation_id=?",
                    params![speaker.trim(),text.trim(),marked,changed,segment_id,id])?;
                store::touch(&tx, &id)?;
                tx.commit()?;
                value(true)
            }
            Command::Revisions { id, segment_id } => {
                let db = session.db()?;
                let mut stmt = db.prepare("SELECT r.version,r.speaker,r.text,r.created_at FROM revisions r JOIN segments s ON s.id=r.segment_id
                    WHERE s.conversation_id=? AND s.id=? ORDER BY r.version DESC")?;
                let rows = stmt.query_map(params![id,segment_id], |r| Ok(json!({
                    "version":r.get::<_,i64>(0)?,"speaker":r.get::<_,String>(1)?,"text":r.get::<_,String>(2)?,"created_at":r.get::<_,i64>(3)?
                })))?.collect::<rusqlite::Result<Vec<_>>>()?;
                value(rows)
            }
            Command::Notes { id, text } => {
                store::validate(&text, 0, 200_000, "Anotações")?;
                let db = session.db()?;
                if db.execute(
                    "UPDATE conversations SET notes=?,updated_at=unixepoch() WHERE id=?",
                    params![text, id],
                )? != 1
                {
                    return Err(Error::user("Conversa não encontrada."));
                }
                value(true)
            }
            Command::EditSummary {
                id,
                summary_id,
                text,
            } => {
                store::validate(&text, 1, 100_000, "Resumo")?;
                let tx = session.db_mut()?.transaction()?;
                let current: Option<(String, String, Option<String>)> = tx
                    .query_row(
                        "SELECT kind,sources,model FROM summaries WHERE id=? AND conversation_id=?",
                        params![summary_id, id],
                        |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
                    )
                    .optional()?;
                let (kind, sources, model) =
                    current.ok_or_else(|| Error::user("Resumo não encontrado."))?;
                tx.execute("INSERT INTO summaries(conversation_id,kind,text,sources,model) VALUES(?,?,?,?,?)",params![id,kind,text,sources,model])?;
                store::touch(&tx, &id)?;
                tx.commit()?;
                value(true)
            }
            Command::Comparisons => compare::list(session.db()?),
            Command::DeleteComparison { id } => value(
                session
                    .db()?
                    .execute("DELETE FROM comparisons WHERE id=?", [id])?
                    == 1,
            ),
            Command::Skills => value(skills::list(session.db()?)?),
            Command::SaveSkill { skill } => value(skills::save(session.db()?, skill)?),
            Command::GetMap { id } => value(maps::load(session.db()?, &id)?),
            Command::SaveMap {
                id,
                revision,
                graph,
            } => {
                let tx = session.db_mut()?.transaction()?;
                let result = maps::save(&tx, &id, revision, graph)?;
                tx.commit()?;
                value(result)
            }
            Command::Settings => {
                let db = session.db()?;
                value(
                    json!({"model":store::setting(db,"model")?,"embedding":store::setting(db,"embedding")?,
                    "paired":session.pair.is_some(),"capture_ready":self.capture_ready.load(std::sync::atomic::Ordering::Relaxed)}),
                )
            }
            Command::SetModels { model, embedding } => {
                store::validate(&model, 0, 180, "Modelo")?;
                store::validate(&embedding, 0, 180, "Modelo de embeddings")?;
                let tx = session.db_mut()?.transaction()?;
                store::set_setting(&tx, "model", model.trim())?;
                store::set_setting(&tx, "embedding", embedding.trim())?;
                tx.commit()?;
                value(true)
            }
            Command::Cancel { request_id } => {
                if let Some(job) = session.jobs.get(&request_id) {
                    job.cancel();
                }
                value(true)
            }
            Command::BeginPairing => self.begin_pairing(&mut session),
            Command::Pair { extension_id } => self.pair(&mut session, &extension_id),
            Command::RevokePairing => {
                session.db()?.execute(
                    "UPDATE captures SET state='gap' WHERE state IN ('active','paused')",
                    [],
                )?;
                session.pair = None;
                session.invitation = None;
                value(true)
            }
            _ => Err(Error::user("Comando indisponível.")),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const PASSWORD: &str = "a-fictitious-password-only";

    #[tokio::test(flavor = "multi_thread")]
    async fn vault_survives_restart_and_rejects_plaintext_and_wrong_password() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("vault.sqlite");
        let id;
        {
            let app = App::new(path.clone()).unwrap();
            assert!(app.call(json!({"op":"list"})).await.is_err());
            app.call(json!({"op":"open","password":PASSWORD,"create":true}))
                .await
                .unwrap();
            id=app.call(json!({"op":"create","title":"Teste fictício","origin":"manual","segments":[{"text":"private-marker-a9321"}]})).await.unwrap();
            let segment =
                app.call(json!({"op":"get","id":id})).await.unwrap()["segments"][0]["id"].clone();
            app.call(
                json!({"op":"edit_segment","id":id,"segment_id":segment,"revision":0,
                "speaker":"Rita","text":"Revisão, com acentuação.","marked":true}),
            )
            .await
            .unwrap();
            assert!(
                app.call(
                    json!({"op":"edit_segment","id":id,"segment_id":segment,"revision":0,
                "speaker":"Rita","text":"Edição antiga","marked":true})
                )
                .await
                .is_err()
            );
            app.call(json!({"op":"lock"})).await.unwrap();
        }
        let raw = std::fs::read(&path).unwrap();
        assert!(!raw.starts_with(b"SQLite format 3"));
        assert!(
            !raw.windows(b"private-marker-a9321".len())
                .any(|part| part == b"private-marker-a9321")
        );
        assert_eq!(std::fs::read_dir(dir.path()).unwrap().count(), 1);
        let app = App::new(path).unwrap();
        assert!(
            app.call(json!({"op":"open","password":"wrong-password","create":false}))
                .await
                .is_err()
        );
        app.call(json!({"op":"open","password":PASSWORD,"create":false}))
            .await
            .unwrap();
        let data = app.call(json!({"op":"get","id":id})).await.unwrap();
        assert_eq!(data["segments"][0]["text"], "Revisão, com acentuação.");
        assert_eq!(data["segments"][0]["original_text"], "private-marker-a9321");
        let hits = app
            .call(json!({"op":"list","query":"acentuacao"}))
            .await
            .unwrap();
        assert_eq!(hits[0]["id"], id);
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn conversation_scope_and_failed_import_are_transactional() {
        let dir = tempfile::tempdir().unwrap();
        let app = App::new(dir.path().join("never-written.sqlite")).unwrap();
        app.call(json!({"op":"demo"})).await.unwrap();
        let a=app.call(json!({"op":"create","title":"A","origin":"manual","segments":[{"text":"Only in A"}]})).await.unwrap();
        let b = app
            .call(json!({"op":"create","title":"B","origin":"empty"}))
            .await
            .unwrap();
        let foreign =
            app.call(json!({"op":"get","id":a})).await.unwrap()["segments"][0]["id"].clone();
        assert!(
            app.call(
                json!({"op":"edit_segment","id":b,"segment_id":foreign,"revision":0,
            "speaker":"","text":"Not allowed","marked":false})
            )
            .await
            .is_err()
        );
        assert!(app.call(json!({"op":"create","title":"Atomic invalid","origin":"import","segments":[{"text":"okay"},{"text":""}]})).await.is_err());
        assert_eq!(
            app.call(json!({"op":"list","query":"Atomic invalid"}))
                .await
                .unwrap(),
            json!([])
        );
        app.call(json!({"op":"delete","id":a})).await.unwrap();
        assert!(app.call(json!({"op":"get","id":a})).await.is_err());
        app.call(json!({"op":"lock"})).await.unwrap();
        assert_eq!(
            app.call(json!({"op":"status"})).await.unwrap()["exists"],
            false
        );
    }
}
