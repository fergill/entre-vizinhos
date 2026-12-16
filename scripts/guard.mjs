import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, readdirSync, lstatSync } from 'node:fs';
// A source ZIP has no Git metadata. Check the same sources, excluding generated directories.
function unpackedFiles(path = '') {
  const generated = new Set([
    'node_modules',
    'dist',
    '.wrangler',
    '.local-state',
    '.worker-build',
    'pages-upload',
    'coverage',
    'test-results',
    'playwright-report',
    'public/leitor',
    'src/models/schema.generated.json',
  ]);
  return readdirSync(path || '.', { withFileTypes: true }).flatMap((entry) => {
    const next = path ? path + '/' + entry.name : entry.name;
    if (generated.has(next) || generated.has(entry.name)) return [];
    return entry.isDirectory() ? unpackedFiles(next) : [next];
  });
}
const files = existsSync('.git')
  ? execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
      encoding: 'utf8',
    })
      .split('\0')
      .filter(Boolean)
  : unpackedFiles();
const blocked = [];
for (const path of files) {
  if (!existsSync(path)) continue;
  if (lstatSync(path).isSymbolicLink()) {
    blocked.push(path);
    continue;
  }
  if (
    /(^|\/)(?:\.env|\.dev.vars|imported-catalog|private\/|secrets\/|uploads\/|backups?\/)|\.(?:pdf|pem|pfx|vcf|sqlite\d*|zip|csv|db|txt|key)$/i.test(
      path,
    ) ||
    (/\.sql$/i.test(path) &&
      !path.startsWith('migrations/') &&
      !/^micro\/(identity|catalog|condo)\.sql$/.test(path))
  ) {
    blocked.push(path);
    continue;
  }
  if (path === 'package-lock.json') {
    const lock = JSON.parse(readFileSync(path, 'utf8'));
    for (const item of Object.values(lock.packages)) {
      if (item.resolved && !item.resolved.startsWith('https://registry.npmjs.org/')) {
        blocked.push(path);
        break;
      }
    }
    continue;
  }
  if (path === 'src/shared/public-key.json') {
    const key = JSON.parse(readFileSync(path, 'utf8'));
    if (!Object.keys(key).length) continue;
    if (
      key.kty !== 'EC' ||
      key.crv !== 'P-256' ||
      !key.x ||
      !key.y ||
      Object.keys(key).some((k) => !['kty', 'crv', 'x', 'y'].includes(k))
    )
      blocked.push(path);
  }
  const contents = readFileSync(path, 'utf8');
  if (
    /\bev_[a-zA-Z0-9_-]{43}\b|\b55[1-9]\d9\d{8}\b|-----BEGIN [^-]+PRIVATE KEY-----|\b(?:ghp_|github_pat_)[a-zA-Z0-9_]{20,}|\b[A-Z0-9._%+-]+@(gmail|hotmail|outlook)\.com\b|\bADMIN_KEY_HASH=\w{64}|\b(?:[0-9]{2}\/){2}[0-9]{4}, [0-9]{2}:[0-9]{2} - /i.test(
      contents,
    )
  )
    blocked.push(path);
}
if (!files.length) throw Error('Não encontrei arquivos para conferir.');
if (blocked.length) throw Error('Confira arquivos potencialmente privados: ' + blocked.join(', '));
console.log('Revisão de privacidade concluída em ' + files.length + ' arquivos.');
