// Only text and review metadata enter the encrypted database, never PCM.
use crate::{Error, Result, care, model::SegmentInput, store};
use rusqlite::{Connection, OptionalExtension, Transaction, params};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct Snapshot {
    draft_id: String,
    scope: String,
    revision: i64,
    title: String,
    patient: String,
    moments: Vec<i64>,
    segments: Vec<SegmentInput>,
}

// A new pairing can resume a pending write only in the same vault.
pub fn scope(db: &Connection) -> Result<String> {
    let key = "audio_draft_scope";
    let mut scope = store::setting(db, key)?;
    if scope.is_empty() {
        scope = store::id();
        store::set_setting(db, key, &scope)?;
    }
    Ok(scope)
}

pub fn check_scope(db: &Connection, expected: &str) -> Result<()> {
    if scope(db)? != expected {
        return Err(Error::user(
            "Abra a mesma conta usada no início da transcrição.",
        ));
    }
    Ok(())
}

fn stale() -> Error {
    Error::user("O rascunho mudou ou já foi encerrado. Confira o Início do Recall.")
}

pub fn checkpoint(db: &mut Connection, draft: &Snapshot) -> Result<Value> {
    let id = uuid::Uuid::parse_str(&draft.draft_id)
        .map_err(|_| Error::user("Rascunho inválido."))?
        .to_string();
    if draft.revision < 1 || draft.segments.is_empty() || draft.segments.len() > 4000 {
        return Err(Error::user("Revise a quantidade de trechos do rascunho."));
    }
    store::validate(&draft.title, 1, 200, "Título")?;
    store::validate(&draft.patient, 0, 160, "Código do paciente")?;
    care::validate_moments(&draft.moments)?;
    for segment in &draft.segments {
        store::validate_segment(segment)?;
    }
    let tx = db.transaction()?;
    check_scope(&tx, &draft.scope)?;
    let body = serde_json::to_string(draft)?;
    // Repeating the same request after a lost response is safe. Never replace
    // a newer snapshot or reopen a finalized/discarded consultation.
    let written = tx.execute(
        "INSERT INTO audio_drafts(id,revision,title,segment_count,body)
         SELECT ?1,?2,?3,?4,?5 WHERE NOT EXISTS(SELECT 1 FROM closed_audio_drafts WHERE id=?1)
         AND NOT EXISTS(SELECT 1 FROM conversations WHERE id=?1)
         ON CONFLICT(id) DO UPDATE SET revision=excluded.revision, updated_at=unixepoch(),
           title=excluded.title, segment_count=excluded.segment_count, body=excluded.body
         WHERE excluded.revision > audio_drafts.revision",
        params![
            id,
            draft.revision,
            draft.title.trim(),
            draft.segments.len() as i64,
            body
        ],
    )?;
    if written == 0
        && !tx.query_row(
            "SELECT EXISTS(SELECT 1 FROM audio_drafts WHERE id=? AND revision=? AND body=?)",
            params![id, draft.revision, body],
            |r| r.get::<_, bool>(0),
        )?
    {
        return Err(stale());
    }
    tx.commit()?;
    Ok(json!({"committed":true, "revision":draft.revision}))
}

pub fn list(db: &Connection) -> Result<Value> {
    let mut stmt = db.prepare(
        "SELECT id, title, updated_at, segment_count, revision FROM audio_drafts ORDER BY updated_at DESC,id"
    )?;
    let rows = stmt
        .query_map([], |r| {
            Ok(json!({
                "id": r.get::<_,String>(0)?, "title": r.get::<_,String>(1)?,
                "updated_at": r.get::<_,i64>(2)?, "segment_count": r.get::<_,i64>(3)?,
                "revision": r.get::<_,i64>(4)?
            }))
        })?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(Value::Array(rows))
}

pub fn close(tx: &Transaction<'_>, id: &str) -> Result<()> {
    tx.execute("DELETE FROM audio_drafts WHERE id=?", [id])?;
    tx.execute(
        "INSERT OR IGNORE INTO closed_audio_drafts(id) VALUES(?)",
        [id],
    )?;
    Ok(())
}

pub fn discard(db: &mut Connection, id: &str, revision: i64) -> Result<()> {
    let tx = db.transaction()?;
    if tx.execute(
        "DELETE FROM audio_drafts WHERE id=? AND revision=?",
        params![id, revision],
    )? == 0
    {
        return Err(stale());
    }
    tx.execute("INSERT INTO closed_audio_drafts(id) VALUES(?)", [id])?;
    tx.commit()?;
    Ok(())
}

pub fn recover(db: &mut Connection, id: &str, revision: i64) -> Result<String> {
    let tx = db.transaction()?;
    let body: String = tx
        .query_row(
            "SELECT body FROM audio_drafts WHERE id=? AND revision=?",
            params![id, revision],
            |r| r.get(0),
        )
        .optional()?
        .ok_or_else(stale)?;
    let draft: Snapshot = serde_json::from_str(&body)?;
    store::create_with_id(
        &tx,
        id.into(),
        &draft.title,
        "import",
        &draft.segments,
        false,
    )?;
    care::set_patient(&tx, id, &draft.patient)?;
    care::save_moments(&tx, id, &draft.moments)?;
    close(&tx, id)?;
    tx.commit()?;
    Ok(id.into())
}
