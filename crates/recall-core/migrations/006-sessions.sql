ALTER TABLE conversations ADD COLUMN patient TEXT NOT NULL DEFAULT '';
CREATE INDEX conversations_patient ON conversations(patient,created_at);
CREATE TABLE session_moments (
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    elapsed_ms INTEGER NOT NULL,
    PRIMARY KEY(conversation_id, elapsed_ms)
);
CREATE TABLE followups (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX followups_source ON followups(conversation_id);
CREATE TABLE glossary (heard TEXT PRIMARY KEY, preferred TEXT NOT NULL);
PRAGMA user_version = 6;
