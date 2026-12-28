CREATE TABLE audio_drafts (
  id TEXT PRIMARY KEY,
  revision INTEGER NOT NULL CHECK (revision > 0),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  title TEXT NOT NULL,
  segment_count INTEGER NOT NULL,
  body TEXT NOT NULL
);
-- Only an opaque id survives discard. A delayed POST cannot recreate a draft.
CREATE TABLE closed_audio_drafts (id TEXT PRIMARY KEY);
PRAGMA user_version = 8;
