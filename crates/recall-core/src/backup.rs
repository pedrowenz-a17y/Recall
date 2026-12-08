use crate::{Error, Result, store};
use base64::{Engine, engine::general_purpose::STANDARD};
use rusqlite::{Connection, OpenFlags};
use std::{fs, io::Write, path::Path};

const MAX_BYTES: usize = 12_000_000;
pub fn export_with_key(
    db: &mut Connection,
    path: &Path,
    password: &str,
    device_key: Option<&str>,
) -> Result<String> {
    store::validate(
        password,
        if device_key.is_some() { 12 } else { 1 },
        512,
        "Senha do backup",
    )?;
    let tx = db.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;
    let journal: String = tx.pragma_query_value(None, "journal_mode", |row| row.get(0))?;
    if journal != "delete" {
        return Err(Error::user(
            "O cofre está usando um modo de diário incompatível com backup.",
        ));
    }
    if fs::metadata(path)?.len() > MAX_BYTES as u64 {
        return Err(Error::user(
            "Este cofre excede o limite de 12 MB do backup interativo.",
        ));
    }
    let directory = tempfile::tempdir()?;
    let copy = directory.path().join("backup.sqlite");
    fs::copy(path, &copy)?;
    tx.commit()?;
    if let Some(device_key) = device_key {
        let copy_db = store::connect(&copy, device_key, false)?;
        copy_db.pragma_update(None, "rekey", password)?;
        drop(copy_db);
    }
    verify(&copy, password)?;
    let bytes = fs::read(copy)?;
    Ok(STANDARD.encode(bytes))
}
pub fn restore(path: &Path, password: &str, encoded: &str) -> Result<()> {
    store::validate(password, 1, 512, "Senha do backup")?;
    if encoded.len() > MAX_BYTES.div_ceil(3) * 4 || path.exists() {
        return Err(Error::user(
            "Backup excede 12 MB ou já existe um cofre neste caminho.",
        ));
    }
    let bytes = STANDARD
        .decode(encoded)
        .map_err(|_| Error::user("Arquivo de backup inválido."))?;
    if bytes.len() > MAX_BYTES || bytes.len() < 4096 || bytes.starts_with(b"SQLite format 3") {
        return Err(Error::user(
            "Selecione um backup SQLCipher criado pelo Recall.",
        ));
    }
    let dir = path
        .parent()
        .ok_or_else(|| Error::user("Caminho de armazenamento inválido."))?;
    fs::create_dir_all(dir)?;
    let mut temp = tempfile::NamedTempFile::new_in(dir)?;
    temp.write_all(&bytes)?;
    temp.as_file().sync_all()?;
    verify(temp.path(), password)?;
    temp.persist_noclobber(path)
        .map_err(|_| Error::user("Não foi possível restaurar sem substituir o cofre existente."))?;
    Ok(())
}
fn verify(path: &Path, password: &str) -> Result<()> {
    let db = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
    db.pragma_update(None, "key", password)?;
    db.execute_batch("PRAGMA temp_store=MEMORY; PRAGMA trusted_schema=OFF;")?;
    let integrity = db
        .pragma_query_value(None, "integrity_check", |row| row.get::<_, String>(0))
        .map_err(|_| Error::user("Senha do backup incorreta ou arquivo corrompido."))?;
    let version = db.pragma_query_value(None, "user_version", |row| row.get::<_, i64>(0))?;
    let migrations = usize::try_from(version)
        .ok()
        .filter(|v| (1..=store::MIGRATIONS.len()).contains(v))
        .ok_or_else(|| Error::user("Versão de backup incompatível."))?;
    let reference = Connection::open_in_memory()?;
    for sql in &store::MIGRATIONS[..migrations] {
        reference.execute_batch(sql)?;
    }
    if integrity != "ok" || schema(&db)? != schema(&reference)? {
        return Err(Error::user(
            "Backup não corresponde à versão atual do Recall.",
        ));
    }
    let mut foreign_keys = db.prepare("PRAGMA foreign_key_check")?;
    if foreign_keys.exists([])? {
        return Err(Error::user("O backup contém relacionamentos inválidos."));
    }
    Ok(())
}

type SchemaEntry = (String, String, String, Option<String>);
fn schema(db: &Connection) -> Result<Vec<SchemaEntry>> {
    let mut stmt =
        db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_schema ORDER BY type,name")?;
    Ok(stmt
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)))?
        .collect::<rusqlite::Result<_>>()?)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::App;
    use serde_json::json;

    #[test]
    fn restores_an_older_vault_and_migrates_it_on_open() {
        let temp = tempfile::tempdir().unwrap();
        let old = temp.path().join("old.sqlite");
        let new = temp.path().join("restored.sqlite");
        let db = Connection::open(&old).unwrap();
        let password = "senha-ficticia-original";
        db.pragma_update(None, "key", password).unwrap();
        for sql in &store::MIGRATIONS[..5] {
            db.execute_batch(sql).unwrap();
        }
        let id = store::create(&db, "Sessão anterior", "empty", &[], false).unwrap();
        drop(db);
        restore(&new, password, &STANDARD.encode(fs::read(old).unwrap())).unwrap();
        let upgraded = store::connect(&new, password, false).unwrap();
        assert_eq!(store::get_conversation(&upgraded, &id).unwrap().patient, "");
        assert_eq!(
            crate::care::session(&upgraded, &id).unwrap()["tasks"],
            json!([])
        );
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn encrypted_backup_restores_to_a_new_path_only() {
        let temp = tempfile::tempdir().unwrap();
        let password = "senha-ficticia-original";
        let backup_password = password;
        let app = App::new(temp.path().join("vault.db")).unwrap();
        app.call(json!({"op":"open","password":password,"create":true}))
            .await
            .unwrap();
        let id=app.call(json!({"op":"create","title":"Fictício","origin":"manual","segments":[{"text":"conversa-ficticia-50fd"}]})).await.unwrap();
        let data = app
            .call(json!({"op":"backup","password":backup_password}))
            .await
            .unwrap();
        let decoded = STANDARD.decode(data.as_str().unwrap()).unwrap();
        assert!(
            !decoded
                .windows(b"conversa-ficticia-50fd".len())
                .any(|w| w == b"conversa-ficticia-50fd")
        );
        let path = temp.path().join("restored.db");
        let other = App::new(path.clone()).unwrap();
        assert!(
            other
                .call(json!({"op":"restore","password":"senha-errada","backup":data}))
                .await
                .is_err()
        );
        assert!(!path.exists());
        other
            .call(json!({"op":"restore","password":backup_password,"backup":data}))
            .await
            .unwrap();
        assert!(
            other
                .call(json!({"op":"restore","password":backup_password,"backup":data}))
                .await
                .is_err()
        );
        other
            .call(json!({"op":"open","password":backup_password,"create":false}))
            .await
            .unwrap();
        let workspace = other.call(json!({"op":"get","id":id})).await.unwrap();
        assert_eq!(workspace["segments"][0]["text"], "conversa-ficticia-50fd");
    }
}
