import { mkdirSync, writeFileSync, readFileSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const mode = process.argv[2];
if (!['check', 'init', 'deploy', 'config'].includes(mode))
  throw Error('Use check, config, init ou deploy.');
const dry = mode === 'check';
const root = '.worker-build/' + (dry ? 'preview' : 'cloud');
const services = ['identity', 'catalog', 'condo'];
const ids = dry
  ? {
      identity: '00000000-0000-4000-8000-000000000001',
      catalog: '00000000-0000-4000-8000-000000000002',
      condo: '00000000-0000-4000-8000-000000000003',
      files: '0'.repeat(32),
    }
  : JSON.parse(readFileSync('.local-state/resources.json', 'utf8'));
if (
  !dry &&
  (!/^[a-f0-9]{32}$/i.test(ids.files) ||
    new Set(services.map((s) => ids[s])).size !== 3 ||
    services.some(
      (s) =>
        !/^([a-f0-9]{8})-([a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(ids[s]) ||
        ids[s].startsWith('00000000-0000-4000-8000-'),
    ))
)
  throw Error('Revise os identificadores dos três bancos e do KV.');
const prefix = 'ev-portal-micro-';
const wrangler = (args, file) =>
  execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', ...args, '--config', file], {
    stdio: 'inherit',
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
  });
mkdirSync(root, { recursive: true });
for (const name of [...services, 'gateway']) {
  const gateway = name === 'gateway';
  const cfg = {
    name: prefix + name,
    main: '../../micro/' + name + '.ts',
    compatibility_date: '2026-05-15',
    workers_dev: gateway,
    preview_urls: false,
    observability: { enabled: false },
  };
  if (gateway) {
    cfg.assets = {
      directory: '../../dist',
      binding: 'ASSETS',
      run_worker_first: ['/api/*'],
      not_found_handling: 'single-page-application',
    };
    cfg.services = services.map((s) => ({ binding: s.toUpperCase(), service: prefix + s }));
  } else {
    cfg.d1_databases = [
      { binding: 'DB', database_name: prefix + name, database_id: ids[name], migrations_dir: name },
    ];
    mkdirSync(root + '/' + name, { recursive: true });
    copyFileSync('micro/' + name + '.sql', root + '/' + name + '/0001_initial.sql');
    if (name === 'condo') cfg.kv_namespaces = [{ binding: 'FILES', id: ids.files }];
  }
  const file = root + '/' + name + '.json';
  writeFileSync(file, JSON.stringify(cfg, null, 2));
  if (mode === 'init' && !gateway) wrangler(['d1', 'migrations', 'apply', 'DB', '--remote'], file);
  if (dry || mode === 'deploy') wrangler(['deploy', ...(dry ? ['--dry-run'] : [])], file);
}
