use crate::{App, Error, Result, Session, audio_drafts, model::SegmentInput, store, value};
use axum::{
    Json, Router,
    extract::{DefaultBodyLimit, State},
    http::{HeaderMap, StatusCode},
    response::IntoResponse,
    routing::post,
};
use rusqlite::{OptionalExtension, params};
use serde::Deserialize;
use serde_json::{Value, json};
use std::{
    sync::{Arc, atomic::Ordering},
    time::{Duration, Instant},
};
use subtle::ConstantTimeEq;
use zeroize::Zeroizing;

const HOST: &str = "127.0.0.1:47642";
const AUTHORIZATION_VERSION: &str = "pt-BR-1";

pub(crate) struct Invitation {
    pin: Zeroizing<String>,
    issued: Instant,
    attempts: u8,
}

pub(crate) struct Pairing {
    extension_id: String,
    token: Zeroizing<String>,
    events: u16,
    period: Instant,
    pub(crate) last_audio: Option<Instant>,
}

#[derive(Deserialize)]
struct Envelope {
    version: u8,
    #[serde(flatten)]
    event: Event,
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case", deny_unknown_fields)]
enum Event {
    Hello,
    #[serde(skip)]
    AudioActivity,
    AudioDraft(audio_drafts::Snapshot),
    AudioReview {
        scope: Option<String>,
        draft_id: String,
        title: String,
        segments: Vec<SegmentInput>,
        #[serde(default)]
        patient: String,
        #[serde(default)]
        moments: Vec<i64>,
    },
    Start {
        meeting_code: String,
        authorization: bool,
        authorization_version: String,
    },
    Transition {
        session_id: String,
        conversation_id: String,
        event_id: String,
        sequence: i64,
        state: String,
    },
    Caption {
        session_id: String,
        conversation_id: String,
        event_id: String,
        sequence: i64,
        caption_id: String,
        elapsed_ms: i64,
        speaker: String,
        text: String,
    },
}

impl App {
    pub fn paired_extension_id(&self) -> Result<String> {
        self.session()?
            .pair
            .as_ref()
            .map(|pair| pair.extension_id.clone())
            .ok_or_else(|| Error::user("Pareie a extensão no Chrome."))
    }

    pub(crate) fn begin_pairing(&self, state: &mut Session) -> Result<Value> {
        state.db()?;
        if !self.capture_ready.load(Ordering::Relaxed) {
            return Err(Error::user(
                "A ponte local está indisponível. Reinicie o Recall.",
            ));
        }
        // The first four bytes of a v4 UUID are entirely random.
        let uuid = uuid::Uuid::new_v4();
        let random = u32::from_be_bytes(uuid.as_bytes()[..4].try_into().unwrap());
        let pin = Zeroizing::new(format!("{:08}", random % 100_000_000));
        let result = json!({"pin":pin.as_str()});
        state.invitation = Some(Invitation {
            pin,
            issued: Instant::now(),
            attempts: 5,
        });
        Ok(result)
    }

    fn redeem(&self, extension_id: &str, pin: &str) -> Result<Value> {
        let mut state = self.session()?;
        let invalid = || {
            Error::user(
                "Código inválido ou expirado. Confira os oito dígitos ou gere outro código no Recall.",
            )
        };
        let mut invitation = state.invitation.take().ok_or_else(invalid)?;
        if invitation.issued.elapsed() >= Duration::from_secs(120) {
            return Err(invalid());
        }
        if !bool::from(invitation.pin.as_bytes().ct_eq(pin.as_bytes())) {
            invitation.attempts -= 1;
            if invitation.attempts > 0 {
                state.invitation = Some(invitation);
            }
            return Err(invalid());
        }
        self.pair(&mut state, extension_id)
    }

    pub(crate) fn pair(&self, state: &mut Session, extension_id: &str) -> Result<Value> {
        if extension_id.len() != 32
            || !extension_id
                .bytes()
                .all(|byte| (b'a'..=b'p').contains(&byte))
        {
            return Err(Error::user("Informe o ID de 32 letras exibido no Chrome."));
        }
        if !self.capture_ready.load(Ordering::Relaxed) {
            return Err(Error::user("A ponte local de captura está indisponível."));
        }
        state.db()?.execute(
            "UPDATE captures SET state='gap' WHERE state IN ('active','paused')",
            [],
        )?;
        let token = Zeroizing::new(format!(
            "{}{}",
            store::id().replace('-', ""),
            store::id().replace('-', "")
        ));
        let response = value(json!({"token":token.as_str()}))?;
        state.invitation = None;
        state.pair = Some(Pairing {
            extension_id: extension_id.into(),
            token,
            events: 0,
            period: Instant::now(),
            last_audio: None,
        });
        Ok(response)
    }

    fn capture(&self, headers: &HeaderMap, request: Envelope) -> Result<Value> {
        if request.version != 1 {
            return Err(Error::user("Versão de captura incompatível."));
        }
        let mut session = self.session()?;
        check_origin(headers, session.pair.as_ref())?;
        let pair = session
            .pair
            .as_mut()
            .ok_or_else(|| Error::user("Pareamento necessário."))?;
        let token = headers
            .get("authorization")
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.strip_prefix("Bearer "))
            .unwrap_or_default();
        if token.len() != pair.token.len()
            || !bool::from(token.as_bytes().ct_eq(pair.token.as_bytes()))
        {
            return Err(Error::user("Pareamento inválido ou expirado."));
        }
        if pair.period.elapsed() >= Duration::from_secs(10) {
            pair.events = 0;
            pair.period = Instant::now();
        }
        if pair.events >= 200 {
            return Err(Error::user("Limite temporário de eventos atingido."));
        }
        pair.events += 1;
        if matches!(request.event, Event::AudioActivity) {
            pair.last_audio = Some(Instant::now());
            return Ok(json!({"version":1}));
        }
        if matches!(request.event, Event::Hello) {
            let scope = if session.demo {
                None
            } else {
                Some(audio_drafts::scope(session.db()?)?)
            };
            return Ok(json!({"version":1,"draft_scope":scope}));
        }
        if let Event::AudioDraft(snapshot) = &request.event {
            if session.demo {
                return Err(Error::user("A sessão temporária não salva rascunhos."));
            }
            return audio_drafts::checkpoint(session.db_mut()?, snapshot);
        }
        let demo = session.demo;
        let tx = session.db_mut()?.transaction()?;
        if let Event::AudioReview {
            scope,
            draft_id,
            patient,
            moments,
            title,
            segments,
        } = &request.event
        {
            if let Some(expected) = scope {
                audio_drafts::check_scope(&tx, expected)?;
            }
            if segments.is_empty() {
                return Err(Error::user("Revise a transcrição antes de salvar."));
            }
            let id = uuid::Uuid::parse_str(draft_id)
                .map_err(|_| Error::user("Rascunho inválido."))?
                .to_string();
            let existing: Option<String> = tx
                .query_row("SELECT title FROM conversations WHERE id=?", [&id], |row| {
                    row.get(0)
                })
                .optional()?;
            if let Some(previous_title) = existing {
                let previous = store::segments(&tx, &id)?;
                if previous_title != title.trim()
                    || store::get_conversation(&tx, &id)?.patient != patient.trim()
                    || crate::care::moments(&tx, &id)? != *moments
                    || !previous
                        .iter()
                        .map(|s| (s.text.as_str(), s.speaker.as_str(), s.start_ms, s.end_ms))
                        .eq(segments
                            .iter()
                            .map(|s| (s.text.trim(), s.speaker.trim(), s.start_ms, s.end_ms)))
                {
                    return Err(Error::user(
                        "Este rascunho já foi salvo. Confira a conversa no histórico.",
                    ));
                }
            } else {
                store::create_with_id(&tx, id.clone(), title, "import", segments, demo)?;
                crate::care::set_patient(&tx, &id, patient)?;
                crate::care::save_moments(&tx, &id, moments)?;
            }
            audio_drafts::close(&tx, &id)?;
            tx.commit()?;
            return Ok(json!({"conversation_id":id}));
        }
        if let Event::Start {
            meeting_code,
            authorization,
            authorization_version,
        } = request.event
        {
            if !authorization
                || authorization_version != AUTHORIZATION_VERSION
                || !valid_meeting(&meeting_code)
            {
                return Err(Error::user("Confirme a autorização em uma reunião válida."));
            }
            let duplicate: bool=tx.query_row("SELECT EXISTS(SELECT 1 FROM captures WHERE meeting_code=? AND state IN ('active','paused'))",
                [&meeting_code],|r|r.get(0))?;
            if duplicate {
                return Err(Error::user(
                    "Essa reunião já possui captura ativa ou pausada.",
                ));
            }
            let conversation_id = store::create(
                &tx,
                &format!("Reunião do Google Meet · {meeting_code}"),
                "meet",
                &[],
                demo,
            )?;
            let session_id = store::id();
            tx.execute("INSERT INTO captures(id,conversation_id,meeting_code,authorization_version,state) VALUES(?,?,?,?,'active')",
                params![session_id,conversation_id,meeting_code,authorization_version])?;
            tx.commit()?;
            return Ok(
                json!({"session_id":session_id,"conversation_id":conversation_id,"committed":true}),
            );
        }
        let (sid, cid, eid, seq) = match &request.event {
            Event::Caption {
                session_id,
                conversation_id,
                event_id,
                sequence,
                ..
            }
            | Event::Transition {
                session_id,
                conversation_id,
                event_id,
                sequence,
                ..
            } => (session_id, conversation_id, event_id, *sequence),
            _ => return Err(Error::user("Evento desconhecido.")),
        };
        if uuid::Uuid::parse_str(eid).is_err() {
            return Err(Error::user("Identificador de evento inválido."));
        }
        let current: Option<(String, i64)> = tx
            .query_row(
                "SELECT state,last_sequence FROM captures WHERE id=? AND conversation_id=?",
                params![sid, cid],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .optional()?;
        let (state, last) =
            current.ok_or_else(|| Error::user("Sessão de captura não encontrada."))?;
        let previous: Option<i64> = tx
            .query_row(
                "SELECT sequence FROM capture_events WHERE session_id=? AND event_id=?",
                params![sid, eid],
                |r| r.get(0),
            )
            .optional()?;
        if previous == Some(seq) {
            return Ok(json!({"committed":true,"duplicate":true}));
        }
        if previous.is_some() || last.checked_add(1) != Some(seq) {
            return Err(Error::user(
                "Sequência de captura inválida. A sessão pode conter lacunas.",
            ));
        }
        match &request.event {
            Event::Transition { state: next, .. } => {
                if !matches!(
                    (state.as_str(), next.as_str()),
                    ("active", "paused" | "finished" | "gap")
                        | ("paused", "active" | "finished" | "gap")
                ) {
                    return Err(Error::user("A mudança de estado não é permitida."));
                }
                tx.execute("UPDATE captures SET state=? WHERE id=?", params![next, sid])?;
            }
            Event::Caption {
                caption_id,
                elapsed_ms,
                speaker,
                text,
                ..
            } => {
                if state != "active" {
                    return Err(Error::user("A captura precisa estar ativa."));
                }
                if uuid::Uuid::parse_str(caption_id).is_err() {
                    return Err(Error::user("Identificador de legenda inválido."));
                }
                let input = SegmentInput {
                    speaker: speaker.clone(),
                    text: text.clone(),
                    start_ms: Some(*elapsed_ms),
                    end_ms: None,
                };
                store::validate_segment(&input)?;
                let existing: Option<String>=tx.query_row("SELECT segment_id FROM capture_segments WHERE session_id=? AND caption_id=?",
                    params![sid,caption_id],|r|r.get(0)).optional()?;
                if let Some(id) = existing {
                    tx.execute(
                        "UPDATE segments SET original_text=?1, original_speaker=?2,
                        text=CASE WHEN revision=0 THEN ?1 ELSE text END,
                        speaker=CASE WHEN revision=0 THEN ?2 ELSE speaker END
                        WHERE id=?3 AND conversation_id=?4",
                        params![text.trim(), speaker.trim(), id, cid],
                    )?;
                } else {
                    let id = store::add_segment(&tx, cid, &input)?;
                    tx.execute(
                        "INSERT INTO capture_segments VALUES(?,?,?)",
                        params![sid, caption_id, id],
                    )?;
                }
            }
            _ => return Err(Error::user("Evento desconhecido.")),
        }
        tx.execute(
            "INSERT INTO capture_events VALUES(?,?,?)",
            params![sid, eid, seq],
        )?;
        tx.execute(
            "UPDATE captures SET last_sequence=? WHERE id=?",
            params![seq, sid],
        )?;
        store::touch(&tx, cid)?;
        tx.commit()?;
        Ok(json!({"committed":true}))
    }
}

fn valid_meeting(code: &str) -> bool {
    code.split('-').map(str::len).eq([3, 4, 3])
        && code.bytes().all(|b| b.is_ascii_lowercase() || b == b'-')
}
fn check_origin(headers: &HeaderMap, pair: Option<&Pairing>) -> Result<String> {
    let host = headers.get("host").and_then(|h| h.to_str().ok());
    let expected = pair
        .map(|p| format!("chrome-extension://{}", p.extension_id))
        .unwrap_or_default();
    if expected.is_empty()
        || host != Some(HOST)
        || headers.get("origin").and_then(|h| h.to_str().ok()) != Some(&expected)
    {
        return Err(Error::user("Origem da extensão não autorizada."));
    }
    Ok(expected)
}
fn pairing_origin(headers: &HeaderMap) -> Option<(&str, &str)> {
    if headers.get("host")?.to_str().ok()? != HOST {
        return None;
    }
    let origin = headers.get("origin")?.to_str().ok()?;
    let id = origin.strip_prefix("chrome-extension://")?;
    (id.len() == 32 && id.bytes().all(|b| (b'a'..=b'p').contains(&b))).then_some((origin, id))
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Redeem {
    pin: String,
}

async fn redeem(
    State(app): State<Arc<App>>,
    headers: HeaderMap,
    Json(input): Json<Redeem>,
) -> impl IntoResponse {
    let Some((origin, id)) = pairing_origin(&headers) else {
        return StatusCode::FORBIDDEN.into_response();
    };
    let (status, body) = match app.redeem(id, &input.pin) {
        Ok(data) => (StatusCode::OK, data),
        Err(error) => (StatusCode::BAD_REQUEST, json!({"error":error.to_string()})),
    };
    (
        status,
        [
            ("access-control-allow-origin", origin),
            ("cache-control", "no-store"),
        ],
        Json(body),
    )
        .into_response()
}

async fn pairing_preflight(headers: HeaderMap) -> impl IntoResponse {
    let Some((origin, _)) = pairing_origin(&headers) else {
        return StatusCode::FORBIDDEN.into_response();
    };
    (
        StatusCode::NO_CONTENT,
        [
            ("access-control-allow-origin", origin),
            ("access-control-allow-methods", "POST"),
            ("access-control-allow-headers", "content-type"),
        ],
    )
        .into_response()
}

async fn receive(
    State(app): State<Arc<App>>,
    headers: HeaderMap,
    Json(input): Json<Envelope>,
) -> impl IntoResponse {
    let origin = app
        .session()
        .and_then(|s| check_origin(&headers, s.pair.as_ref()));
    match origin {
        Ok(origin) => match app.capture(&headers, input) {
            Ok(result) => (
                StatusCode::OK,
                [("access-control-allow-origin", origin)],
                Json(result),
            ),
            Err(error) => (
                StatusCode::BAD_REQUEST,
                [("access-control-allow-origin", origin)],
                Json(json!({"error":error.to_string()})),
            ),
        },
        Err(_) => (
            StatusCode::FORBIDDEN,
            [("access-control-allow-origin", String::new())],
            Json(json!({"error":"Origem da extensão não autorizada."})),
        ),
    }
}
async fn audio(
    State(app): State<Arc<App>>,
    headers: HeaderMap,
    pcm: axum::body::Bytes,
) -> impl IntoResponse {
    let hello = || {
        app.capture(
            &headers,
            Envelope {
                version: 1,
                event: if pcm.is_empty() {
                    Event::Hello
                } else {
                    Event::AudioActivity
                },
            },
        )
    };
    if hello().is_err() {
        return (
            StatusCode::FORBIDDEN,
            Json(json!({"error":"Pareie a extensão e desbloqueie o cofre."})),
        )
            .into_response();
    }
    let origin = headers.get("origin").cloned().unwrap();
    let result = super::whisper::transcribe(&pcm).await;
    let Ok(info) = hello() else {
        return (
            StatusCode::FORBIDDEN,
            Json(json!({"error":"O pareamento foi encerrado."})),
        )
            .into_response();
    };
    let (status, body) = match result {
        Ok(text) if pcm.is_empty() => (
            StatusCode::OK,
            json!({"text":text,"model":super::whisper::MODEL_ID,"draft_scope":info["draft_scope"]}),
        ),
        Ok(text) => (StatusCode::OK, json!({"text":text})),
        Err(error) => (StatusCode::BAD_REQUEST, json!({"error":error})),
    };
    (
        status,
        [("access-control-allow-origin", origin)],
        Json(body),
    )
        .into_response()
}
async fn preflight(State(app): State<Arc<App>>, headers: HeaderMap) -> impl IntoResponse {
    let result = app
        .session()
        .and_then(|s| check_origin(&headers, s.pair.as_ref()));
    let status = if result.is_ok() {
        StatusCode::NO_CONTENT
    } else {
        StatusCode::FORBIDDEN
    };
    (
        status,
        [
            ("access-control-allow-origin", result.unwrap_or_default()),
            ("access-control-allow-methods", "POST".into()),
            (
                "access-control-allow-headers",
                "authorization,content-type".into(),
            ),
        ],
    )
}
pub async fn serve(app: Arc<App>) {
    if let Ok(listener) = tokio::net::TcpListener::bind(HOST).await {
        app.capture_ready.store(true, Ordering::Relaxed);
        let router = Router::new()
            .route("/v1/pair", post(redeem).options(pairing_preflight))
            .route("/v1/capture", post(receive).options(preflight))
            .layer(DefaultBodyLimit::max(32_768))
            .route(
                "/v1/audio",
                post(audio)
                    .options(preflight)
                    .layer(DefaultBodyLimit::max(640_000)),
            )
            .route(
                "/v1/audio/draft",
                post(receive)
                    .options(preflight)
                    .layer(DefaultBodyLimit::max(2_000_000)),
            )
            .route(
                "/v1/audio/review",
                post(receive)
                    .options(preflight)
                    .layer(DefaultBodyLimit::max(2_000_000)),
            )
            .with_state(app.clone());
        let _ = axum::serve(listener, router).await;
        app.capture_ready.store(false, Ordering::Relaxed);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test(flavor = "multi_thread")]
    async fn pairing_invitation_expires_and_can_be_redeemed_only_once() {
        let dir = tempfile::tempdir().unwrap();
        let app = App::new(dir.path().join("vault.sqlite")).unwrap();
        let issue = || app.call(json!({"op":"begin_pairing"}));
        assert!(issue().await.is_err());
        app.call(json!({"op":"demo"})).await.unwrap();
        app.capture_ready.store(true, Ordering::Relaxed);
        let id = "b".repeat(32);
        let mut headers = HeaderMap::new();
        headers.insert("host", HOST.parse().unwrap());
        headers.insert("origin", "https://example.test".parse().unwrap());
        assert!(pairing_origin(&headers).is_none());
        headers.insert(
            "origin",
            format!("chrome-extension://{id}").parse().unwrap(),
        );
        assert_eq!(pairing_origin(&headers).unwrap().1, id);
        let first = issue().await.unwrap();
        let pin = first["pin"].as_str().unwrap();
        assert_eq!(pin.len(), 8);
        for _ in 0..5 {
            assert!(app.redeem(&id, "invalid").is_err());
        }
        assert!(app.redeem(&id, pin).is_err());
        let next = issue().await.unwrap();
        app.session().unwrap().invitation.as_mut().unwrap().issued =
            Instant::now() - Duration::from_secs(121);
        assert!(app.redeem(&id, next["pin"].as_str().unwrap()).is_err());
        let last = issue().await.unwrap();
        let pin = last["pin"].as_str().unwrap();
        assert!(app.redeem(&id, pin).unwrap()["token"].as_str().is_some());
        assert!(app.redeem(&id, pin).is_err());
        let pending = issue().await.unwrap();
        app.call(json!({"op":"lock"})).await.unwrap();
        assert!(app.redeem(&id, pending["pin"].as_str().unwrap()).is_err());
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn authorization_sequence_idempotence_pause_and_scope() {
        let dir = tempfile::tempdir().unwrap();
        let app = App::new(dir.path().join("vault.sqlite")).unwrap();
        app.call(json!({"op":"demo"})).await.unwrap();
        app.capture_ready.store(true, Ordering::Relaxed);
        let extension_id = "a".repeat(32);
        let token = app
            .call(json!({"op":"pair","extension_id":extension_id}))
            .await
            .unwrap()["token"]
            .as_str()
            .unwrap()
            .to_owned();
        let mut headers = HeaderMap::new();
        headers.insert("host", HOST.parse().unwrap());
        headers.insert("origin", "https://example.test".parse().unwrap());
        headers.insert("authorization", format!("Bearer {token}").parse().unwrap());
        let capture = |headers: &HeaderMap, data: Value| {
            app.capture(headers, serde_json::from_value(data).unwrap())
        };
        assert!(capture(&headers, json!({"version":1,"kind":"hello"})).is_err());
        headers.insert(
            "origin",
            format!("chrome-extension://{extension_id}")
                .parse()
                .unwrap(),
        );
        let invalid = json!({"version":1,"kind":"start","meeting_code":"abc-wxyz-def","authorization":false,"authorization_version":AUTHORIZATION_VERSION});
        assert!(capture(&headers, invalid.clone()).is_err());
        let mut start = invalid;
        start["authorization"] = true.into();
        let started = capture(&headers, start.clone()).unwrap();
        assert!(capture(&headers, start).is_err());
        let sid = &started["session_id"];
        let cid = &started["conversation_id"];
        let caption_id = store::id();
        let caption = |sequence, text: &str| {
            json!({"version":1,"kind":"caption","session_id":sid,"conversation_id":cid,
            "event_id":store::id(),"sequence":sequence,"caption_id":caption_id,"elapsed_ms":1,"speaker":"Teste","text":text})
        };
        let first = caption(1, "Um");
        assert!(
            capture(&headers, first.clone()).unwrap()["committed"]
                .as_bool()
                .unwrap()
        );
        assert!(
            capture(&headers, first).unwrap()["duplicate"]
                .as_bool()
                .unwrap()
        );
        let mut foreign = caption(2, "Outro");
        foreign["conversation_id"] = store::id().into();
        assert!(capture(&headers, foreign).is_err());
        capture(&headers, caption(2, "Um dois")).unwrap();
        let transition = |sequence, state: &str| {
            json!({"version":1,"kind":"transition","session_id":sid,
            "conversation_id":cid,"event_id":store::id(),"sequence":sequence,"state":state})
        };
        capture(&headers, transition(3, "paused")).unwrap();
        assert!(capture(&headers, caption(4, "Pausado")).is_err());
        capture(&headers, transition(4, "active")).unwrap();
        capture(&headers, transition(5, "finished")).unwrap();
        assert!(capture(&headers, caption(6, "Finalizado")).is_err());
        let workspace = app.call(json!({"op":"get","id":cid})).await.unwrap();
        assert_eq!(workspace["segments"].as_array().unwrap().len(), 1);
        assert_eq!(workspace["segments"][0]["text"], "Um dois");
        assert_eq!(workspace["capture_state"], "finished");
        let audio_id = store::id();
        let review = json!({"version":1,"kind":"audio_review","draft_id":audio_id,"title":"Fictícia","patient":"P-007","moments":[42,2050,2500],"segments":[{"text":"Um","start_ms":0,"end_ms":2000},{"text":"Dois","start_ms":2500,"end_ms":3000}]});
        capture(&headers, review.clone()).unwrap();
        capture(&headers, review.clone()).unwrap();
        let mut conflict = review;
        conflict["patient"] = "P-008".into();
        assert!(capture(&headers, conflict).is_err());
        let detail = app.call(json!({"op":"get","id":audio_id})).await.unwrap();
        assert_eq!(detail["segments"][0]["marked"], true);
        assert_eq!(detail["segments"][1]["marked"], true);
        let care = app
            .call(json!({"op":"session_care","id":audio_id}))
            .await
            .unwrap();
        assert_eq!(care["moments"], json!([42, 2050, 2500]));
        app.call(json!({"op":"revoke_pairing"})).await.unwrap();
        assert!(capture(&headers, json!({"version":1,"kind":"hello"})).is_err());
    }

    fn test_pair(app: &App) -> HeaderMap {
        app.capture_ready.store(true, Ordering::Relaxed);
        let id = "b".repeat(32);
        let token = app.pair(&mut app.session().unwrap(), &id).unwrap();
        let mut headers = HeaderMap::new();
        headers.insert("host", HOST.parse().unwrap());
        headers.insert(
            "origin",
            format!("chrome-extension://{id}").parse().unwrap(),
        );
        headers.insert(
            "authorization",
            format!("Bearer {}", token["token"].as_str().unwrap())
                .parse()
                .unwrap(),
        );
        headers
    }

    fn post_event(app: &App, headers: &HeaderMap, body: Value) -> Result<Value> {
        app.capture(headers, serde_json::from_value(body)?)
    }

    fn snapshot(id: &str, scope: &Value, revision: i64) -> Value {
        json!({"version":1, "kind":"audio_draft","draft_id":id,"revision":revision,"scope":scope,
               "title":"Teste","patient":"P-001","moments":[50],
               "segments":[{"speaker":"Microfone","text":"Fala fictícia","start_ms":0,"end_ms":100}]})
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn encrypted_audio_draft_survives_restart_and_recovers_once() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("vault.sqlite");
        let id = store::id();
        let key = store::id();
        let hello = json!({"version":1,"kind":"hello"});
        let list = json!({"op":"audio_drafts"});
        let app = App::new(path.clone()).unwrap();
        app.open_vault(&key, true, None, None, None, None).unwrap();
        let headers = test_pair(&app);
        let scope = post_event(&app, &headers, hello.clone()).unwrap()["draft_scope"].clone();
        assert!(scope.is_string());
        let first = snapshot(&id, &scope, 1);
        app.check_restart().unwrap();
        assert!(post_event(&app, &HeaderMap::new(), first.clone()).is_err());
        assert!(post_event(&app, &headers, snapshot(&id, &json!(store::id()), 1)).is_err());
        for _ in 0..2 {
            assert_eq!(
                post_event(&app, &headers, first.clone()).unwrap()["committed"],
                true
            );
        }
        assert!(app.check_restart().is_err());
        let mut next = snapshot(&id, &scope, 3);
        next["segments"]
            .as_array_mut()
            .unwrap()
            .push(json!({"speaker":"Aba","text":"Segundo trecho","start_ms":100,"end_ms":200}));
        post_event(&app, &headers, next).unwrap();
        assert!(post_event(&app, &headers, first).is_err());
        assert!(post_event(&app, &headers, snapshot(&id, &scope, 3)).is_err());
        let mut invalid = snapshot(&id, &scope, 4);
        invalid["moments"] = json!([100, 50]);
        assert!(post_event(&app, &headers, invalid).is_err());
        assert!(app.call(json!({"op":"get","id":id})).await.is_err());
        drop(app);
        let disk = std::fs::read(&path).unwrap();
        assert!(!disk.windows(14).any(|w| w == b"Segundo trecho"));
        let app = App::new(path).unwrap();
        assert!(app.call(list.clone()).await.is_err());
        app.open_vault(&key, false, None, None, None, None).unwrap();
        let fresh = test_pair(&app);
        assert!(post_event(&app, &headers, hello.clone()).is_err());
        assert_eq!(
            post_event(&app, &fresh, hello).unwrap()["draft_scope"],
            scope
        );
        let rows = app.call(list.clone()).await.unwrap();
        assert_eq!(rows[0]["segment_count"], 2);
        assert!(rows[0].get("patient").is_none() && rows[0].get("segments").is_none());
        for op in ["recover_audio_draft", "discard_audio_draft"] {
            assert!(
                app.call(json!({"op":op,"id":id,"revision":1}))
                    .await
                    .is_err()
            );
        }
        let recover = json!({"op":"recover_audio_draft","id":id,"revision":3});
        assert_eq!(app.call(recover.clone()).await.unwrap(), id);
        assert!(app.call(recover).await.is_err());
        app.check_restart().unwrap();
        app.capture(
            &fresh,
            Envelope {
                version: 1,
                event: Event::AudioActivity,
            },
        )
        .unwrap();
        assert!(app.check_restart().is_err());
        let detail = app.call(json!({"op":"get","id":id})).await.unwrap();
        assert_eq!(detail["segments"][0]["marked"], true);
        assert_eq!(detail["segments"][1]["speaker"], "Aba");
        assert_eq!(detail["segments"][1]["end_ms"], 200);
        assert_eq!(detail["conversation"]["patient"], "P-001");
        assert!(post_event(&app, &fresh, snapshot(&id, &scope, 5)).is_err());
        assert_eq!(app.call(list).await.unwrap(), json!([]));
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn audio_draft_guest_discard_and_review_are_safe() {
        let dir = tempfile::tempdir().unwrap();
        let app = App::new(dir.path().join("vault.sqlite")).unwrap();
        let hello = json!({"version":1,"kind":"hello"});
        let list = json!({"op":"audio_drafts"});
        let id = store::id();
        app.call(json!({"op":"demo"})).await.unwrap();
        let headers = test_pair(&app);
        assert!(post_event(&app, &headers, hello.clone()).unwrap()["draft_scope"].is_null());
        assert!(post_event(&app, &headers, snapshot(&id, &json!(store::id()), 1)).is_err());
        app.call(json!({"op":"lock"})).await.unwrap();
        app.open_vault(&store::id(), true, None, None, None, None)
            .unwrap();
        let headers = test_pair(&app);
        let scope = post_event(&app, &headers, hello).unwrap()["draft_scope"].clone();
        post_event(&app, &headers, snapshot(&id, &scope, 1)).unwrap();
        app.call(json!({"op":"discard_audio_draft","id":id,"revision":1}))
            .await
            .unwrap();
        assert!(post_event(&app, &headers, snapshot(&id, &scope, 2)).is_err());
        let id = store::id();
        post_event(&app, &headers, snapshot(&id, &scope, 1)).unwrap();
        let mut review = snapshot(&id, &scope, 2);
        review.as_object_mut().unwrap().remove("revision");
        review["kind"] = "audio_review".into();
        review["moments"] = json!([-10]);
        assert!(post_event(&app, &headers, review.clone()).is_err());
        assert_eq!(app.call(list.clone()).await.unwrap()[0]["revision"], 1);
        review["moments"] = json!([42]);
        for _ in 0..2 {
            post_event(&app, &headers, review.clone()).unwrap();
        }
        assert!(post_event(&app, &headers, snapshot(&id, &scope, 3)).is_err());
        assert_eq!(app.call(list).await.unwrap(), json!([]));
    }
}
