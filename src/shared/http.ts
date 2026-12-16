export type Bindings = {
  DB: D1Database;
  FILES?: KVNamespace;
  AI?: { run: (model: string, inputs: any) => Promise<any> };
};
export type Viewer = { id: string; name: string; role: 'admin' | 'resident'; manager: number };
class Problem extends Error {
  constructor(
    public code: number,
    message: string,
  ) {
    super(message);
  }
}
function ensure(condition: unknown, code: number, message: string): asserts condition {
  if (!condition) throw new Problem(code, message);
}
const result = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'private, no-store, max-age=0',
      Vary: 'Cookie',
      'X-Content-Type-Options': 'nosniff',
    },
  });
function field(value: unknown, label: string, max: number, min = 1) {
  const clean = typeof value === 'string' ? value.trim() : '';
  ensure(
    clean.length >= min && clean.length <= max && !clean.includes('\0'),
    400,
    min > 1
      ? 'O campo “' + label + '” deve ter de ' + min + ' a ' + max + ' caracteres.'
      : 'Confira o campo “' + label + '”.',
  );
  return clean;
}
function date(value: unknown) {
  ensure(
    typeof value === 'string' &&
      /^[1-9]\d{3}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value,
    400,
    'Confira a data informada.',
  );
  return value;
}
function key(num: unknown) {
  ensure(typeof num === 'number' && Number.isSafeInteger(num) && num > 0, 400, 'Registro inválido.');
  return num;
}
function changed(rows: number) {
  ensure(rows === 1, 409, 'O registro mudou em outra sessão. Atualize a página e tente novamente.');
}
export { ensure, result, field, key, Problem, changed };

export { date };
