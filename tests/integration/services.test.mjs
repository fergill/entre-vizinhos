import test from 'node:test';
import assert from 'node:assert/strict';
import { startLab } from '../../micro/lab.mjs';

async function login(lab, code) {
  const res = await fetch(lab.origin + '/api/auth/login', {
    method: 'POST',
    headers: { origin: lab.origin, 'content-type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  assert.equal(res.status, 200);
  return res.headers.get('set-cookie').split(';')[0];
}
test('Cada serviço acessa um banco diferente pelo mesmo nome DB', async (t) => {
  const lab = await startLab();
  t.after(lab.dispose);
  const tables = { identity: 'members', catalog: 'professionals', condo: 'condo_tickets' };
  for (const [service, db] of Object.entries(lab.databases)) {
    const { results } = await db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
    for (const [owner, table] of Object.entries(tables))
      assert.equal(
        results.some((r) => r.name === table),
        owner === service,
      );
  }
  const status = await fetch(lab.origin + '/api/status');
  assert.deepEqual(await status.json(), { ready: true, documents: true, ai: false });
});
test('Gateway ignora o papel enviado pelo navegador e revalida o acesso após revogação', async (t) => {
  const lab = await startLab();
  t.after(lab.dispose);
  const headers = {
    'x-actor': encodeURIComponent(JSON.stringify({ id: 'owner', role: 'admin', manager: true })),
  };
  const get = (path) => fetch(lab.origin + '/api/' + path, { headers });
  assert.equal((await get('catalog')).status, 401);
  headers.cookie = await login(lab, lab.resident);
  assert.equal((await get('admin/export')).status, 403);
  const res = await get('condominio');
  assert.ok(res.headers.get('x-request-id'));
  assert.equal((await res.json()).owner, false);
  const admin = await login(lab, lab.admin);
  const revoke = await fetch(lab.origin + '/api/admin/revoke', {
    method: 'POST',
    headers: { origin: lab.origin, 'content-type': 'application/json', cookie: admin },
    body: JSON.stringify({ id: 'Lia' }),
  });
  assert.equal(revoke.status, 200);
  assert.equal((await get('catalog')).status, 401);
  assert.equal((await get('condominio')).status, 401);
});
test('Sem Catálogo, o Condomínio permanece disponível', async (t) => {
  const lab = await startLab({ offline: 'catalog' });
  t.after(lab.dispose);
  const headers = { cookie: await login(lab, lab.resident) };
  const get = (path) => fetch(lab.origin + '/api/' + path, { headers });
  assert.equal((await get('catalog')).status, 503);
  assert.equal((await get('condominio')).status, 200);
  assert.equal((await get('status')).status, 503);
});
test('Sem Identidade, nenhum serviço entrega dados mesmo com cabeçalho de administrador', async (t) => {
  const lab = await startLab({ offline: 'identity' });
  t.after(lab.dispose);
  for (const path of ['catalog', 'condominio', 'admin/export']) {
    const res = await fetch(lab.origin + '/api/' + path, {
      headers: {
        'x-actor': encodeURIComponent(JSON.stringify({ id: 'owner', role: 'admin', manager: true })),
      },
    });
    assert.equal(res.status, 503);
    assert.deepEqual(Object.keys(await res.json()), ['error']);
  }
});
test('Faturas rejeitam PDF inválido, envio por morador, duplicação e remoção indevida', async (t) => {
  const lab = await startLab();
  t.after(lab.dispose);
  const admin = await login(lab, lab.admin),
    resident = await login(lab, lab.resident);
  const path = lab.origin + '/api/faturas';
  function send(cookie, content, recipient = 'Lia') {
    const body = new FormData();
    body.set('recipient', recipient);
    body.set('period', '2026-10');
    body.set('pdf', new Blob([content], { type: 'application/pdf' }), 'teste.pdf');
    return fetch(path, { method: 'POST', headers: { cookie, origin: lab.origin }, body });
  }
  const stub = '%PDF-1.4\n%%EOF';
  assert.equal((await send(resident, stub)).status, 403);
  assert.equal((await send(admin, 'não é pdf')).status, 400);
  assert.equal((await send(admin, stub, 'owner')).status, 409);
  const first = await send(admin, stub);
  assert.equal(first.status, 201);
  const { id } = await first.json();
  assert.equal((await send(admin, stub)).status, 409);
  const deletion = await fetch(path, {
    method: 'POST',
    headers: { cookie: resident, origin: lab.origin, 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'remove', recipient: 'Lia', id }),
  });
  assert.equal(deletion.status, 403);
  const list = await fetch(path + '?recipient=Lia', {
    headers: { cookie: await login(lab, lab.other) },
  });
  assert.deepEqual(await list.json(), { invoices: [] });
});
