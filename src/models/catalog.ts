import type { Professional } from '../shared/catalog';
import type { Env } from '../services/session';
export async function importedDirectory(db: D1Database): Promise<Professional[]> {
  const row = await db
    .prepare('SELECT payload FROM imported_directory WHERE id=1')
    .first<{ payload: string }>();
  return row ? JSON.parse(row.payload) : [];
}
export async function catalog(env: Env) {
  const imported = await importedDirectory(env.DB);
  const [ps, rs] = await Promise.all([
    env.DB.prepare(
      'SELECT id,name,category,specialty,phone,created_at FROM professionals ORDER BY created_at DESC LIMIT 500',
    ).all<Record<string, any>>(),
    env.DB.prepare(
      'SELECT id,professional_id,author,rating,service,service_date,comment,created_at FROM reviews ORDER BY created_at DESC LIMIT 3000',
    ).all<Record<string, any>>(),
  ]);
  const grouped = new Map<string, any[]>();
  for (const r of rs.results) {
    const rows = grouped.get(r.professional_id) || [];
    rows.push(r);
    grouped.set(r.professional_id, rows);
  }
  const stored = ps.results;
  const merged: Professional[] = imported.map((seed) => {
    const live = stored.find((p) => p.id === seed.id || (seed.phone && p.phone === seed.phone));
    const id = live?.id || seed.id;
    return { ...seed, ...live, id, reviews: grouped.get(id) || [] };
  });
  for (const p of stored)
    if (!merged.some((item) => item.id === p.id))
      merged.push({ ...p, reviews: grouped.get(p.id) || [] } as Professional);
  return { professionals: merged, canWrite: true };
}

export function byPhone(db: D1Database) {
  return db.prepare('SELECT id FROM professionals WHERE phone=?');
}
export function insertProfile(db: D1Database) {
  return db.prepare('INSERT INTO professionals VALUES (?,?,?,?,?,?,?)');
}
export function byId(db: D1Database) {
  return db.prepare('SELECT id FROM professionals WHERE id=?');
}
export function insertImported(db: D1Database) {
  return db.prepare('INSERT OR IGNORE INTO professionals VALUES (?,?,?,?,?,?,?)');
}
export function upsertReview(db: D1Database) {
  return db.prepare(
    'INSERT INTO reviews(id,professional_id,user_id,author,rating,service,service_date,comment,created_at) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(professional_id,user_id) DO UPDATE SET author=excluded.author,rating=excluded.rating,service=excluded.service,service_date=excluded.service_date,comment=excluded.comment,created_at=excluded.created_at',
  );
}
