import schema from './schema.generated.json';
import { json, type Env } from '../services/session';
// First installation only. An existing database must be upgraded by its owner.
export async function prepareEmptyDatabase(db: D1Database) {
  const row = await db
    .prepare(
      "SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name NOT LIKE 'd1_%'",
    )
    .first<{ n: number }>();
  if (row?.n === 0) await db.batch(schema.map((sql) => db.prepare(sql)));
}
export async function status(env: Env) {
  if (!env.DB) return json({ ready: false }, 503);
  try {
    const tables = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM sqlite_master WHERE name IN ('imported_directory','members','login_receipts','condo_pages')",
    ).first<{ n: number }>();
    return json({ ready: tables?.n === 4, documents: !!env.FILES, ai: !!env.AI });
  } catch {
    return json({ ready: false }, 503);
  }
}
