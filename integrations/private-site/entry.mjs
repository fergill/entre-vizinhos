// Exclusivo do servidor do Site privado. Não importe este módulo no portal público.
// Apenas um gateway que autentique visitantes e preencha os cabeçalhos de identidade é válido.
const encoder = new TextEncoder();
const noCache = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
};
function base64(bytes) {
  let out = '';
  for (let pos = 0; pos < bytes.length; pos += 4096)
    out += String.fromCharCode(...bytes.subarray(pos, pos + 4096));
  return btoa(out);
}
function html(content, formOrigin) {
  const policy =
    "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action " +
    formOrigin;
  return new Response(
    `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
   <title>Entre Vizinhos · Administração</title>
   <style>body{font:17px/1.5 system-ui;color:#193f34;background:#eff6ee;margin:0;min-height:100vh;display:grid;place-items:center}
   main{max-width:440px;background:white;border-radius:20px;padding:28px;margin:16px}small{font-weight:700;letter-spacing:1px}h1{line-height:1.14}
   button{display:block;width:100%;border-radius:12px;background:#20583f;color:white;font:inherit;font-weight:600;padding:14px;border:none;cursor:pointer;margin:14px 0}
   label{display:block;margin:14px 0;font-size:15px}a{color:inherit}input{accent-color:#20583f}</style>
   <main><small>ENTRE VIZINHOS</small>${content}</main></html>`,
    {
      headers: {
        ...noCache,
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy': policy,
      },
    },
  );
}

// Use a origem já verificada no painel da hospedagem. URLs de retorno enviadas pelo cliente são ignoradas.
export async function ownerEntry(request, env, readDirectory) {
  const url = new URL(request.url);
  const email = request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
  const deny = (status = 403) => new Response('Acesso indisponível.', { status, headers: noCache });
  if (
    !request.headers.get('oai-authenticated-user-id') ||
    !email ||
    email !== env.PORTAL_OWNER?.trim().toLowerCase()
  )
    return deny();
  const origin = env.PORTAL_ORIGIN;
  if (
    !origin ||
    !/^https:\/\/[a-z0-9][a-z0-9.-]*[a-z0-9]$/.test(origin) ||
    new URL(origin).origin !== origin ||
    !env.PORTAL_SIGNING_KEY
  )
    return deny(503);
  if (request.method === 'GET')
    return html(
      `<h1>Área da administração</h1><p>Acesse o portal dos moradores com a sua conta privada.</p>
  <form action="/entrar" method="post"><button>Preparar minha entrada</button><label><input type="checkbox" name="import" value="yes"> Na primeira entrada, incluir as indicações e os relatos do grupo no banco privado em ${origin}.</label></form><a href="/#indicacoes">Voltar à prévia</a>`,
      "'self'",
    );
  if (
    request.method !== 'POST' ||
    request.headers.get('origin') !== url.origin ||
    !request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded') ||
    Number(request.headers.get('content-length')) > 1024
  )
    return deny();
  const params = new URLSearchParams(await request.text());
  const include = params.get('import') === 'yes';
  const records = include ? await readDirectory() : [];
  if (!Array.isArray(records) || (include && !records.length)) return deny(400);
  const directory = include ? base64(encoder.encode(JSON.stringify(records))) : '';
  if (directory.length > 180000) return deny(413);
  const nonce = crypto.randomUUID(),
    expires = Date.now() + 90000;
  const digest = Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(directory))),
  )
    .map((x) => x.toString(16).padStart(2, '0'))
    .join('');
  const key = await crypto.subtle.importKey(
    'jwk',
    JSON.parse(env.PORTAL_SIGNING_KEY),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const message = ['owner-v1', origin, nonce, expires, digest].join('|');
  const signature = base64(
    new Uint8Array(
      await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, encoder.encode(message)),
    ),
  );
  const fields = Object.entries({ directory, nonce, expires, signature })
    .map(([k, v]) => `<input type="hidden" name="${k}" value="${v}">`)
    .join('');
  return html(
    `<h1>Entrada autorizada</h1><p>Confirme em até 90 segundos. ${include ? 'A importação inclui ' + records.length + ' cadastros. O catálogo já importado será mantido.' : 'O catálogo será mantido como está.'}</p>
  <form method="post" action="${origin}/api/auth/owner">${fields}<button>Entrar no portal dos moradores</button></form><a href="/entrar">Voltar</a>`,
    origin,
  );
}
