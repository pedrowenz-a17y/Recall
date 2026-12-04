CREATE TABLE conversations (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  origin TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  pinned INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  demo INTEGER NOT NULL DEFAULT 0,
  folder TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '[]',
  notes TEXT NOT NULL DEFAULT ''
);
CREATE TABLE segments (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  speaker TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL,
  original_text TEXT NOT NULL,
  original_speaker TEXT NOT NULL,
  start_ms INTEGER,
  end_ms INTEGER,
  revision INTEGER NOT NULL DEFAULT 0,
  marked INTEGER NOT NULL DEFAULT 0,
  UNIQUE(conversation_id, position)
);
CREATE TABLE revisions (
  segment_id TEXT NOT NULL REFERENCES segments(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  speaker TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(segment_id, version)
);
CREATE TABLE messages (
  id INTEGER PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
  text TEXT NOT NULL,
  sources TEXT NOT NULL DEFAULT '[]',
  model TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX messages_conversation ON messages(conversation_id, id);
CREATE TABLE summaries (
  id INTEGER PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  text TEXT NOT NULL,
  sources TEXT NOT NULL,
  model TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX summaries_conversation ON summaries(conversation_id, id);
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE VIRTUAL TABLE segment_search USING fts5(conversation_id UNINDEXED, segment_id UNINDEXED, text, speaker, tokenize='unicode61 remove_diacritics 2');
CREATE TRIGGER segment_search_insert AFTER INSERT ON segments BEGIN
  INSERT INTO segment_search VALUES(new.conversation_id, new.id, new.text, new.speaker);
END;
CREATE TRIGGER segment_search_update AFTER UPDATE OF speaker, text ON segments BEGIN
  UPDATE segment_search SET text = new.text, speaker = new.speaker WHERE segment_id = new.id;
END;
CREATE TRIGGER segment_search_delete AFTER DELETE ON segments BEGIN
  DELETE FROM segment_search WHERE segment_id = old.id;
END;
PRAGMA user_version = 1;
