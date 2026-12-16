import { assertPreserved, seedExamples, fixturePhone } from './fixture.mjs';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { Miniflare } from 'miniflare';
let mf, db, adminCookie, residentCookie, residentId, residentCode;
const adminCode = 'ev_' + randomBytes(32).toString('base64url');
async function call(path, body, cookie, origin = 'https://condominio.example') {
  const headers = {
    ...(body ? { 'Content-Type': 'application/json', Origin: origin } : {}),
    ...(cookie ? { Cookie: cookie } : {}),
  };
  const r = await mf.dispatchFetch('https://condominio.example' + path, {
    method: body ? 'POST' : 'GET',
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: r.status, headers: r.headers, body: await r.json() };
}
const sessionCookie = (r) => r.headers.get('set-cookie').split(';')[0];
before(async () => {
  mf = new Miniflare({
    modules: true,
    scriptPath: '.worker-build/index.js',
    compatibilityDate: '2026-05-15',
    d1Databases: { DB: 'test-db' },
    bindings: { ADMIN_KEY_HASH: createHash('sha256').update(adminCode).digest('hex') },
    serviceBindings: { ASSETS: () => new Response('shell') },
  });
  db = await mf.getD1Database('DB');
  for (const name of readdirSync('migrations').sort()) {
    for (const sql of readFileSync('migrations/' + name, 'utf8')
      .split(';')
      .filter((s) => s.trim()))
      await db.prepare(sql).run();
  }
  await seedExamples(db);
});
after(async () => {
  await mf?.dispose();
});
test('private contacts and ratings require an authenticated session', async () => {
  assert.equal((await call('/api/catalog')).status, 401);
  const spoof = await mf.dispatchFetch('https://condominio.example/api/catalog', {
    headers: { 'oai-authenticated-user-id': 'owner' },
  });
  assert.equal(spoof.status, 401);
  assert.equal((await call('/api/session')).body.user, null);
  assert.equal((await call('/api/auth/login', { code: 'wrong' })).status, 401);
});
test('admin can log in; cookie is secure, HttpOnly and SameSite', async () => {
  const r = await call('/api/auth/login', { code: adminCode });
  assert.equal(r.status, 200);
  assert.equal(r.body.user.role, 'admin');
  assert.match(r.headers.get('set-cookie'), /HttpOnly/);
  assert.match(r.headers.get('set-cookie'), /SameSite=Strict/);
  assert.match(r.headers.get('set-cookie'), /Secure/);
  adminCookie = sessionCookie(r);
  const d = await call('/api/catalog', null, adminCookie);
  assert.equal(d.status, 200);
  assertPreserved(d.body.professionals);
});
test('cross-origin state changes are rejected', async () => {
  assert.equal(
    (
      await call(
        '/api/admin/invite',
        { name: 'Morador teste' },
        adminCookie,
        'https://attacker.example',
      )
    ).status,
    403,
  );
});
test('admin can issue a personal access code; residents cannot administer', async () => {
  const r = await call('/api/admin/invite', { name: 'Morador teste' }, adminCookie);
  assert.equal(r.status, 201);
  residentId = r.body.id;
  residentCode = r.body.code;
  const login = await call('/api/auth/login', { code: residentCode });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.role, 'resident');
  residentCookie = sessionCookie(login);
  assertPreserved((await call('/api/catalog', null, residentCookie)).body.professionals);
  assert.equal((await call('/api/admin/members', null, residentCookie)).status, 403);
  const members = (await call('/api/admin/members', null, adminCookie)).body.members;
  assert.equal(members.length, 1);
  assert.equal('access_hash' in members[0], false);
});
test('resident ratings persist, update without duplicates and retain source evidence', async () => {
  const p = (await call('/api/catalog', null, residentCookie)).body.professionals.find(
    (p) => p.name === 'Piso de teste',
  );
  const b = {
    kind: 'review',
    professional_id: p.id,
    rating: 4,
    author: 'Vizinho',
    service: 'Piso do apartamento',
    service_date: '2026-12-10',
    comment: 'Registro local para validar o serviço e sua avaliação.',
    actualService: true,
  };
  assert.equal((await call('/api/catalog', b, residentCookie)).status, 201);
  b.rating = 5;
  assert.equal((await call('/api/catalog', b, residentCookie)).status, 201);
  const after = (await call('/api/catalog', null, residentCookie)).body.professionals.find(
    (x) => x.id === p.id,
  );
  assert.equal(after.reviews.length, 1);
  assert.equal(after.reviews[0].rating, 5);
  assert.equal(after.history.length, 3);
  assert.equal((await call('/api/catalog', { ...b, rating: 6 }, residentCookie)).status, 400);
  assert.equal(
    (
      await call(
        '/api/catalog',
        {
          kind: 'professional',
          name: 'Duplicado',
          category: p.category,
          specialty: p.specialty,
          phone: p.phone,
          contactConsent: true,
        },
        residentCookie,
      )
    ).status,
    409,
  );
});
test('renewing access invalidates old codes and sessions but preserves ratings', async () => {
  const reset = await call('/api/admin/reset', { id: residentId }, adminCookie);
  assert.equal(reset.status, 200);
  assert.equal((await call('/api/catalog', null, residentCookie)).status, 401);
  assert.equal((await call('/api/auth/login', { code: residentCode })).status, 401);
  residentCode = reset.body.code;
  const login = await call('/api/auth/login', { code: residentCode });
  assert.equal(login.body.user.id, residentId);
  residentCookie = sessionCookie(login);
  assert.equal(
    (await call('/api/catalog', null, residentCookie)).body.professionals.find(
      (p) => p.name === 'Piso de teste',
    ).reviews.length,
    1,
  );
});
test('revocation immediately blocks a resident and all existing sessions', async () => {
  assert.equal((await call('/api/admin/revoke', { id: residentId }, adminCookie)).status, 200);
  assert.equal((await call('/api/catalog', null, residentCookie)).status, 401);
  assert.equal((await call('/api/auth/login', { code: residentCode })).status, 401);
  assert.equal((await call('/api/admin/revoke', { id: 'owner' }, adminCookie)).status, 400);
});
test('expired unused invitations cannot be redeemed', async () => {
  const invite = await call('/api/admin/invite', { name: 'Convite expirado' }, adminCookie);
  await db
    .prepare('UPDATE members SET invite_expires_at=? WHERE id=?')
    .bind('2020-01-01', invite.body.id)
    .run();
  assert.equal((await call('/api/auth/login', { code: invite.body.code })).status, 401);
});
test('export excludes account credentials; no contacts are bundled into public JS', async () => {
  const r = await call('/api/admin/export', null, adminCookie);
  assert.equal(r.status, 200);
  assertPreserved(r.body.professionals);
  assert.equal(JSON.stringify(r.body).includes('access_hash'), false);
  const js = readdirSync('dist/assets')
    .filter((f) => f.endsWith('.js'))
    .map((f) => readFileSync('dist/assets/' + f, 'utf8'))
    .join('\n');
  assert.equal(js.includes(fixturePhone), false);
  assert.equal(js.includes('Mensagem isolada para testes de privacidade'), false);
  assert.equal(js.includes(adminCode), false);
});
test('logout invalidates the session', async () => {
  assert.equal((await call('/api/auth/logout', {}, adminCookie)).status, 200);
  assert.equal((await call('/api/catalog', null, adminCookie)).status, 401);
});
