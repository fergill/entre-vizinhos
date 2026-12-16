CREATE TABLE invoices (
  id TEXT PRIMARY KEY,
  recipient TEXT NOT NULL REFERENCES members(id),
  period TEXT NOT NULL,
  pdf BLOB NOT NULL,
  issued_at TEXT NOT NULL,
  issued_by TEXT NOT NULL REFERENCES members(id),
  UNIQUE(recipient,period)
);
