use crate::{Error, Result, store};
use rusqlite::{Connection, OptionalExtension, params};
use serde::{Deserialize, Serialize};

#[derive(Serialize)]
pub struct Skill {
    pub id: String,
    pub name: String,
    pub description: String,
    pub version: String,
    pub instructions: String,
    pub enabled: bool,
    pub native: bool,
    pub action: String,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SkillInput {
    pub id: Option<String>,
    pub name: String,
    pub description: String,
    pub version: String,
    pub instructions: String,
    pub enabled: bool,
}

const BUILTIN: [(&str, &str, &str, &str, &str); 6] = [
    (
        "conversation-assistant",
        "Assistente de conversa",
        "Responde perguntas com evidências desta conversa.",
        "assistant",
        include_str!("../../../skills/conversation-assistant/SKILL.md"),
    ),
    (
        "transcript-proofreader",
        "Revisão de transcrição",
        "Sugere ajustes de pontuação e sinaliza palavras duvidosas nos trechos consultados.",
        "assistant",
        include_str!("../../../skills/transcript-proofreader/SKILL.md"),
    ),
    (
        "smart-summary",
        "Resumo inteligente",
        "Organiza ideias, decisões e pontos em aberto.",
        "summary",
        include_str!("../../../skills/smart-summary/SKILL.md"),
    ),
    (
        "mind-map-generator",
        "Gerador de mapa mental",
        "Cria temas e conexões com fontes.",
        "map",
        include_str!("../../../skills/mind-map-generator/SKILL.md"),
    ),
    (
        "follow-up-assistant",
        "Assistente de acompanhamento",
        "Recupera pendências, responsáveis e assuntos a retomar.",
        "assistant",
        include_str!("../../../skills/follow-up-assistant/SKILL.md"),
    ),
    (
        "privacy-guardian",
        "Revisor de privacidade",
        "Identifica informações que podem exigir revisão antes de compartilhar.",
        "assistant",
        include_str!("../../../skills/privacy-guardian/SKILL.md"),
    ),
];
// Git may check out embedded Markdown with CRLF on Windows.
fn instructions(file: &str) -> String {
    let normalized = file.replace("\r\n", "\n");
    normalized
        .split_once("\n---\n")
        .map(|(_, body)| body.trim().to_owned())
        .unwrap_or_default()
}

fn native() -> impl Iterator<Item = Skill> {
    BUILTIN
        .into_iter()
        .map(|(id, name, description, action, file)| Skill {
            id: id.into(),
            name: name.into(),
            description: description.into(),
            action: action.into(),
            version: "1.0.0".into(),
            instructions: instructions(file),
            enabled: true,
            native: true,
        })
}
fn custom(r: &rusqlite::Row<'_>) -> rusqlite::Result<Skill> {
    Ok(Skill {
        id: r.get(0)?,
        name: r.get(1)?,
        description: r.get(2)?,
        version: r.get(3)?,
        instructions: r.get(4)?,
        enabled: r.get(5)?,
        native: false,
        action: "assistant".into(),
    })
}
pub fn list(db: &Connection) -> Result<Vec<Skill>> {
    let mut all: Vec<_> = native().collect();
    let mut query = db.prepare(
        "SELECT id,name,description,version,instructions,enabled FROM custom_skills ORDER BY name",
    )?;
    all.extend(
        query
            .query_map([], custom)?
            .collect::<rusqlite::Result<Vec<_>>>()?,
    );
    Ok(all)
}
pub fn selected(db: &Connection, id: &str, action: &str) -> Result<Skill> {
    let skill=native().find(|skill|skill.id==id).or(db.query_row(
        "SELECT id,name,description,version,instructions,enabled FROM custom_skills WHERE id=?",
        [id],custom).optional()?).filter(|skill|skill.enabled && skill.action==action)
        .ok_or_else(||Error::user("Skill desativada, desconhecida ou incompatível com esta ação."))?;
    Ok(skill)
}
pub fn save(db: &Connection, input: SkillInput) -> Result<String> {
    store::validate(&input.name, 1, 100, "Nome da Skill")?;
    store::validate(&input.description, 1, 540, "Descrição da Skill")?;
    store::validate(&input.instructions, 1, 8000, "Instruções da Skill")?;
    let version: Vec<_> = input.version.split('.').collect();
    if version.len() != 3
        || version
            .iter()
            .any(|n| n.parse::<u32>().is_err() || !n.bytes().all(|b| b.is_ascii_digit()))
    {
        return Err(Error::user("Use uma versão no formato 1.0.0."));
    }
    let SkillInput {
        id,
        name,
        description,
        version,
        instructions,
        enabled,
    } = input;
    if let Some(id) = id {
        if db.execute("UPDATE custom_skills SET name=?,description=?,version=?,instructions=?,enabled=? WHERE id=?",
            params![name,description,version,instructions,enabled,id])?!=1 {
            return Err(Error::user("Apenas Skills personalizadas podem ser editadas."));
        }
        Ok(id)
    } else {
        let id = store::id();
        db.execute(
            "INSERT INTO custom_skills VALUES(?,?,?,?,?,?)",
            params![id, name, description, version, instructions, enabled],
        )?;
        Ok(id)
    }
}
pub fn record(db: &Connection, conversation: &str, skill: &Skill) -> Result<()> {
    db.execute(
        "INSERT INTO skill_runs(conversation_id,skill_id,version) VALUES(?,?,?)",
        params![conversation, skill.id, skill.version],
    )?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn embedded_instructions_support_windows_and_unix_line_endings() {
        let skill = "---\nname: demo\n---\nPrimeira linha.\nSegunda linha.\n";
        for text in [skill.to_string(), skill.replace('\n', "\r\n")] {
            assert_eq!(instructions(&text), "Primeira linha.\nSegunda linha.");
        }
    }

    #[test]
    fn native_skills_are_embedded_with_their_supported_actions() {
        let connection = store::initialize(Connection::open_in_memory().unwrap(), "test").unwrap();
        let all = list(&connection).unwrap();
        assert_eq!(all.len(), 6);
        for (id, action) in [
            ("conversation-assistant", "assistant"),
            ("transcript-proofreader", "assistant"),
            ("smart-summary", "summary"),
            ("mind-map-generator", "map"),
            ("follow-up-assistant", "assistant"),
            ("privacy-guardian", "assistant"),
        ] {
            let skill = selected(&connection, id, action).unwrap();
            assert!(skill.native && skill.enabled);
            assert!(!skill.instructions.is_empty());
        }
    }
}
