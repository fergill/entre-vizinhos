import * as queries from '../models/authentication';
export type Env = {
  DB: D1Database;
  FILES?: KVNamespace;
  AI?: Ai;
  ASSETS: Fetcher;
  ADMIN_KEY_HASH?: string;
};
export type Member = {
  id: string;
  manager: number;
  name: string;
  role: 'admin' | 'resident';
  active: number;
  invite_expires_at: string | null;
  first_login_at: string | null;
};
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      ...extra,
    },
  });
export const hash = async (s: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
const token = () =>
  'ev_' +
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
const validToken = (s: unknown): s is string =>
  typeof s === 'string' && /^ev_[A-Za-z0-9_-]{43}$/.test(s);
const field = (v: unknown, max: number) =>
  typeof v === 'string' && v.trim().length <= max ? v.trim() : '';
const isLocal = (r: Request) => {
  const u = new URL(r.url);
  return u.protocol === 'http:' && ['localhost', '127.0.0.1', '0.0.0.0'].includes(u.hostname);
};
const cookieName = (r: Request) => (isLocal(r) ? 'ev_local_session' : '__Host-ev_session');
const cookie = (r: Request, value: string, age: number) =>
  `${cookieName(r)}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${isLocal(r) ? '' : '; Secure'}`;
const readCookie = (r: Request) => {
  const name = cookieName(r) + '=';
  return (
    r.headers
      .get('Cookie')
      ?.split(';')
      .map((s) => s.trim())
      .find((s) => s.startsWith(name))
      ?.slice(name.length) || ''
  );
};
const memberView = (m: Member) => ({
  id: m.id,
  name: m.name,
  role: m.role,
  manager: m.role === 'admin' || m.manager === 1,
});
async function session(request: Request, env: Env): Promise<Member | null> {
  const value = readCookie(request);
  if (!validToken(value)) return null;
  return queries
    .currentSession(env.DB)
    .bind(await hash(value), new Date().toISOString())
    .first<Member>();
}
async function openSession(request: Request, env: Env, m: Member) {
  const value = token(),
    now = Date.now();
  await queries
    .addSession(env.DB)
    .bind(await hash(value), m.id, new Date(now + 30 * 86400000).toISOString())
    .run();
  return json({ user: memberView(m) }, 200, { 'Set-Cookie': cookie(request, value, 30 * 86400) });
}
async function body(request: Request): Promise<Record<string, unknown>> {
  if (Number(request.headers.get('content-length')) > 16000) throw new Error('size');
  // Read a bounded stream even when Content-Length is absent.
  const reader = request.body?.getReader();
  let size = 0;
  const chunks: Uint8Array[] = [];
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 16000) {
        await reader.cancel();
        throw new Error('size');
      }
      chunks.push(value);
    }
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.byteLength;
  }
  const parsed = JSON.parse(new TextDecoder().decode(bytes));
  if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') throw new Error('json');
  return parsed;
}

export { json, token, validToken, field, readCookie, cookie, memberView, openSession, session, body };
