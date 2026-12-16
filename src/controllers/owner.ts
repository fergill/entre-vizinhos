import { type Env, openSession, json, hash } from '../services/session';
import { prepareEmptyDatabase } from '../models/database';
import { acceptOwner } from '../models/owner';
import verifyKey from '../shared/public-key.json';

function readBase64(s: string) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
// Owner approval happens on the separate private site. No privileged credential travels to a resident.
export async function ownerSession(request: Request, env: Env) {
  const deny = () =>
    json(
      { error: 'A entrada expirou ou é inválida. Volte à área privada e clique em Entrar novamente.' },
      403,
    );
  if (!Object.keys(verifyKey).length) return deny();
  const work = new URL(request.url);
  if (
    !request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded') ||
    Number(request.headers.get('content-length')) > 230000
  )
    return deny();
  let content: string | null = null,
    nonce: string,
    expires: number;
  try {
    const raw = await request.text();
    if (raw.length > 230000) return deny();
    const data = new URLSearchParams(raw);
    nonce = data.get('nonce') || '';
    expires = Number(data.get('expires'));
    const packed = data.get('directory') || '';
    if (
      !/^[a-f0-9-]{36}$/.test(nonce) ||
      !Number.isSafeInteger(expires) ||
      expires <= Date.now() ||
      expires > Date.now() + 120000
    )
      return deny();
    const key = await crypto.subtle.importKey(
      'jwk',
      verifyKey,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    const challenge = ['owner-v1', work.origin, nonce, expires, await hash(packed)].join('|');
    const ok = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      readBase64(data.get('signature') || ''),
      new TextEncoder().encode(challenge),
    );
    if (!ok) return deny();
    if (packed) {
      content = new TextDecoder().decode(readBase64(packed));
      const records = JSON.parse(content);
      if (
        !Array.isArray(records) ||
        !records.length ||
        records.some((r) => !r.id || !r.name || !Array.isArray(r.history))
      )
        return deny();
    }
  } catch {
    return deny();
  }
  await prepareEmptyDatabase(env.DB);
  const user = await acceptOwner(env.DB, nonce, expires, content);
  if (!user) return deny();
  const session = await openSession(request, env, user);
  const headers = new Headers(session.headers);
  headers.set('Location', work.origin + '/');
  headers.delete('Content-Type');
  return new Response(null, { status: 303, headers });
}
