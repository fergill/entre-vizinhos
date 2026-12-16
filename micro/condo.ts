import { handleCondo } from '../src/controllers/condominium';
import { handleContracts } from '../src/controllers/documents';
import { type Env, json } from '../src/services/session';
import { actor } from './actor';
export default {
  async fetch(request: Request, env: Env) {
    console.log(
      request.headers.get('x-request-id'),
      'condo',
      request.method,
      new URL(request.url).pathname,
    );
    const path = new URL(request.url).pathname;
    if (path === '/internal/health') {
      await env.DB.prepare('SELECT id FROM condo_tickets LIMIT 1').first();
      return json({ ready: true, documents: !!env.FILES, ai: !!env.AI });
    }
    const user = actor(request);
    if (!user) return json({ error: 'Sessão ausente.' }, 401);
    if (path === '/api/condominio') return handleCondo(request, env, user);
    if (path === '/api/contratos') return handleContracts(request, env, user);
    return json({ error: 'Rota inválida.' }, 404);
  },
};
