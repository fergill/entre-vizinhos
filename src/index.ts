import { invoices } from './billing/composition';
import { exportCatalog } from './controllers/export';
import * as queries from './models/authentication';
import { handleCondo } from './controllers/condominium';
import { handleContracts } from './controllers/documents';
import { login } from './controllers/login';
import { ownerSession } from './controllers/owner';
import { directory } from './controllers/catalog';
import { administration } from './controllers/admin';
import { status } from './models/database';
import { type Env, hash, json, session, readCookie, cookie, memberView } from './services/session';
async function dispatch(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);
  const method = request.method;
  if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
  if (!['GET', 'POST'].includes(method)) return json({ error: 'Método não permitido.' }, 405);
  if (pathname === '/api/auth/owner' && method === 'POST') return ownerSession(request, env);
  if (
    method === 'POST' &&
    (request.headers.get('origin') !== new URL(request.url).origin ||
      (!request.headers.get('content-type')?.startsWith('application/json') &&
        !(
          ['/api/contratos', '/api/faturas'].includes(pathname) &&
          request.headers.get('content-type')?.startsWith('multipart/form-data;')
        )))
  )
    return json({ error: 'Origem ou formato inválido.' }, 403);
  if (pathname === '/api/auth/login' && method === 'POST') return login(request, env);
  if (pathname === '/api/status' && method === 'GET') return status(env);
  const user = await session(request, env);
  if (pathname === '/api/session' && method === 'GET')
    return json({ user: user ? memberView(user) : null });
  if (!user) return json({ error: 'Entre com seu código de acesso.' }, 401);
  if (pathname === '/api/condominio') return handleCondo(request, env, user);
  if (pathname === '/api/contratos') return handleContracts(request, env, user);
  if (pathname === '/api/faturas') return invoices(request, env, user);
  if (pathname === '/api/auth/logout' && method === 'POST') {
    const value = readCookie(request);
    await queries
      .removeSession(env.DB)
      .bind(await hash(value))
      .run();
    return json({ ok: true }, 200, { 'Set-Cookie': cookie(request, '', 0) });
  }
  if (pathname === '/api/catalog') return directory(request, env, user);
  if (pathname === '/api/admin/export' && method === 'GET') return exportCatalog(env, user);
  if (pathname.startsWith('/api/admin/')) return administration(request, env, user);
  return json({ error: 'Página não encontrada.' }, 404);
}
export default {
  async fetch(request: Request, env: Env) {
    try {
      return await dispatch(request, env);
    } catch (e) {
      if (e instanceof SyntaxError) return json({ error: 'Conteúdo inválido.' }, 400);
      if (e instanceof Error && e.message === 'size')
        return json({ error: 'Conteúdo muito longo.' }, 413);
      return json({ error: 'Não foi possível concluir. Tente novamente em alguns minutos.' }, 503);
    }
  },
};
