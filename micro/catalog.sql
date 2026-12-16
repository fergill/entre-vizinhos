CREATE TABLE IF NOT EXISTS professionals (id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, specialty TEXT NOT NULL, phone TEXT NOT NULL, created_by TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS professionals_phone ON professionals(phone);
CREATE TABLE IF NOT EXISTS reviews (id TEXT PRIMARY KEY, professional_id TEXT NOT NULL REFERENCES professionals(id), user_id TEXT NOT NULL, author TEXT NOT NULL, rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), service TEXT NOT NULL, service_date TEXT NOT NULL, comment TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(professional_id,user_id));
CREATE INDEX IF NOT EXISTS reviews_professional ON reviews(professional_id);
CREATE TABLE IF NOT EXISTS imported_directory (
 id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL, created_at TEXT NOT NULL
);
