import { json } from '../src/services/session';
type Routes = { IDENTITY: Fetcher; CATALOG: Fetcher; CONDO: Fetcher; ASSETS: Fetcher };
async function dispatch(request: Request, env: Routes, id: string): Promise<Response> {
  const { pathname } = new URL(request.url);
  const method = request.method;
  if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
  if (!['GET', 'POST'].includes(method)) return json({ error: 'Método não permitido.' }, 405);
  if (pathname === '/api/auth/owner' && method === 'POST')
    return json({ error: 'Use o código local.' }, 404);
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
  if (pathname === '/api/status') {
    const health = await Promise.all(
      [env.IDENTITY, env.CATALOG, env.CONDO].map(async (service) => {
        const res = await service.fetch('http://internal/internal/health', {
          headers: { 'x-request-id': id },
        });
        if (!res.ok) throw Error('offline');
        return res.json() as Promise<{ ready: boolean; documents?: boolean; ai?: boolean }>;
      }),
    );
    return json({ ...health[2], ready: health.every((h) => h.ready) });
  }
  const headers = new Headers(request.headers);
  headers.delete('x-actor');
  headers.set('x-request-id', id);
  const target =
    pathname === '/api/catalog' || pathname === '/api/admin/export'
      ? 'CATALOG'
      : pathname === '/api/condominio' || pathname === '/api/contratos'
        ? 'CONDO'
        : 'IDENTITY';
  if (target === 'IDENTITY') return env.IDENTITY.fetch(new Request(request, { headers }));
  // Só Identidade recebe o cookie. O navegador nunca escolhe o papel do usuário.
  const auth = await env.IDENTITY.fetch(new URL('/api/session', request.url).href, {
    headers: { cookie: headers.get('cookie') || '', 'x-request-id': id },
  });
  if (!auth.ok) throw Error('identity');
  const { user } = (await auth.json()) as { user: unknown };
  if (!user) return json({ error: 'Entre com seu código de acesso.' }, 401);
  const internal = new Headers({
    'x-actor': encodeURIComponent(JSON.stringify(user)),
    'x-request-id': id,
  });
  for (const name of ['origin', 'content-length']) {
    const value = headers.get(name);
    if (value) internal.set(name, value);
  }
  const type = headers.get('content-type');
  if (type) internal.set('content-type', type);
  return env[target].fetch(new Request(request, { headers: internal }));
}
export default {
  async fetch(request: Request, env: Routes) {
    const id = crypto.randomUUID();
    let response: Response;
    try {
      response = await dispatch(request, env, id);
    } catch (e) {
      response =
        e instanceof SyntaxError
          ? json({ error: 'Conteúdo inválido.' }, 400)
          : e instanceof Error && e.message === 'size'
            ? json({ error: 'Conteúdo muito longo.' }, 413)
            : json({ error: 'Serviço indisponível.' }, 503);
    }
    const path = new URL(request.url).pathname;
    if (!path.startsWith('/api/')) return response;
    const out = new Response(response.body, response);
    out.headers.set('x-request-id', id);
    console.log(id, request.method, path, out.status);
    return out;
  },
};
