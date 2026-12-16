import * as queries from '../models/members';
import { type Env, type Member, json, hash, token, field, body } from '../services/session';

export async function administration(request: Request, env: Env, user: Member) {
  const { pathname } = new URL(request.url);
  const method = request.method;
  if (pathname.startsWith('/api/admin/')) {
    if (user.role !== 'admin') return json({ error: 'Acesso exclusivo da administração.' }, 403);
    if (pathname === '/api/admin/members' && method === 'GET') {
      const members = await queries.listMembers(env.DB).all();
      return json({ members: members.results });
    }
    if (pathname === '/api/admin/invite' && method === 'POST') {
      const b = await body(request),
        name = field(b.name, 60);
      if (name.length < 2) return json({ error: 'Informe como identificar o morador.' }, 400);
      const code = token(),
        id = crypto.randomUUID(),
        now = new Date().toISOString(),
        expiry = new Date(Date.now() + 7 * 86400000).toISOString();
      await queries
        .invite(env.DB)
        .bind(id, name, await hash(code), expiry, now)
        .run();
      return json({ id, name, code, expires_at: expiry }, 201);
    }
    if (pathname === '/api/admin/manager' && method === 'POST') {
      const b = await body(request),
        id = field(b.id, 80);
      if (!id || typeof b.manager !== 'boolean' || id === 'owner')
        return json({ error: 'Acesso inválido.' }, 400);
      const change = await queries
        .setManager(env.DB)
        .bind(b.manager ? 1 : 0, id)
        .run();
      if (!change.meta.changes) return json({ error: 'Acesso não encontrado ou desativado.' }, 404);
      return json({ ok: true });
    }
    if (pathname === '/api/admin/reset' && method === 'POST') {
      const b = await body(request),
        id = field(b.id, 80);
      const existing = await queries.findResident(env.DB).bind(id).first();
      if (!existing) return json({ error: 'Morador não encontrado.' }, 404);
      const code = token(),
        expiry = new Date(Date.now() + 7 * 86400000).toISOString();
      await env.DB.batch([
        queries.renew(env.DB).bind(await hash(code), expiry, id),
        queries.clearSessions(env.DB).bind(id),
      ]);
      return json({ id, code, expires_at: expiry });
    }
    if (pathname === '/api/admin/revoke' && method === 'POST') {
      const b = await body(request),
        id = field(b.id, 80);
      if (!id || id === 'owner') return json({ error: 'Morador inválido.' }, 400);
      await env.DB.batch([queries.revoke(env.DB).bind(id), queries.clearSessions(env.DB).bind(id)]);
      return json({ ok: true });
    }
  }
  return json({ error: 'Rota inválida.' }, 404);
}
