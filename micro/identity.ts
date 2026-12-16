import { invoices } from '../src/billing/composition';
import * as queries from '../src/models/authentication';
import { login } from '../src/controllers/login';
import { administration } from '../src/controllers/admin';
import { type Env, hash, json, session, readCookie, cookie, memberView } from '../src/services/session';
export default {
  async fetch(request: Request, env: Env) {
    console.log(
      request.headers.get('x-request-id'),
      'identity',
      request.method,
      new URL(request.url).pathname,
    );
    const { pathname } = new URL(request.url);
    const method = request.method;
    if (pathname === '/internal/health') {
      await env.DB.prepare('SELECT id FROM members LIMIT 1').first();
      return json({ ready: true });
    }
    if (pathname === '/api/auth/login' && method === 'POST') return login(request, env);
    const user = await session(request, env);
    if (pathname === '/api/session' && method === 'GET')
      return json({ user: user ? memberView(user) : null });
    if (!user) return json({ error: 'Entre com seu código de acesso.' }, 401);
    if (pathname === '/api/faturas') return invoices(request, env, user);
    if (pathname === '/api/auth/logout' && method === 'POST') {
      const value = readCookie(request);
      await queries
        .removeSession(env.DB)
        .bind(await hash(value))
        .run();
      return json({ ok: true }, 200, { 'Set-Cookie': cookie(request, '', 0) });
    }
    return administration(request, env, user);
  },
};
