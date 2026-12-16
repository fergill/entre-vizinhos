import test from 'node:test';
import assert from 'node:assert/strict';
import { invoiceUseCases } from '../../src/billing/application/invoices.ts';
import { maxBytes, validateInvoice } from '../../src/billing/domain/rules.ts';
const actor = { id: 'A', role: 'resident' },
  admin = { id: 'owner', role: 'admin' };
const data = {
  period: '2026-03',
  recipient: 'A',
  pdf: new TextEncoder().encode('%PDF-1.4\n%%EOF').buffer,
};
const use = (store) =>
  invoiceUseCases(
    store,
    () => 'id-fixo',
    () => '2026-03-01T00:00:00Z',
  );
test('Gestão de chamados não dá direito a emitir ou apagar faturas', async () => {
  const manager = { ...actor, manager: 1 };
  assert.deepEqual(await use({}).issue(manager, data), { error: 'forbidden' });
  assert.equal(await use({}).remove(manager, 'id', 'A'), false);
});
test('Conta comum só consulta seu próprio identificador', async () => {
  const service = use({ list: async (id) => [id], get: async (id, scope) => [id, scope] });
  assert.deepEqual(await service.list(actor, 'B'), ['A']);
  assert.deepEqual(await service.get(actor, 'ref'), ['ref', 'A']);
  assert.equal(await service.list(admin, null), null);
});
test('Relógio e identificador injetados geram registro reproduzível', async () => {
  const rows = [];
  const service = use({
    insert: async (row) => {
      rows.push(row);
      return true;
    },
  });
  assert.deepEqual(await service.issue(admin, data), { id: 'id-fixo' });
  assert.deepEqual(rows, [
    { ...data, id: 'id-fixo', issued_by: 'owner', issued_at: '2026-03-01T00:00:00Z' },
  ]);
});
test('Competência e tamanho são validados antes da persistência', () => {
  assert.equal(maxBytes,1048576);
  for (const period of ['2026-00', '2026-13', '2026-1', ''])
    assert.equal(validateInvoice('A', period, data.pdf), 'invalid-period');
  const pdf = new Uint8Array(maxBytes);
  pdf.set(new TextEncoder().encode('%PDF-1.4'));
  pdf.set(new TextEncoder().encode('%%EOF'), maxBytes - 5);
  assert.equal(validateInvoice('A', data.period, pdf.buffer), null);
  assert.equal(validateInvoice('A', data.period, new ArrayBuffer(maxBytes + 1)), 'too-large');
});
