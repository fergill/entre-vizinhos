import * as queries from '../models/authentication';
import {
  type Env,
  type Member,
  json,
  hash,
  validToken,
  field,
  openSession,
  body,
} from '../services/session';
export async function login(request: Request, env: Env) {
  const b = await body(request),
    code = field(b.code, 100).replace(/\s/g, '');
  const bucket = Math.floor(Date.now() / 900000),
    ip = request.headers.get('CF-Connecting-IP') || 'local';
  const bucketKey = await hash(ip + ':' + bucket);
  const attempt = await queries
    .countAttempt(env.DB)
    .bind(bucketKey, (bucket + 2) * 900000)
    .first<{ count: number }>();
  if (!attempt || attempt.count > 40)
    return json({ error: 'Muitas tentativas. Aguarde 15 minutos.' }, 429);
  if (!validToken(code)) return json({ error: 'Código inválido ou acesso desativado.' }, 401);
  const digest = await hash(code);
  let m: Member | null = null;
  const now = new Date().toISOString();
  if (env.ADMIN_KEY_HASH && digest === env.ADMIN_KEY_HASH) {
    await queries.createOwner(env.DB).bind(now).run();
    m = await queries.getOwner(env.DB).first<Member>();
  } else m = await queries.fromAccessHash(env.DB).bind(digest).first<Member>();
  if (!m || (!m.first_login_at && m.invite_expires_at && m.invite_expires_at < now))
    return json({ error: 'Código inválido ou acesso desativado.' }, 401);
  await env.DB.batch([
    queries.activate(env.DB).bind(now, m.id),
    queries.cleanAttempts(env.DB).bind(Date.now()),
    queries.cleanSessions(env.DB).bind(now),
  ]);
  return openSession(request, env, m);
}
