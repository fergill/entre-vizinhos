import { directory } from '../src/controllers/catalog';
import { exportCatalog } from '../src/controllers/export';
import { type Env, json } from '../src/services/session';
import { actor } from './actor';
export default {
  async fetch(request: Request, env: Env) {
    console.log(
      request.headers.get('x-request-id'),
      'catalog',
      request.method,
      new URL(request.url).pathname,
    );
    const path = new URL(request.url).pathname;
    if (path === '/internal/health') {
      await env.DB.prepare('SELECT id FROM imported_directory LIMIT 1').first();
      return json({ ready: true });
    }
    const user = actor(request);
    if (!user) return json({ error: 'Sessão ausente.' }, 401);
    if (path === '/api/catalog') return directory(request, env, user);
    if (path === '/api/admin/export' && request.method === 'GET') return exportCatalog(env, user);
    return json({ error: 'Rota inválida.' }, 404);
  },
};
