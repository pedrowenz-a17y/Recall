CREATE TABLE comparisons (
  id TEXT PRIMARY KEY,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  sources TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TABLE comparison_conversations (
  comparison_id TEXT NOT NULL REFERENCES comparisons(id) ON DELETE CASCADE,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  PRIMARY KEY(comparison_id, conversation_id)
);
CREATE TRIGGER delete_comparisons_before_conversation BEFORE DELETE ON conversations BEGIN
  DELETE FROM comparisons WHERE id IN (
    SELECT comparison_id FROM comparison_conversations WHERE conversation_id=old.id
  );
END;
PRAGMA user_version = 5;
