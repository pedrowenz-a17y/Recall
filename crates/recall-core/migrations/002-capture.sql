CREATE TABLE captures (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL UNIQUE REFERENCES conversations(id) ON DELETE CASCADE,
  meeting_code TEXT NOT NULL,
  authorization_version TEXT NOT NULL,
  authorized_at INTEGER NOT NULL DEFAULT (unixepoch()),
  state TEXT NOT NULL CHECK(state IN ('active','paused','finished','gap')),
  last_sequence INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE capture_events (
  session_id TEXT NOT NULL REFERENCES captures(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  sequence INTEGER NOT NULL,
  PRIMARY KEY(session_id,event_id),
  UNIQUE(session_id,sequence)
);
CREATE TABLE capture_segments (
  session_id TEXT NOT NULL REFERENCES captures(id) ON DELETE CASCADE,
  caption_id TEXT NOT NULL,
  segment_id TEXT NOT NULL REFERENCES segments(id) ON DELETE CASCADE,
  PRIMARY KEY(session_id,caption_id)
);
PRAGMA user_version = 2;
