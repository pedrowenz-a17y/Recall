use crate::{Error, Result, model::*};
use rusqlite::{Connection, OptionalExtension, Row, params};
use std::{fs::OpenOptions, path::Path, time::Duration};
use uuid::Uuid;

pub fn id() -> String {
    Uuid::new_v4().to_string()
}

pub fn validate(text: &str, min: usize, max: usize, field: &str) -> Result<()> {
    if text.trim().chars().count() < min || text.len() > max || text.contains('\0') {
        return Err(Error::user(format!(
            "{field}: verifique o tamanho e o conteúdo."
        )));
    }
    Ok(())
}

pub fn normalize_account_email(email: &str) -> Result<String> {
    let email = email.trim();
    let valid = email.split_once('@').is_some_and(|(name, domain)| {
        !name.is_empty()
            && domain
                .split_once('.')
                .is_some_and(|(left, right)| !left.is_empty() && !right.is_empty())
    });
    if !valid
        || email.len() > 254
        || email.matches('@').count() != 1
        || email.chars().any(|c| c.is_whitespace() || c.is_control())
    {
        return Err(Error::user("Informe um e-mail válido."));
    }
    Ok(email.to_lowercase())
}

pub fn connect(path: &Path, password: &str, create: bool) -> Result<Connection> {
    validate(password, if create { 12 } else { 1 }, 512, "Senha")?;
    if create == path.exists() {
        return Err(Error::user(if create {
            "Já existe um cofre."
        } else {
            "Nenhum cofre foi criado."
        }));
    }
    if create {
        if let Some(dir) = path.parent() {
            std::fs::create_dir_all(dir)?;
        }
        let mut options = OpenOptions::new();
        options.write(true).create_new(true);
        #[cfg(unix)]
        {
            use std::os::unix::fs::OpenOptionsExt;
            options.mode(0o600);
        }
        options.open(path)?;
    }
    let db = Connection::open_with_flags(path, rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE)?;
    initialize(db, password)
}

pub const MIGRATIONS: &[&str] = &[
    include_str!("../migrations/001-core.sql"),
    include_str!("../migrations/002-capture.sql"),
    include_str!("../migrations/003-maps.sql"),
    include_str!("../migrations/004-skills.sql"),
    include_str!("../migrations/005-comparisons.sql"),
    include_str!("../migrations/006-sessions.sql"),
    include_str!("../migrations/007-clients.sql"),
    include_str!("../migrations/008-audio-drafts.sql"),
];

pub fn initialize(mut db: Connection, password: &str) -> Result<Connection> {
    db.pragma_update(None, "key", password)?;
    let cipher: Option<String> = db
        .pragma_query_value(None, "cipher_version", |r| r.get(0))
        .optional()?;
    if cipher.is_none_or(|v| v.is_empty()) {
        return Err(Error::user("SQLCipher indisponível."));
    }
    db.busy_timeout(Duration::from_secs(4))?;
    db.query_row("SELECT count(*) FROM sqlite_master", [], |r| {
        r.get::<_, i64>(0)
    })
    .map_err(|_| {
        Error::user("Não foi possível abrir o cofre. Verifique a senha e a integridade do arquivo.")
    })?;
    db.execute_batch("PRAGMA foreign_keys=ON; PRAGMA temp_store=MEMORY; PRAGMA secure_delete=ON; PRAGMA cipher_memory_security=ON;")?;
    let version = db.pragma_query_value(None, "user_version", |r| r.get::<_, i64>(0))?;
    let version = usize::try_from(version).map_err(|_| Error::user("Versão do cofre inválida."))?;
    if version > MIGRATIONS.len() {
        return Err(Error::user(
            "O cofre foi criado com uma versão mais recente do Recall AI.",
        ));
    }
    for sql in &MIGRATIONS[version..] {
        let tx = db.transaction()?;
        tx.execute_batch(sql)?;
        tx.commit()?;
    }
    Ok(db)
}

const COLUMNS: &str = "c.id,c.title,c.origin,c.created_at,c.updated_at,c.pinned,c.archived,c.demo,c.folder,c.tags,(SELECT count(*) FROM segments WHERE conversation_id=c.id),c.patient";
fn conversation(row: &Row<'_>) -> rusqlite::Result<Conversation> {
    let tags: String = row.get(9)?;
    Ok(Conversation {
        id: row.get(0)?,
        title: row.get(1)?,
        origin: row.get(2)?,
        created_at: row.get(3)?,
        updated_at: row.get(4)?,
        pinned: row.get(5)?,
        archived: row.get(6)?,
        demo: row.get(7)?,
        folder: row.get(8)?,
        tags: serde_json::from_str(&tags).map_err(json_column)?,
        segment_count: row.get(10)?,
        patient: row.get(11)?,
    })
}
fn json_column(error: serde_json::Error) -> rusqlite::Error {
    rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(error))
}
pub fn get_conversation(db: &Connection, id: &str) -> Result<Conversation> {
    db.query_row(
        &format!("SELECT {COLUMNS} FROM conversations c WHERE c.id=?"),
        [id],
        conversation,
    )
    .optional()?
    .ok_or_else(|| Error::user("Conversa não encontrada."))
}
pub fn fts_query(query: &str) -> String {
    query
        .split(|c: char| !c.is_alphanumeric())
        .filter(|s| !s.is_empty() && s.len() < 80)
        .take(32)
        .map(|s| format!("\"{s}\""))
        .collect::<Vec<_>>()
        .join(" OR ")
}
pub fn list(db: &Connection, query: &str) -> Result<Vec<Conversation>> {
    let fts = fts_query(query);
    let mut stmt = db.prepare(&format!("SELECT {COLUMNS} FROM conversations c
        WHERE ?1='' OR instr(lower(c.title), lower(?1))>0 OR instr(lower(c.folder),lower(?1))>0
        OR instr(lower(c.patient),lower(?1))>0 OR instr(lower(c.tags),lower(?1))>0 OR c.id IN (SELECT conversation_id FROM segment_search WHERE segment_search MATCH ?2)
        ORDER BY c.pinned DESC,c.updated_at DESC,c.rowid DESC LIMIT 1000"))?;
    Ok(stmt
        .query_map(params![query.trim(), fts], conversation)?
        .collect::<rusqlite::Result<_>>()?)
}
pub fn touch(db: &Connection, id: &str) -> Result<()> {
    db.execute(
        "UPDATE conversations SET updated_at=unixepoch() WHERE id=?",
        [id],
    )?;
    Ok(())
}
pub fn validate_segment(s: &SegmentInput) -> Result<()> {
    validate(&s.speaker, 0, 160, "Participante")?;
    validate(&s.text, 1, 24_000, "Trecho")?;
    if s.start_ms
        .is_some_and(|ms| !(0..=604_800_000).contains(&ms))
        || s.end_ms
            .is_some_and(|ms| !(s.start_ms.unwrap_or(0)..=604_800_000).contains(&ms))
    {
        return Err(Error::user("Intervalo de tempo inválido."));
    }
    Ok(())
}
pub fn add_segment(db: &Connection, conversation_id: &str, s: &SegmentInput) -> Result<String> {
    validate_segment(s)?;
    let segment_id = id();
    db.execute("INSERT INTO segments(id,conversation_id,position,speaker,text,original_text,original_speaker,start_ms,end_ms)
      VALUES(?1,?2,(SELECT coalesce(max(position),0)+1 FROM segments WHERE conversation_id=?2),?3,?4,?4,?3,?5,?6)",
      params![segment_id, conversation_id, s.speaker.trim(), s.text.trim(), s.start_ms, s.end_ms])?;
    Ok(segment_id)
}
pub fn create(
    db: &Connection,
    title: &str,
    origin: &str,
    segments: &[SegmentInput],
    demo: bool,
) -> Result<String> {
    create_with_id(db, id(), title, origin, segments, demo)
}

pub fn create_with_id(
    db: &Connection,
    conversation_id: String,
    title: &str,
    origin: &str,
    segments: &[SegmentInput],
    demo: bool,
) -> Result<String> {
    validate(title, 1, 200, "Título")?;
    if !matches!(origin, "manual" | "empty" | "import" | "meet") || segments.len() > 4000 {
        return Err(Error::user("Origem ou quantidade de trechos inválida."));
    }
    db.execute(
        "INSERT INTO conversations(id,title,origin,demo) VALUES(?,?,?,?)",
        params![conversation_id, title.trim(), origin, demo],
    )?;
    for segment in segments {
        add_segment(db, &conversation_id, segment)?;
    }
    Ok(conversation_id)
}
pub fn segments(db: &Connection, id: &str) -> Result<Vec<Segment>> {
    let mut stmt = db.prepare(
        "SELECT id,speaker,text,original_text,original_speaker,start_ms,end_ms,revision,marked
        FROM segments WHERE conversation_id=? ORDER BY position",
    )?;
    Ok(stmt
        .query_map([id], |r| {
            Ok(Segment {
                id: r.get(0)?,
                speaker: r.get(1)?,
                text: r.get(2)?,
                original_text: r.get(3)?,
                original_speaker: r.get(4)?,
                start_ms: r.get(5)?,
                end_ms: r.get(6)?,
                revision: r.get(7)?,
                marked: r.get(8)?,
            })
        })?
        .collect::<rusqlite::Result<_>>()?)
}
pub fn workspace(db: &Connection, id: &str) -> Result<Workspace> {
    let conversation = get_conversation(db, id)?;
    let notes = db.query_row("SELECT notes FROM conversations WHERE id=?", [id], |r| {
        r.get(0)
    })?;
    let capture_state = db
        .query_row(
            "SELECT state FROM captures WHERE conversation_id=?",
            [id],
            |r| r.get(0),
        )
        .optional()?;
    let mut messages = db.prepare(
        "SELECT id,role,text,sources,model FROM messages WHERE conversation_id=? ORDER BY id",
    )?;
    let mut summaries = db.prepare("SELECT id,kind,text,sources,model,created_at FROM summaries WHERE conversation_id=? ORDER BY id DESC")?;
    let pending_followups = db.query_row("SELECT count(*) FROM followups f JOIN conversations c ON c.id=f.conversation_id WHERE f.done=0 AND (c.id=? OR (c.patient<>'' AND c.patient=?))",params![id,conversation.patient],|r| r.get(0))?;
    Ok(Workspace {
        pending_followups,
        conversation,
        notes,
        capture_state,
        segments: segments(db, id)?,
        messages: messages
            .query_map([id], |r| {
                Ok(Message {
                    id: r.get(0)?,
                    role: r.get(1)?,
                    text: r.get(2)?,
                    sources: serde_json::from_str(&r.get::<_, String>(3)?).map_err(json_column)?,
                    model: r.get(4)?,
                })
            })?
            .collect::<rusqlite::Result<_>>()?,
        summaries: summaries
            .query_map([id], |r| {
                Ok(Summary {
                    id: r.get(0)?,
                    kind: r.get(1)?,
                    text: r.get(2)?,
                    sources: serde_json::from_str(&r.get::<_, String>(3)?).map_err(json_column)?,
                    model: r.get(4)?,
                    created_at: r.get(5)?,
                })
            })?
            .collect::<rusqlite::Result<_>>()?,
    })
}
pub fn setting(db: &Connection, key: &str) -> Result<String> {
    Ok(db
        .query_row("SELECT value FROM settings WHERE key=?", [key], |r| {
            r.get(0)
        })
        .optional()?
        .unwrap_or_default())
}
pub fn set_setting(db: &Connection, key: &str, value: &str) -> Result<()> {
    db.execute(
        "INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        params![key, value],
    )?;
    Ok(())
}
pub fn seed(db: &Connection) -> Result<()> {
    let example = |speaker: &str, text: &str, sec: i64| SegmentInput {
        speaker: speaker.into(),
        text: text.into(),
        start_ms: Some(sec * 1000),
        end_ms: None,
    };
    let entries = [
        (
            "Sessão de estudos · Pesquisa",
            false,
            "Estudos",
            vec![
                example(
                    "Luisa",
                    "Vamos revisar o método de entrevista semiestruturada antes do piloto.",
                    0,
                ),
                example(
                    "Theo",
                    "O próximo encontro fica para quinta. Eu levo uma versão do roteiro.",
                    32,
                ),
            ],
        ),
        (
            "Entrevista com Mariana",
            false,
            "Entrevistas",
            vec![
                example(
                    "Mariana",
                    "Meu objetivo é reservar duas manhãs por semana para estudar.",
                    0,
                ),
                example(
                    "Rafa",
                    "Podemos revisar como funcionou daqui a quinze dias.",
                    47,
                ),
            ],
        ),
        (
            "Alinhamento do projeto Aurora",
            true,
            "Projetos",
            vec![
                example(
                    "Mariana Costa",
                    "Para a primeira versão do projeto Aurora, vamos priorizar a importação dos materiais e a busca. O restante pode entrar na próxima etapa.",
                    0,
                ),
                example(
                    "Rafael Mendes",
                    "Eu reviso o fluxo de importação e envio a proposta até sexta-feira. Precisamos da aprovação de design antes da implementação.",
                    36,
                ),
                example(
                    "Camila Rocha",
                    "A revisão de design ficou para terça-feira de manhã. Até lá, vou organizar os comentários que recebemos no piloto.",
                    79,
                ),
                example(
                    "Mariana Costa",
                    "Combinado. Na próxima reunião vamos revisar os resultados e decidir o que entra na segunda entrega.",
                    130,
                ),
            ],
        ),
    ];
    for (title, pinned, folder, segments) in entries {
        let cid = create(db, title, "import", &segments, true)?;
        db.execute(
            "UPDATE conversations SET pinned=?,folder=? WHERE id=?",
            params![pinned, folder, cid],
        )?;
    }
    Ok(())
}
