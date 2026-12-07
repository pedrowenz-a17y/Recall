CREATE TABLE clients (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  revision INTEGER NOT NULL DEFAULT 1
);
PRAGMA user_version = 7;
