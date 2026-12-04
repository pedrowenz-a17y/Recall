use crate::{Error, Result, store};
use rusqlite::{Connection, OptionalExtension, params};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;

#[derive(Serialize, Deserialize, Default)]
#[serde(deny_unknown_fields)]
pub struct Graph {
    pub nodes: Vec<Node>,
    pub edges: Vec<Edge>,
}
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Node {
    pub id: String,
    pub label: String,
    pub x: f64,
    pub y: f64,
    pub segment_id: Option<String>,
}
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Edge {
    pub source: String,
    pub target: String,
}
#[derive(Serialize)]
pub struct Map {
    pub revision: i64,
    pub graph: Graph,
}

pub fn load(db: &Connection, id: &str) -> Result<Map> {
    store::get_conversation(db, id)?;
    let found: Option<(i64, String)> = db
        .query_row(
            "SELECT revision,graph FROM maps WHERE conversation_id=?",
            [id],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()?;
    if let Some((revision, graph)) = found {
        Ok(Map {
            revision,
            graph: serde_json::from_str(&graph)?,
        })
    } else {
        Ok(Map {
            revision: 0,
            graph: Graph::default(),
        })
    }
}

pub fn save(db: &Connection, id: &str, revision: i64, graph: Graph) -> Result<Map> {
    if graph.nodes.len() > 80 || graph.edges.len() > 200 {
        return Err(Error::user("Use até 80 nós e 200 conexões."));
    }
    let segments: HashSet<_> = store::segments(db, id)?.into_iter().map(|s| s.id).collect();
    let mut nodes = HashSet::new();
    for node in &graph.nodes {
        store::validate(&node.label, 1, 220, "Título do nó")?;
        if uuid::Uuid::parse_str(&node.id).is_err()
            || !nodes.insert(&node.id)
            || !(-100_000.0..=100_000.0).contains(&node.x)
            || !(-100_000.0..=100_000.0).contains(&node.y)
            || node
                .segment_id
                .as_ref()
                .is_some_and(|segment| !segments.contains(segment))
        {
            return Err(Error::user(
                "Nó duplicado, posição inválida ou referência fora da conversa.",
            ));
        }
    }
    let mut edges = HashSet::new();
    for edge in &graph.edges {
        if edge.source == edge.target
            || !nodes.contains(&edge.source)
            || !nodes.contains(&edge.target)
            || !edges.insert((&edge.source, &edge.target))
        {
            return Err(Error::user(
                "As conexões precisam vincular dois nós diferentes do mapa.",
            ));
        }
    }
    let current = load(db, id)?;
    if current.revision != revision {
        return Err(Error::user(
            "O mapa foi alterado. Reabra a conversa antes de salvar.",
        ));
    }
    let revision = revision
        .checked_add(1)
        .ok_or_else(|| Error::user("Versão do mapa inválida."))?;
    db.execute("INSERT INTO maps VALUES(?,?,?) ON CONFLICT(conversation_id) DO UPDATE SET revision=excluded.revision,graph=excluded.graph",
        params![id,revision,serde_json::to_string(&graph)?])?;
    store::touch(db, id)?;
    Ok(Map { revision, graph })
}

#[cfg(test)]
mod tests {
    use crate::App;
    use serde_json::json;

    #[tokio::test(flavor = "multi_thread")]
    async fn validates_map_sources_and_optimistic_revisions() {
        let dir = tempfile::tempdir().unwrap();
        let app = App::new(dir.path().join("vault.sqlite")).unwrap();
        app.call(json!({"op":"demo"})).await.unwrap();
        let list = app.call(json!({"op":"list"})).await.unwrap();
        let id = &list[0]["id"];
        let other = app
            .call(json!({"op":"get","id":list[1]["id"]}))
            .await
            .unwrap();
        let source = app.call(json!({"op":"get","id":id})).await.unwrap();
        let mut graph = json!({"nodes":[{"id":crate::store::id(),"label":"decisões","x":0.0,"y":0.0,"segment_id":other["segments"][0]["id"]}],"edges":[]});
        assert!(
            app.call(json!({"op":"save_map","id":id,"revision":0,"graph":graph}))
                .await
                .is_err()
        );
        graph["nodes"][0]["segment_id"] = source["segments"][0]["id"].clone();
        app.call(json!({"op":"save_map","id":id,"revision":0,"graph":graph}))
            .await
            .unwrap();
        assert!(
            app.call(json!({"op":"save_map","id":id,"revision":0,"graph":graph}))
                .await
                .is_err()
        );
        assert_eq!(
            app.call(json!({"op":"get_map","id":id})).await.unwrap()["graph"],
            graph
        );
    }
}
