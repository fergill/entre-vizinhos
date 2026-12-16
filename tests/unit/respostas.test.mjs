import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const compiled = await build({
  entryPoints: ['src/services/knowledge.ts'],
  format: 'esm',
  bundle: true,
  write: false,
  platform: 'neutral',
});
const { grounded } = await import(
  'data:text/javascript;base64,' + Buffer.from(compiled.outputFiles[0].contents).toString('base64')
);
const quote = 'O aviso prévio é de 30 dias.';
const sources = [{ page: 7, text: quote, company: 'Teste', document: '123', title: 'Teste' }];
const valid = { resposta: 'O prazo é de 30 dias.', trecho: quote, fonte: 1 };
test('AI citation validator retains the literal source and page', () => {
  assert.equal(grounded(JSON.stringify(valid), sources).sources[0].page, 7);
});
test('AI citation validator rejects spurious numbers, wrong sources, missing quotes and links', () => {
  for (const delta of [
    { fonte: 2 },
    { trecho: 'A vigência é de quatro anos.' },
    { resposta: 'O prazo é de 90 dias.' },
    { resposta: 'Leia https://example.com' },
  ]) {
    assert.equal(grounded(JSON.stringify({ ...valid, ...delta }), sources), null);
  }
  assert.equal(grounded('{}', sources), null);
});
