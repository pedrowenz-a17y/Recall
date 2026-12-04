CREATE TABLE custom_skills (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  version TEXT NOT NULL,
  instructions TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE skill_runs (
  id INTEGER PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  skill_id TEXT NOT NULL,
  version TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
PRAGMA user_version = 4;
