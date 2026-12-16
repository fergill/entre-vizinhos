CREATE TABLE IF NOT EXISTS imported_directory (
 id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS login_receipts (
 nonce TEXT PRIMARY KEY, expires_at INTEGER NOT NULL
);
