export function listMembers(db: D1Database) {
  return db.prepare(
    "SELECT id,name,role,active,manager,invite_expires_at,first_login_at,created_at FROM members WHERE role='resident' ORDER BY created_at DESC LIMIT 1000",
  );
}
export function invite(db: D1Database) {
  return db.prepare(
    "INSERT INTO members(id,name,role,access_hash,active,invite_expires_at,created_at) VALUES (?,?,'resident',?,1,?,?)",
  );
}
export function setManager(db: D1Database) {
  return db.prepare("UPDATE members SET manager=? WHERE id=? AND active=1 AND role='resident'");
}
export function findResident(db: D1Database) {
  return db.prepare("SELECT id FROM members WHERE id=? AND role='resident'");
}
export function renew(db: D1Database) {
  return db.prepare(
    'UPDATE members SET access_hash=?,active=1,invite_expires_at=?,first_login_at=NULL WHERE id=?',
  );
}
export function revoke(db: D1Database) {
  return db.prepare(
    "UPDATE members SET active=0,manager=0,access_hash=NULL WHERE id=? AND role='resident'",
  );
}
export function clearSessions(db: D1Database) {
  return db.prepare('DELETE FROM sessions WHERE member_id=?');
}
