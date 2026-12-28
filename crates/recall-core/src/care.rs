use crate::{Error, Result, store};
use rusqlite::{Connection, params};
use serde_json::{Value, json};

pub fn set_patient(db: &Connection, id: &str, patient: &str) -> Result<()> {
    store::validate(patient, 0, 160, "Código do paciente")?;
    if db.execute(
        "UPDATE conversations SET patient=?,updated_at=unixepoch() WHERE id=?",
        params![patient.trim(), id],
    )? == 0
    {
        return Err(Error::user("Conversa não encontrada."));
    }
    Ok(())
}

pub fn patients(db: &Connection) -> Result<Vec<String>> {
    Ok(db.prepare("SELECT patient FROM conversations WHERE patient<>'' UNION SELECT code AS patient FROM clients ORDER BY patient COLLATE NOCASE")?
        .query_map([], |r| r.get(0))?.collect::<rusqlite::Result<_>>()?)
}

pub fn moments(db: &Connection, id: &str) -> Result<Vec<i64>> {
    Ok(db
        .prepare(
            "SELECT elapsed_ms FROM session_moments WHERE conversation_id=? ORDER BY elapsed_ms",
        )?
        .query_map([id], |r| r.get(0))?
        .collect::<rusqlite::Result<_>>()?)
}

pub fn validate_moments(times: &[i64]) -> Result<()> {
    if times.len() > 1000
        || times.iter().any(|t| !(0..=604_800_000).contains(t))
        || times.windows(2).any(|w| w[0] >= w[1])
    {
        return Err(Error::user("Lista de momentos inválida."));
    }
    Ok(())
}

pub fn save_moments(db: &Connection, id: &str, times: &[i64]) -> Result<()> {
    validate_moments(times)?;
    let mut insert =
        db.prepare("INSERT INTO session_moments(conversation_id, elapsed_ms) VALUES(?,?)")?;
    let mut mark = db.prepare(
        "UPDATE segments SET marked=1 WHERE conversation_id=?1 AND start_ms<=?2 AND end_ms>?2",
    )?;
    for t in times {
        insert.execute(params![id, t])?;
        mark.execute(params![id, t])?;
    }
    Ok(())
}

pub fn history(db: &Connection, patient: &str) -> Result<Vec<Value>> {
    Ok(db.prepare("SELECT id,title,created_at FROM conversations WHERE patient=? AND patient<>'' ORDER BY created_at DESC,rowid DESC")?
        .query_map([patient], |r| Ok(json!({"id":r.get::<_,String>(0)?,"title":r.get::<_,String>(1)?,"created_at":r.get::<_,i64>(2)?})))?
        .collect::<rusqlite::Result<Vec<_>>>()?)
}

pub fn session(db: &Connection, id: &str) -> Result<Value> {
    let patient = store::get_conversation(db, id)?.patient;
    let history = history(db, &patient)?;
    let tasks = db.prepare("SELECT f.id,f.text,f.done,c.id,c.title FROM followups f JOIN conversations c ON c.id=f.conversation_id WHERE c.id=?1 OR (c.patient=?2 AND c.patient<>'') ORDER BY f.done,c.created_at DESC,f.rowid")?
        .query_map(params![id,patient], |r| Ok(json!({"id":r.get::<_,String>(0)?,"text":r.get::<_,String>(1)?,"done":r.get::<_,bool>(2)?,"source_id":r.get::<_,String>(3)?,"source_title":r.get::<_,String>(4)?})))?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    let terms = db
        .prepare("SELECT heard,preferred FROM glossary ORDER BY heard COLLATE NOCASE")?
        .query_map([], |r| {
            Ok(json!({"heard":r.get::<_,String>(0)?,"preferred":r.get::<_,String>(1)?}))
        })?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(json!({"history":history,"tasks":tasks,"terms":terms,"moments":moments(db,id)?}))
}

pub fn add_task(db: &Connection, id: &str, text: &str) -> Result<()> {
    store::validate(text, 1, 4000, "Pendência")?;
    store::get_conversation(db, id)?;
    db.execute(
        "INSERT INTO followups(id,conversation_id,text) VALUES(?,?,?)",
        params![store::id(), id, text.trim()],
    )?;
    Ok(())
}

pub fn update_task(
    db: &Connection,
    id: &str,
    task_id: &str,
    done: Option<bool>,
    text: Option<&str>,
) -> Result<()> {
    let patient = store::get_conversation(db, id)?.patient;
    if let Some(t) = text {
        store::validate(t, 1, 4000, "Pendência")?;
    }
    if db.execute("UPDATE followups SET done=coalesce(?,done),text=coalesce(?,text) WHERE id=? AND (conversation_id=? OR conversation_id IN (SELECT id FROM conversations WHERE patient=? AND patient<>''))", params![done,text.map(str::trim),task_id,id,patient])? == 0 {
        return Err(Error::user("Pendência não encontrada nesta sessão ou neste histórico."));
    }
    Ok(())
}

pub fn save_term(db: &Connection, heard: &str, preferred: &str) -> Result<()> {
    store::validate(heard, 1, 240, "Termo transcrito")?;
    store::validate(preferred, 1, 240, "Grafia preferida")?;
    if heard.trim() == preferred.trim() {
        return Err(Error::user("Informe a diferença de grafia."));
    }
    db.execute("INSERT INTO glossary(heard,preferred) VALUES(?,?) ON CONFLICT(heard) DO UPDATE SET preferred=excluded.preferred",params![heard.trim(),preferred.trim()])?;
    Ok(())
}

#[derive(serde::Serialize, serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Client {
    pub code: String,
    pub name: String,
    pub phone: String,
    pub email: String,
    pub revision: i64,
}

pub fn clients(db: &Connection) -> Result<Vec<Client>> {
    Ok(db
        .prepare(
            "SELECT code,name,phone,email,revision FROM clients ORDER BY name COLLATE NOCASE,code",
        )?
        .query_map([], |r| {
            Ok(Client {
                code: r.get(0)?,
                name: r.get(1)?,
                phone: r.get(2)?,
                email: r.get(3)?,
                revision: r.get(4)?,
            })
        })?
        .collect::<rusqlite::Result<_>>()?)
}

pub fn save_client(db: &Connection, client: &Client) -> Result<()> {
    let code = client.code.trim();
    let name = client.name.trim();
    let phone = client.phone.trim();
    let email = client.email.trim();
    store::validate(code, 1, 160, "Código do paciente")?;
    store::validate(name, 1, 320, "Nome ou apelido")?;
    store::validate(phone, 0, 64, "Telefone")?;
    store::validate(email, 0, 254, "E-mail")?;
    if client.revision == 0 {
        if db.execute("INSERT INTO clients(code,name,phone,email) VALUES(?,?,?,?) ON CONFLICT(code) DO NOTHING",params![code,name,phone,email])? == 0 {
            return Err(Error::user("Este código já possui uma ficha. Abra o cadastro existente."));
        }
    } else if db.execute(
        "UPDATE clients SET name=?,phone=?,email=?,revision=revision+1 WHERE code=? AND revision=?",
        params![name, phone, email, code, client.revision],
    )? == 0
    {
        return Err(Error::user(
            "A ficha mudou. Reabra o cadastro para editar a versão atual.",
        ));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn client_registration_preserves_history_and_rejects_conflicts() {
        let db = store::initialize(Connection::open_in_memory().unwrap(), "ficticio").unwrap();
        let previous = store::create(&db, "Sessão fictícia", "empty", &[], true).unwrap();
        set_patient(&db, &previous, "P-014").unwrap();
        let mut form = Client {
            code: "P-014".into(),
            name: "Pessoa fictícia".into(),
            email: String::new(),
            phone: String::new(),
            revision: 0,
        };
        save_client(&db, &form).unwrap();
        assert!(save_client(&db, &form).is_err());
        form.revision = 1;
        form.name = "Nome atualizado".into();
        save_client(&db, &form).unwrap();
        assert!(save_client(&db, &form).is_err());
        assert_eq!(clients(&db).unwrap()[0].name, form.name);
        assert_eq!(history(&db, "P-014").unwrap()[0]["id"], previous);
        form.code = "P-015".into();
        form.revision = 0;
        save_client(&db, &form).unwrap();
        assert_eq!(patients(&db).unwrap(), vec!["P-014", "P-015"]);
        assert!(history(&db, "P-015").unwrap().is_empty());
    }

    #[test]
    fn tasks_follow_only_the_same_patient() {
        let db = store::initialize(Connection::open_in_memory().unwrap(), "ficticia").unwrap();
        let make = |code| {
            let id = store::create(&db, "Sessão fictícia", "empty", &[], true).unwrap();
            set_patient(&db, &id, code).unwrap();
            id
        };
        let a = make("P-014");
        let b = make("P-014");
        let other = make("P-015");
        let unassigned = make("");
        add_task(&db, &a, "Revisar o roteiro fictício").unwrap();
        let details = session(&db, &b).unwrap();
        assert_eq!(details["history"].as_array().unwrap().len(), 2);
        let task = details["tasks"][0]["id"].as_str().unwrap();
        for id in [&other, &unassigned] {
            assert_eq!(session(&db, id).unwrap()["tasks"], json!([]));
            assert!(update_task(&db, id, task, Some(true), None).is_err());
        }
        update_task(&db, &b, task, Some(true), None).unwrap();
        assert_eq!(session(&db, &a).unwrap()["tasks"][0]["done"], true);
        set_patient(&db, &a, "").unwrap();
        assert_eq!(session(&db, &b).unwrap()["tasks"], json!([]));
        assert!(update_task(&db, &unassigned, task, Some(false), None).is_err());
        assert_eq!(session(&db, &a).unwrap()["tasks"][0]["done"], true);
    }
}
