ALTER TABLE members ADD COLUMN manager INTEGER NOT NULL DEFAULT 0 CHECK(manager IN (0,1));
CREATE TABLE condo_tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  category TEXT NOT NULL,
  subject TEXT NOT NULL,
  location TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('aberto','andamento','resolvido')),
  elapsed_ms INTEGER NOT NULL DEFAULT 0,
  running_since TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX condo_tickets_author ON condo_tickets(author_id, updated_at);
CREATE TABLE condo_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER NOT NULL REFERENCES condo_tickets(id),
  by_management INTEGER NOT NULL CHECK(by_management IN (0,1)),
  author_id TEXT NOT NULL,
  status TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL,
  revision INTEGER NOT NULL,
  UNIQUE(ticket_id,revision)
);
CREATE TABLE condo_notices (
  kind TEXT NOT NULL DEFAULT 'notice' CHECK(kind IN ('notice','rule')),
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  pinned INTEGER NOT NULL CHECK(pinned IN (0,1)),
  expires TEXT,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE condo_companies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  service TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT,
  employees INTEGER NOT NULL CHECK(employees >= 0),
  monthly_cents INTEGER NOT NULL CHECK(monthly_cents >= 0),
  archived INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  CHECK(end_date IS NULL OR end_date >= start_date)
);
CREATE TABLE condo_documents (
  id TEXT PRIMARY KEY,
  company_id INTEGER REFERENCES condo_companies(id),
  title TEXT NOT NULL,
  pages INTEGER NOT NULL,
  size_bytes INTEGER NOT NULL,
  scanned INTEGER NOT NULL DEFAULT 0,
  missing INTEGER NOT NULL DEFAULT 0,
  shared INTEGER NOT NULL DEFAULT 0 CHECK(shared IN (0,1)),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX condo_documents_company ON condo_documents(company_id);

CREATE VIRTUAL TABLE condo_pages USING fts5(
  doc UNINDEXED, page_number UNINDEXED, content,
  tokenize='unicode61 remove_diacritics 2'
);
CREATE TABLE ai_usage (
  day TEXT NOT NULL,
  actor TEXT NOT NULL,
  total INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(day,actor)
);
CREATE TABLE condo_council (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  agency TEXT NOT NULL,
  contact TEXT NOT NULL,
  start_date TEXT,
  end_date TEXT,
  archived INTEGER NOT NULL DEFAULT 0,
  revision INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL
);
