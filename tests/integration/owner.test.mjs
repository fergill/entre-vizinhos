import { test, before, after } from 'node:test';
import { strict as assert } from 'node:assert';
import { generateKeyPairSync, sign, randomUUID, createHash } from 'node:crypto';
import { Miniflare } from 'miniflare';
import { build } from 'esbuild';
import { ownerEntry } from '../../integrations/private-site/entry.mjs';
import { synthetic } from './fixture.mjs';

let mf, db;
const site = 'https://moradores.example';
const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
before(async () => {
  const options = {
    entryPoints: ['src/index.ts'],
    bundle: true,
    format: 'esm',
    write: false,
    platform: 'neutral',
    plugins: [
      {
        name: 'test-owner',
        setup(ctx) {
          ctx.onLoad({ filter: /public-key\.json$/ }, () => ({
            contents: JSON.stringify(publicKey.export({ format: 'jwk' })),
            loader: 'json',
          }));
        },
      },
    ],
  };
  const compiled = await build(options);
  mf = new Miniflare({
    modules: true,
    script: compiled.outputFiles[0].text,
    d1Databases: { DB: 'owner-test' },
    compatibilityDate: '2026-05-15',
    kvNamespaces: { FILES: 'pdf-test' },
  });
  db = await mf.getD1Database('DB');
});
after(async () => await mf?.dispose());
function form(data = synthetic, origin = site, ttl = 60000) {
  const nonce = randomUUID(),
    expires = Date.now() + ttl,
    directory = Buffer.from(JSON.stringify(data)).toString('base64');
  const challenge = [
    'owner-v1',
    origin,
    nonce,
    expires,
    createHash('sha256').update(directory).digest('hex'),
  ].join('|');
  const signature = sign('sha256', Buffer.from(challenge), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  }).toString('base64');
  return new URLSearchParams({ nonce, expires, directory, signature });
}
const submit = (data) =>
  mf.dispatchFetch(site + '/api/auth/owner', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: data.toString(),
    redirect: 'manual',
  });
test('owner sign-in rejects tampering, expiration and an unrelated deployment', async () => {
  const tamper = form();
  tamper.set('directory', Buffer.from('[{}]').toString('base64'));
  for (const attempt of [
    tamper,
    form(synthetic, site, -1),
    form(synthetic, 'https://different.example'),
  ]) {
    assert.equal((await submit(attempt)).status, 403);
  }
  assert.equal((await mf.dispatchFetch(site + '/api/status').then((r) => r.json())).ready, false);
});

const testOwner = {
  PORTAL_ORIGIN: site,
  PORTAL_OWNER: 'owner@example.org',
  PORTAL_SIGNING_KEY: JSON.stringify(privateKey.export({ format: 'jwk' })),
};
const privateOrigin = 'https://private.example';
const headers = {
  'oai-authenticated-user-id': 'test-owner',
  'oai-authenticated-user-email': 'owner@example.org',
  origin: privateOrigin,
  'content-type': 'application/x-www-form-urlencoded',
};
const entry = (settings = {}, read = () => synthetic) =>
  ownerEntry(
    new Request(privateOrigin + '/entrar', { method: 'POST', headers, ...settings }),
    testOwner,
    read,
  );
async function fromPrivateSite(include = false) {
  const page = await entry({ body: include ? 'import=yes' : '' });
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.ok(!html.includes(JSON.parse(testOwner.PORTAL_SIGNING_KEY).d));
  assert.ok(html.includes('action="' + site + '/api/auth/owner"'));
  return new URLSearchParams(
    [...html.matchAll(/name="(\w+)" value="([^"]*)"/g)].map(([, k, v]) => [k, v]),
  );
}
test('the private gateway refuses a different identity or a cross-origin form before reading the catalog', async () => {
  for (const variant of [
    {},
    { ...headers, origin: 'https://other.example' },
    { ...headers, 'oai-authenticated-user-email': 'other@example.org' },
  ]) {
    const res = await entry({ headers: variant, body: 'import=yes' }, () =>
      assert.fail('unexpected catalog access'),
    );
    assert.equal(res.status, 403);
  }
});
test('owner can enter without transmitting contacts and authorize a separate first import', async () => {
  const proof = await fromPrivateSite();
  assert.equal(proof.get('directory'), '');
  const initial = await submit(proof);
  assert.equal(initial.status, 303);
  assert.equal((await db.prepare('SELECT COUNT(*) as n FROM imported_directory').first()).n, 0);
});
test('signed owner import preserves all contacts and accepts the private seed once', async () => {
  const proof = await fromPrivateSite(true);
  const first = await submit(proof);
  assert.equal(first.status, 303);
  assert.equal(first.headers.get('location'), site + '/');
  const cookie = first.headers.get('Set-Cookie').split(';')[0];
  const read = (path) => mf.dispatchFetch(site + path, { headers: { cookie } }).then((r) => r.json());
  assert.equal((await read('/api/session')).user.role, 'admin');
  assert.equal((await read('/api/status')).ready, true);
  const list = await read('/api/catalog');
  assert.deepEqual(list.professionals, synthetic);
  assert.equal((await submit(proof)).status, 403);
  assert.equal((await submit(form(synthetic.slice(0, 1)))).status, 303);
  assert.deepEqual((await read('/api/catalog')).professionals, synthetic);
  assert.equal((await mf.dispatchFetch(site + '/api/catalog')).status, 401);
});
test('a disabled administrator cannot reactivate via a new proof', async () => {
  await db.prepare("UPDATE members SET active=0 WHERE id='owner'").run();
  assert.equal((await submit(form())).status, 403);
});
