import { seedExamples, fixturePhone } from './fixture.mjs';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { Miniflare } from 'miniflare';
import { parseMoney, totals, elapsed, clock } from '../../src/shared/condominio.ts';
let mf, db, admin, a, b, manager, managerID, first, company, privateDoc, ruleDoc;
const site = 'https://condo.example',
  portal = '/api/condominio',
  files = '/api/contratos';
async function request(path, cookie, body, expected = 200) {
  const form = body instanceof FormData;
  const headers = {
    ...(cookie ? { Cookie: cookie } : {}),
    ...(body ? { Origin: site, ...(form ? {} : { 'Content-Type': 'application/json' }) } : {}),
  };
  if (form) {
    const encoded = new Response(body);
    headers['Content-Type'] = encoded.headers.get('content-type');
    body = await encoded.arrayBuffer();
    headers['Content-Length'] = String(body.byteLength);
  }
  const r = await mf.dispatchFetch(site + path, {
    method: body ? 'POST' : 'GET',
    headers,
    ...(body ? { body: form ? body : JSON.stringify(body) } : {}),
  });
  const d = r.headers.get('content-type')?.includes('json') ? await r.json() : await r.text();
  assert.equal(r.status, expected, path + ' ' + r.status + ' ' + (d?.error || ''));
  if (path === '/api/auth/login' && r.ok) return r.headers.get('set-cookie').split(';')[0];
  return d;
}
const post = (who, obj, expect = 200) => request(portal, who, obj, expect);
const read = (who) => request(portal, who);
const show = (who, id, expect) => request(portal + '?ticket=' + id, who, null, expect);
async function invite(name) {
  const d = await request('/api/admin/invite', admin, { name }, 201);
  const c = await request('/api/auth/login', null, { code: d.code });
  return [c, d.id];
}
before(async () => {
  const code = 'ev_' + randomBytes(32).toString('base64url');
  mf = new Miniflare({
    modules: true,
    scriptPath: '.worker-build/index.js',
    compatibilityDate: '2026-05-15',
    d1Databases: { DB: 'test-db' },
    kvNamespaces: { FILES: 'test-files' },
    bindings: { ADMIN_KEY_HASH: createHash('sha256').update(code).digest('hex') },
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
  admin = await request('/api/auth/login', null, { code });
  [a] = await invite('Morador A');
  [b] = await invite('Morador B');
  [manager, managerID] = await invite('Síndico');
});
after(async () => await mf?.dispose());
test('guests cannot read documents or complaints, and residents cannot self-promote', async () => {
  await request(portal, null, null, 401);
  await request(files + '?file=abc', null, null, 401);
  await request('/api/admin/manager', manager, { manager: true, id: managerID }, 403);
  await request('/api/admin/manager', admin, { manager: true, id: managerID });
  assert.ok((await read(manager)).manager);
  assert.ok(!(await read(a)).manager);
  await request('/api/admin/members', manager, null, 403);
});
test('private ticket and follow-ups are limited to author and management', async () => {
  const x = await post(
    a,
    {
      action: 'createTicket',
      category: 'Reclamação',
      subject: 'Barulho',
      description: 'Relato privado de teste',
      location: 'Térreo',
      author_id: 'owner',
      status: 'resolvido',
    },
    201,
  );
  first = x.id;
  assert.equal((await read(a)).tickets[0].mine, 1);
  assert.equal((await read(b)).tickets.length, 0);
  assert.equal((await read(manager)).tickets[0].status, 'aberto');
  await show(b, first, 404);
  await post(b, { action: 'reply', id: first, revision: 1, message: 'falso' }, 404);
  await post(
    a,
    { action: 'reply', id: first, revision: 1, status: 'resolvido', message: 'falso' },
    403,
  );
  await post(manager, {
    action: 'reply',
    id: first,
    revision: 1,
    status: 'andamento',
    message: 'Vamos verificar.',
  });
  const v = await show(a, first);
  assert.equal(v.messages[0].by_management, 1);
  assert.equal(v.ticket.status, 'andamento');
  await post(
    manager,
    { action: 'reply', id: first, revision: 1, status: 'resolvido', message: 'desatualizado' },
    409,
  );
});
test('timer stops, preserves prior elapsed time and resumes on reopening', async () => {
  await db
    .prepare('UPDATE condo_tickets SET running_since=? WHERE id=?')
    .bind(new Date(Date.now() - 93600000).toISOString(), first)
    .run();
  await post(manager, {
    action: 'reply',
    id: first,
    revision: 2,
    status: 'resolvido',
    message: 'Resolvido.',
  });
  const t = (await show(a, first)).ticket;
  assert.equal(t.running_since, null);
  assert.equal(elapsed(t, Date.now() + 100000), t.elapsed_ms);
  assert.match(clock(t.elapsed_ms), /^1d 02:00:/);
  await post(a, {
    action: 'reply',
    id: first,
    revision: 3,
    status: 'aberto',
    message: 'O problema voltou.',
  });
  const v = await show(admin, first);
  assert.equal(v.ticket.elapsed_ms, t.elapsed_ms);
  assert.ok(v.ticket.running_since);
  assert.equal(v.messages.length, 3);
  assert.equal(v.messages.at(-1).by_management, 0);
});
test('pinned announcements and rules stay separate, with expiry and archive controls', async () => {
  const x = {
    action: 'saveNotice',
    title: 'Água',
    body: 'Manutenção do prédio.',
    pinned: true,
    kind: 'notice',
  };
  await post(b, x, 403);
  await post(admin, { ...x, expires: '2026-02-31' }, 400);
  const notice = await post(manager, x, 201);
  await post(admin, { ...x, kind: 'rule', title: 'Sossego' }, 201);
  assert.equal((await read(a)).notices.length, 2);
  await post(admin, { action: 'archive', kind: 'notice', id: notice.id, revision: 1, archived: true });
  assert.equal((await read(a)).notices[0].kind, 'rule');
  assert.equal((await read(a)).notices.length, 1);
});
test('company values in BRL, inclusive dates and active totals', async () => {
  const fields = {
    action: 'saveCompany',
    name: 'Exemplo',
    service: 'Limpeza',
    start_date: '2026-01-02',
    end_date: '2030-01-01',
    employees: '4',
    monthly: '12.345,67',
  };
  await post(a, fields, 403);
  await post(admin, { ...fields, monthly: '-1' }, 400);
  await post(admin, { ...fields, end_date: '2026-01-01' }, 400);
  await post(admin, { ...fields, employees: '2.4' }, 400);
  company = (await post(manager, fields, 201)).id;
  const v = (await read(b)).companies;
  assert.equal(v[0].monthly_cents, 1234567);
  assert.equal(v[0].employees, 4);
  assert.deepEqual(totals(v, '2030-01-01'), { count: 1, cents: 1234567, employees: 4 });
  assert.equal(totals(v, '2030-01-02').count, 0);
  assert.equal(parseMoney('1.000'), 100000);
  assert.equal(parseMoney('1000.20'), 100020);
  assert.equal(parseMoney('0,07'), 7);
});
test('council records have no effect on access privileges', async () => {
  for (const role of ['Representante da administradora', 'Síndico', 'Subsíndico', 'Conselheiro'])
    await post(manager, { action: 'savePerson', name: 'Morador B', role, agency: 'Exemplo' }, 201);
  const v = await read(b);
  assert.equal(v.council.length, 4);
  assert.equal(v.manager, false);
  assert.equal(v.tickets.length, 0);
});
const sample = '%PDF-1.6\n% teste de armazenamento\n%%EOF';
async function upload(user, id, shared, pages, expected = 201) {
  const f = new FormData();
  f.set('company', String(id));
  f.set('file', new File([sample], 'exemplo.pdf', { type: 'application/pdf' }));
  f.set('title', 'Arquivo de exemplo');
  f.set('shared', shared ? 'yes' : 'no');
  f.set('pages', JSON.stringify(pages));
  return request(files, user, f, expected);
}
const ask = (who, q, extra = {}) =>
  request(files, who, { action: 'ask', question: q, ai: true, ...extra });
test('private file, index and downloads enforce the same access', async () => {
  const pages = [
    'Apresentação do contrato',
    'A rescisão necessita de um aviso prévio de 30 dias. Exclusivo42.',
  ];
  await upload(a, company, false, pages, 403);
  privateDoc = (await upload(manager, company, false, pages)).id;
  assert.equal((await read(a)).documents.length, 0);
  await request(files + '?file=' + privateDoc, a, null, 404);
  const file = await request(files + '?file=' + privateDoc, admin);
  assert.equal(file, sample);
  const found = await ask(manager, 'Qual o aviso prévio para cancelar?', { company });
  assert.equal(found.mode, 'offline');
  assert.equal(found.sources[0].page, 2);
  assert.match(found.sources[0].text, /30 dias/);
  assert.equal((await ask(b, 'Exclusivo42')).sources.length, 0);
});
test('regulations and contracts can be searched separately, without leaking private data', async () => {
  ruleDoc = (
    await upload(admin, 'regulamento', true, [
      'O horário de silêncio se inicia às 22h. Aviso prévio de 2 dias.',
      '',
    ])
  ).id;
  const v = await read(b);
  assert.equal(v.documents.length, 1);
  assert.equal(v.documents[0].company_id, null);
  const found = await ask(b, 'Qual o horário de silêncio?', { rules: true });
  assert.equal(found.sources[0].page, 1);
  assert.ok(found.partial);
  assert.equal((await ask(b, 'Exclusivo42', { doc: privateDoc })).sources.length, 0);
  assert.equal((await ask(b, 'astronauta')).mode, 'empty');
  assert.equal((await ask(manager, 'Exclusivo42', { rules: true })).sources.length, 0);
  await request(files, b, { action: 'share', id: privateDoc, shared: true }, 403);
  await request(files, manager, { action: 'share', id: privateDoc, shared: true });
  assert.equal((await ask(a, 'Exclusivo42')).sources.length, 1);
  await post(manager, { action: 'archive', kind: 'company', id: company, revision: 1, archived: true });
  assert.equal((await ask(b, 'Exclusivo42')).sources.length, 0);
  await request(files + '?file=' + privateDoc, b, null, 404);
  await request(files, manager, { action: 'remove', id: ruleDoc });
  assert.equal((await ask(a, 'silêncio')).sources.length, 0);
});
test('revoking a management role takes effect in the same session', async () => {
  await request('/api/admin/manager', admin, { manager: false, id: managerID });
  assert.equal((await read(manager)).tickets.length, 0);
  await show(manager, first, 404);
  await request(files + '?file=' + privateDoc, manager, null, 404);
});
test('the veterinary contact is restricted to the private catalog, identified as a self-introduction', async () => {
  const cat = await request('/api/catalog', b);
  const vet = cat.professionals.find((p) => p.id === 'vet-ficticia');
  assert.equal(vet.category, 'Pets e veterinária');
  assert.equal(vet.history[0].kind, 'divulgacao');
  assert.equal(vet.reviews.length, 0);
  assert.match(vet.phone, /^55\d{11}$/);
  const js = readdirSync('dist/assets')
    .filter((x) => x.endsWith('.js'))
    .map((x) => readFileSync('dist/assets/' + x, 'utf8'))
    .join('');
  assert.ok(!js.includes(vet.phone));
  assert.ok(!js.includes('Clínica de teste'));
});
