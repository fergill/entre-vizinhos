import type { Member } from '../services/session';
// A signed request cannot replace existing imports, reactivate an account or replay an invite.
export async function acceptOwner(
  db: D1Database,
  nonce: string,
  expires: number,
  payload: string | null,
) {
  const now = new Date().toISOString();
  const created = await db
    .prepare('INSERT OR IGNORE INTO login_receipts(nonce,expires_at) VALUES(?,?)')
    .bind(nonce, expires)
    .run();
  if (created.meta.changes !== 1) return null;
  await db.batch([
    db.prepare('DELETE FROM login_receipts WHERE expires_at < ?').bind(Date.now() - 60000),
    db
      .prepare(
        "INSERT OR IGNORE INTO members(id,name,role,active,created_at) VALUES ('owner','Administração','admin',1,?)",
      )
      .bind(now),
    ...(payload
      ? [
          db
            .prepare('INSERT OR IGNORE INTO imported_directory(id,payload,created_at) VALUES (1,?,?)')
            .bind(payload, now),
        ]
      : []),
  ]);
  return db
    .prepare("SELECT * FROM members WHERE id='owner' AND active=1 AND role='admin'")
    .first<Member>();
}
