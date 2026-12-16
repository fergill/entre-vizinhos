import { readFileSync, readdirSync } from 'node:fs';
import { strict as assert } from 'node:assert';
for (const dir of ['dist', 'demo/dist']) {
  const bundle = readdirSync(dir + '/assets')
    .filter((f) => f.endsWith('.js'))
    .map((f) => readFileSync(dir + '/assets/' + f, 'utf8'))
    .join('');
  assert.ok(bundle.length > 20000);
  assert.ok(
    !/ADMIN_KEY_HASH|INSERT INTO members|\bev_[a-zA-Z0-9_-]{43}\b|\b55[1-9]\d9\d{8}\b/.test(bundle),
  );
  if (dir === 'demo/dist') {
    assert.match(bundle, /Dados fictícios/);
    assert.doesNotMatch(bundle, /api\/auth\/login|api\/admin\/invite/);
  } else {
    assert.match(bundle, /api\/auth\/login/);
    assert.doesNotMatch(bundle, /Página de demonstração|Jardim Exemplo/);
  }
}
const backend = readFileSync('.worker-build/index.js', 'utf8');
assert.match(backend, /imported_directory/);
assert.doesNotMatch(
  backend,
  /PORTAL_SIGNING_KEY|PORTAL_OWNER|-----BEGIN [^-]+PRIVATE KEY-----|\bev_[a-zA-Z0-9_-]{43}\b|\b55[1-9]\d9\d{8}\b/,
);
console.log('Os dois pacotes foram compilados e conferidos separadamente.');
