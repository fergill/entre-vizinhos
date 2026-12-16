import assert from 'node:assert/strict';
export const fixturePhone = '55' + '00' + '9'.padEnd(9, '0');
const baseline = Array.from({ length: 118 }, (_, i) => ({
  id: i === 0 ? 'vet-ficticia' : 'demo-' + i,
  name: i === 0 ? 'Clínica de teste' : i === 1 ? 'Piso de teste' : 'Serviço fictício ' + i,
  category: i === 0 ? 'Pets e veterinária' : 'Pisos',
  specialty: 'Atendimento de teste',
  phone: String(Number(fixturePhone) + i),
  created_at: '2026-01-01T10:00:00Z',
  source: 'teste',
  reviews: [],
  history: Array.from({ length: i === 1 ? 3 : i < 90 ? 1 : 0 }, (_, j) => ({
    id: 'ref-' + i + '-' + j,
    kind: i === 0 ? 'divulgacao' : 'experiencia',
    service: 'Teste',
    author: 'Exemplo',
    date: '2026-01-01',
    text: 'Mensagem isolada para testes de privacidade',
  })),
}));
export const synthetic = structuredClone(baseline);
export function assertPreserved(rows) {
  const byId = new Map(rows.map((p) => [p.id, p]));
  assert.equal(byId.size, rows.length, 'Duplicate professional ID');
  for (const expected of baseline) {
    const current = byId.get(expected.id);
    assert.ok(current, 'Missing profile ' + expected.id);
    assert.equal(current.name, expected.name);
    assert.equal(current.phone, expected.phone);
    for (const story of expected.history) {
      assert.deepEqual(
        current.history.find((h) => h.id === story.id),
        story,
      );
    }
  }
}
export async function seedExamples(db) {
  await db
    .prepare('INSERT INTO imported_directory(id,payload,created_at) VALUES(1,?,?)')
    .bind(JSON.stringify(synthetic), new Date().toISOString())
    .run();
}
