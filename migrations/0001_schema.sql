CREATE TABLE IF NOT EXISTS professionals (id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, specialty TEXT NOT NULL, phone TEXT NOT NULL, created_by TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS professionals_phone ON professionals(phone);
CREATE TABLE IF NOT EXISTS reviews (id TEXT PRIMARY KEY, professional_id TEXT NOT NULL REFERENCES professionals(id), user_id TEXT NOT NULL, author TEXT NOT NULL, rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), service TEXT NOT NULL, service_date TEXT NOT NULL, comment TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(professional_id,user_id));
CREATE INDEX IF NOT EXISTS reviews_professional ON reviews(professional_id);
CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','resident')), access_hash TEXT UNIQUE, active INTEGER NOT NULL DEFAULT 1, invite_expires_at TEXT, first_login_at TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, member_id TEXT NOT NULL REFERENCES members(id), expires_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_member ON sessions(member_id);
CREATE TABLE IF NOT EXISTS login_attempts (bucket_key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL);
