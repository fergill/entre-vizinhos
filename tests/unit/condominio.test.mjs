import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import {
  parseMoney,
  contractStatus,
  totals,
  isLive,
  dayInSP,
  clock,
  elapsed,
} from '../../src/shared/condominio.ts';
const compiled = await build({
  entryPoints: ['src/services/tickets.ts'],
  format: 'esm',
  bundle: true,
  write: false,
  platform: 'neutral',
});
const { transition } = await import(
  'data:text/javascript;base64,' + Buffer.from(compiled.outputFiles[0].contents).toString('base64')
);

const today = '2026-12-16';
const contract = {
  start_date: today,
  end_date: today,
  archived: 0,
  employees: 3,
  monthly_cents: 129990,
};
const now = new Date('2026-12-16T12:15:00Z');
const ticket = { status: 'aberto', elapsed_ms: 60000, running_since: '2026-12-16T12:00:00Z' };

test('converte reais em centavos sem perder a parte decimal', () => {
  assert.equal(parseMoney('R$ 1.299,90'), 129990);
  assert.equal(parseMoney('0.01'), 1);
  assert.equal(parseMoney('0,5'), 50);
});
test('rejeita valores negativos, ambíguos ou acima do limite', () => {
  for (const invalid of ['-2', '1.2.3', '1,234', '1.000.000.000,00', ''])
    assert.equal(parseMoney(invalid), null);
});
test('considera o primeiro e o último dia de vigência', () => {
  assert.equal(contractStatus(contract, today), 'Vigente');
  assert.equal(contractStatus(contract, '2026-12-15'), 'Futuro');
  assert.equal(contractStatus(contract, '2026-12-17'), 'Encerrado');
});
test('soma apenas contratos vigentes e não arquivados', () => {
  const list = [
    contract,
    { ...contract, end_date: null },
    { ...contract, archived: 1 },
    { ...contract, start_date: '2027-01-01', end_date: null },
  ];
  assert.deepEqual(totals(list, today), { count: 2, employees: 6, cents: 259980 });
});
test('o mural usa a data de São Paulo na virada da meia-noite', () => {
  const notice = { expires: '2026-12-15', archived: 0 };
  assert.ok(isLive(notice, dayInSP(new Date('2026-12-16T02:59:59Z'))));
  assert.ok(!isLive(notice, dayInSP(new Date('2026-12-16T03:00:00Z'))));
  assert.ok(!isLive({ expires: null, archived: 1 }, today));
});
test('o relógio mantém os dias e não desconta tempo se a hora local atrasar', () => {
  assert.equal(clock(90061000), '1d 01:01:01');
  assert.equal(elapsed(ticket, Date.parse(ticket.running_since) - 5000), 60000);
});
test('o andamento não reinicia a contagem', () => {
  assert.deepEqual(transition(ticket, 'andamento', true, now), {
    status: 'andamento',
    accumulated: 60000,
    since: ticket.running_since,
  });
});
test('a resolução soma o intervalo aberto e para o relógio', () => {
  assert.deepEqual(transition(ticket, 'resolvido', true, now), {
    status: 'resolvido',
    accumulated: 960000,
    since: null,
  });
});
test('a reabertura pelo morador preserva o tempo acumulado', () => {
  const closed = { status: 'resolvido', running_since: null, elapsed_ms: 960000 };
  assert.deepEqual(transition(closed, 'aberto', false, now), {
    status: 'aberto',
    accumulated: 960000,
    since: now.toISOString(),
  });
});
test('bloqueia resolução pelo morador e status desconhecido', () => {
  assert.throws(() => transition(ticket, 'resolvido', false, now), { code: 403 });
  assert.throws(() => transition(ticket, 'inexistente', true, now), { code: 400 });
});
