export function removeSession(db: D1Database) {
  return db.prepare('DELETE FROM sessions WHERE token_hash=?');
}

export function countAttempt(db: D1Database) {
  return db.prepare(
    'INSERT INTO login_attempts(bucket_key,count,expires_at) VALUES (?,1,?) ON CONFLICT(bucket_key) DO UPDATE SET count=count+1 RETURNING count',
  );
}
export function createOwner(db: D1Database) {
  return db.prepare(
    "INSERT OR IGNORE INTO members(id,name,role,active,created_at) VALUES ('owner','Administração','admin',1,?)",
  );
}
export function getOwner(db: D1Database) {
  return db.prepare("SELECT * FROM members WHERE id='owner' AND active=1");
}
export function fromAccessHash(db: D1Database) {
  return db.prepare('SELECT * FROM members WHERE access_hash=? AND active=1');
}
export function activate(db: D1Database) {
  return db.prepare('UPDATE members SET first_login_at=COALESCE(first_login_at,?) WHERE id=?');
}
export function cleanAttempts(db: D1Database) {
  return db.prepare('DELETE FROM login_attempts WHERE expires_at<?');
}
export function cleanSessions(db: D1Database) {
  return db.prepare('DELETE FROM sessions WHERE expires_at<?');
}

export function currentSession(db: D1Database) {
  return db.prepare(
    'SELECT m.* FROM sessions s JOIN members m ON m.id=s.member_id WHERE s.token_hash=? AND s.expires_at>? AND m.active=1',
  );
}
export function addSession(db: D1Database) {
  return db.prepare('INSERT INTO sessions(token_hash,member_id,expires_at) VALUES (?,?,?)');
}
