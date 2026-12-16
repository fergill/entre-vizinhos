import test from 'node:test';
import assert from 'node:assert/strict';
import { synthetic, assertPreserved } from '../integration/fixture.mjs';
test('Preservação deteta substituição com a mesma contagem', () => {
  const rows = structuredClone(synthetic);
  rows[0].id = 'other';
  assert.throws(() => assertPreserved(rows), /Missing profile/);
});
test('Preservação deteta perda de um relato mesmo com reposição', () => {
  const rows = structuredClone(synthetic);
  rows[1].history[1].text = 'changed';
  assert.throws(() => assertPreserved(rows), assert.AssertionError);
});
