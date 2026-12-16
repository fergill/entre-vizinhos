CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','resident')), access_hash TEXT UNIQUE, active INTEGER NOT NULL DEFAULT 1, invite_expires_at TEXT, first_login_at TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, member_id TEXT NOT NULL REFERENCES members(id), expires_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_member ON sessions(member_id);
CREATE TABLE IF NOT EXISTS login_attempts (bucket_key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL);
ALTER TABLE members ADD COLUMN manager INTEGER NOT NULL DEFAULT 0 CHECK(manager IN (0,1));
CREATE TABLE IF NOT EXISTS login_receipts (
 nonce TEXT PRIMARY KEY, expires_at INTEGER NOT NULL
);
CREATE TABLE invoices (
  id TEXT PRIMARY KEY,
  recipient TEXT NOT NULL REFERENCES members(id),
  period TEXT NOT NULL,
  pdf BLOB NOT NULL,
  issued_at TEXT NOT NULL,
  issued_by TEXT NOT NULL REFERENCES members(id),
  UNIQUE(recipient,period)
);
