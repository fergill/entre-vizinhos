import test from 'node:test';
import assert from 'node:assert/strict';
import { Miniflare } from 'miniflare';
import { randomBytes, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { startLab } from '../../micro/lab.mjs';
import { assertPreserved, seedExamples } from '../integration/fixture.mjs';

async function mvc() {
  const admin = randomBytes(32).toString('base64url');
  const code = 'ev_' + admin;
  const mf = new Miniflare({
    host: '127.0.0.1',
    port: 0,
    modules: true,
    scriptPath: '.worker-build/index.js',
    compatibilityDate: '2026-05-15',
    d1Databases: { DB: 'regression' },
    kvNamespaces: { FILES: 'docs' },
    bindings: { ADMIN_KEY_HASH: createHash('sha256').update(code).digest('hex') },
    serviceBindings: { ASSETS: () => new Response('') },
  });
  try {
    const origin = (await mf.ready).origin,
      db = await mf.getD1Database('DB');
    for (const sql of JSON.parse(await readFile('src/models/schema.generated.json', 'utf8')))
      await db.prepare(sql).run();
    await seedExamples(db);
    return { origin, admin: code, dispose: () => mf.dispose() };
  } catch (e) {
    await mf.dispose();
    throw e;
  }
}
for (const [architecture, start] of [
  ['MVC', mvc],
  ['Microsserviços', startLab],
]) {
  function scenario(name, run) {
    test(architecture + ' · ' + name, async (t) => {
      const lab = await start();
      t.after(lab.dispose);
      const call = (path, cookie = '', data) =>
        fetch(lab.origin + '/api/' + path, {
          method: data ? 'POST' : 'GET',
          headers: {
            cookie,
            origin: lab.origin,
            ...(data && !(data instanceof FormData) ? { 'content-type': 'application/json' } : {}),
          },
          body: data instanceof FormData ? data : JSON.stringify(data),
        });
      async function json(path, cookie, data, status = 200) {
        const r = await call(path, cookie, data);
        assert.equal(r.status, status, path);
        return r.json();
      }
      async function login(code) {
        const r = await call('auth/login', '', { code });
        assert.equal(r.status, 200);
        return r.headers.get('set-cookie').split(';')[0];
      }
      const admin = await login(lab.admin);
      async function invite(name) {
        const { id, code } = await json('admin/invite', admin, { name }, 201);
        return { id, cookie: await login(code) };
      }
      const a = await invite('Ana'),
        b = await invite('Beatriz');
      const bill = () => {
        const f = new FormData();
        f.set('recipient', a.id);
        f.set('period', '2026-09');
        f.set(
          'pdf',
          new Blob(['%PDF-1.4\nprivate-example\n%%EOF'], { type: 'application/pdf' }),
          'teste.pdf',
        );
        return f;
      };
      await run({ a, b, json, call, admin, bill, invite });
    });
  }
  scenario(
    'R01 · catálogo mantém as 118 indicações, 92 relatos e a divulgação veterinária',
    async ({ a, json }) => {
      const { professionals: all } = await json('catalog', a.cookie);
      assertPreserved(all);
      await json(
        'catalog',
        a.cookie,
        {
          kind: 'professional',
          name: 'Novo perfil',
          category: 'Pisos',
          specialty: 'Instalação',
          phone: '00' + '987654321',
          contactConsent: true,
        },
        201,
      );
      const expanded = (await json('catalog', a.cookie)).professionals;
      assert.equal(expanded.length, all.length + 1);
      assertPreserved(expanded);
      assert.equal(all.find((p) => p.id === 'vet-ficticia').history[0].kind, 'divulgacao');
    },
  );
  scenario(
    'R02 · resolver congela o tempo, reabrir preserva o acumulado e rejeita resposta obsoleta',
    async ({ a, b, json, call, admin }) => {
      const { id } = await json(
        'condominio',
        a.cookie,
        {
          action: 'createTicket',
          category: 'Manutenção',
          subject: 'Porta',
          location: 'Hall',
          description: 'Não fecha',
        },
        201,
      );
      const path = 'condominio?ticket=' + id;
      assert.equal((await call(path, b.cookie)).status, 404);
      const reply = {
        action: 'reply',
        id,
        revision: 1,
        status: 'resolvido',
        message: 'Conserto feito',
      };
      await json('condominio', admin, reply);
      const { ticket } = await json(path, a.cookie);
      assert.equal(ticket.running_since, null);
      assert.ok(ticket.elapsed_ms >= 0);
      assert.equal((await call('condominio', admin, reply)).status, 409);
      await json('condominio', a.cookie, {
        ...reply,
        revision: 2,
        status: 'aberto',
        message: 'Voltou a falhar',
      });
      const after = await json(path, a.cookie);
      assert.equal(after.messages.length, 2);
      assert.equal(after.ticket.elapsed_ms, ticket.elapsed_ms);
      assert.ok(after.ticket.running_since);
    },
  );
  scenario(
    'R03 · dois envios simultâneos geram uma única fatura',
    async ({ a, json, call, admin, bill }) => {
      const responses = await Promise.all([
        call('faturas', admin, bill()),
        call('faturas', admin, bill()),
      ]);
      assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
      const rows = (await json('faturas', a.cookie)).invoices;
      assert.equal(rows.length, 1);
      assert.equal(
        responses.find((r) => r.status === 201).headers.get('location'),
        '/api/faturas?id=' + rows[0].id,
      );
    },
  );
  scenario(
    'R04 · gestor de chamados não herda acesso a PDFs nem pode removê-los',
    async ({ a, b, json, call, admin, bill }) => {
      await json('faturas', admin, bill(), 201);
      await json('admin/manager', admin, { id: b.id, manager: true });
      assert.equal((await json('session', b.cookie)).user.manager, true);
      const { id } = (await json('faturas', a.cookie)).invoices[0];
      assert.ok(id);
      const path = 'faturas?id=' + id;
      assert.equal((await call(path, b.cookie)).status, 404);
      assert.equal(
        (await call('faturas', b.cookie, { action: 'remove', id, recipient: a.id })).status,
        403,
      );
      assert.equal((await call(path, admin)).status, 200);
      const file = await call(path, a.cookie);
      assert.equal(file.status, 200);
      assert.match(file.headers.get('cache-control'), /no-store/);
      assert.equal(await file.text(), '%PDF-1.4\nprivate-example\n%%EOF');
      assert.ok(!JSON.stringify(await json('admin/export', admin)).includes(id));
    },
  );
  scenario(
    'R05 · revogação invalida links antigos e uma nova conta com o mesmo nome nasce vazia',
    async ({ a, json, call, admin, bill, invite }) => {
      await json('faturas', admin, bill(), 201);
      const { id } = (await json('faturas', a.cookie)).invoices[0];
      assert.ok(id);
      await json('admin/revoke', admin, { id: a.id });
      assert.equal((await call('faturas?id=' + id, a.cookie)).status, 401);
      const next = await invite('Ana');
      assert.deepEqual((await json('faturas', next.cookie)).invoices, []);
      assert.equal((await call('faturas?id=' + id, next.cookie)).status, 404);
    },
  );
}
