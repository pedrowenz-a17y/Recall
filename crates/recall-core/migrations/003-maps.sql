CREATE TABLE maps (
  conversation_id TEXT PRIMARY KEY REFERENCES conversations(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL DEFAULT 1,
  graph TEXT NOT NULL
);
PRAGMA user_version = 3;
