import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import ts from 'typescript';
import { build } from 'esbuild';
test('A01 · dependências de faturas apontam para dentro', async () => {
  for (const layer of ['domain', 'application']) {
    const root = resolve('src/billing', layer);
    const allowed = layer === 'domain' ? [root] : [root, resolve('src/billing/domain')];
    for (const file of await readdir(root, { recursive: true })) {
      if (!file.endsWith('.ts')) continue;
      const path = resolve(root, file);
      const source = await readFile(path, 'utf8');
      for (const { fileName } of ts.preProcessFile(source, true, true).importedFiles) {
        const target = resolve(dirname(path), fileName);
        assert.ok(
          fileName.startsWith('.') && allowed.some((dir) => target.startsWith(dir + sep)),
          path + ' importa ' + fileName,
        );
      }
      assert.doesNotMatch(
        source,
        /\b(D1Database|KVNamespace|Request|Response|fetch|window|document)\b/,
      );
    }
  }
});
test('A02 · cada Worker compila sem carregar os controladores de outro serviço', async () => {
  const expected = {
    identity: ['admin', 'invoices', 'login'],
    catalog: ['catalog', 'export'],
    condo: ['condominium', 'documents'],
    gateway: [],
  };
  for (const [worker, controllers] of Object.entries(expected)) {
    const { metafile } = await build({
      entryPoints: ['micro/' + worker + '.ts'],
      platform: 'neutral',
      format: 'esm',
      bundle: true,
      metafile: true,
      write: false,
    });
    const actual = Object.keys(metafile.inputs)
      .filter((k) => k.startsWith('src/controllers/'))
      .map((k) => k.split('/').pop().replace(/\.ts$/, ''))
      .sort();
    assert.deepEqual(actual, controllers, worker);
  }
});

test('A03 · controlador de faturas não importa o adaptador D1', async () => {
  const source = await readFile('src/controllers/invoices.ts', 'utf8');
  const imports = ts.preProcessFile(source, true, true).importedFiles.map((i) => i.fileName);
  assert.ok(imports.every((name) => !name.includes('/adapters/') && !name.includes('composition')));
  assert.doesNotMatch(source, /\b(?:D1Database|d1Invoices|env\.DB)\b/);
});
