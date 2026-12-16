import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { Miniflare } from 'miniflare';

const bundled = await build({
  entryPoints: ['src/services/knowledge.ts'],
  bundle: true,
  platform: 'neutral',
  write: false,
  format: 'esm',
});
const { ask } = await import(
  'data:text/javascript;base64,' + Buffer.from(bundled.outputFiles[0].contents).toString('base64')
);
const quote = 'O aviso prévio para rescisão é de 30 dias.';
const privateQuote = 'O aviso prévio para rescisão desta equipe é de 75 dias.';
const profile = { role: 'resident', name: 'Exemplo', id: 'r1', manager: 0 };
const prompt = 'Qual é o prazo de aviso prévio para rescisão?';
let mf, db;
before(async () => {
  mf = new Miniflare({
    modules: true,
    script: 'export default {fetch(){return new Response()}}',
    compatibilityDate: '2026-05-15',
    d1Databases: { DB: 'fake-contracts' },
  });
  db = await mf.getD1Database('DB');
  for (const statement of JSON.parse(readFileSync('src/models/schema.generated.json', 'utf8')))
    await db.prepare(statement).run();
  const sql =
    "INSERT INTO condo_documents(id,title,pages,size_bytes,shared,created_by,created_at) VALUES(?,?,7,256,?,'admin','2026-01-10')";
  for (const [id, shared, title, text] of [
    ['public', 1, 'Regra ilustrativa', quote],
    ['hidden', 0, 'Documento reservado', privateQuote],
  ]) {
    await db.prepare(sql).bind(id, title, shared).run();
    await db
      .prepare('INSERT INTO condo_pages(doc,page_number,content) VALUES(?,7,?)')
      .bind(id, text)
      .run();
  }
});
after(async () => mf?.dispose());
test('AI receives only authorized passages and a question, with the answer tied to the PDF page', async () => {
  const seen = [];
  const AI = {
    async run(model, request) {
      seen.push({ model, data: JSON.parse(request.messages[1].content) });
      return { response: JSON.stringify({ fonte: 1, trecho: quote, resposta: 'São 30 dias.' }) };
    },
  };
  const a = await ask({ DB: db, AI }, profile, prompt, null, null, true, false);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].data.pergunta, prompt);
  assert.equal(seen[0].data.fragmentos.length, 1);
  assert.ok(!JSON.stringify(seen).includes('75 dias'));
  assert.equal(a.mode, 'ai');
  assert.equal(a.summary, 'São 30 dias.');
  assert.equal(a.sources[0].page, 7);
  assert.equal(a.sources[0].document, 'public');
  const forbidden = await ask({ DB: db, AI }, profile, prompt, null, 'hidden', true, false);
  assert.equal(forbidden.mode, 'empty');
  assert.equal(seen.length, 1);
});
test('ordinary search never calls AI, and permissions apply to both search modes', async () => {
  let calls = 0;
  const env = {
    DB: db,
    AI: {
      async run() {
        calls++;
        return { response: '{}' };
      },
    },
  };
  const denied = await ask(env, profile, prompt, null, 'hidden', false, false);
  assert.equal(denied.sources.length, 0);
  const yes = await ask(env, { ...profile, manager: 1 }, prompt, null, 'hidden', false, false);
  assert.equal(yes.mode, 'search');
  assert.equal(yes.sources[0].text, privateQuote);
  assert.equal(calls, 0);
});
test('search preserves excerpts if the model is offline or returns unsupported numbers', async () => {
  for (const [mode, AI] of [
    ['offline', undefined],
    [
      'offline',
      {
        run: async () => {
          throw Error('unavailable');
        },
      },
    ],
    [
      'unsupported',
      {
        run: async () => ({
          response: JSON.stringify({ fonte: 1, trecho: quote, resposta: 'São 90 dias.' }),
        }),
      },
    ],
  ]) {
    const a = await ask({ DB: db, AI }, profile, prompt, null, null, true, false);
    assert.equal(a.mode, mode);
    assert.equal(a.summary, '');
    assert.equal(a.sources[0].text, quote);
  }
});
test('the daily quota blocks further model calls while keeping the sources visible', async () => {
  const today = new Date().toISOString().slice(0, 10);
  await db.prepare("INSERT INTO ai_usage(day,actor,total) VALUES(?,'at-limit',12)").bind(today).run();
  let count = 0;
  const a = await ask(
    {
      DB: db,
      AI: {
        async run() {
          count++;
        },
      },
    },
    { ...profile, id: 'at-limit' },
    prompt,
    null,
    null,
    true,
    false,
  );
  assert.equal(count, 0);
  assert.equal(a.mode, 'quota');
  assert.equal(a.sources[0].page, 7);
});
