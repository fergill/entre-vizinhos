import { type Env, type Member, json } from '../services/session';
import { catalog } from '../models/catalog';
export async function exportCatalog(env: Env, user: Member) {
  if (user.role !== 'admin') return json({ error: 'Acesso exclusivo da administração.' }, 403);
  return json({ ...(await catalog(env)), exported_at: new Date().toISOString() }, 200, {
    'Content-Disposition': 'attachment; filename="entre-vizinhos-backup.json"',
  });
}
