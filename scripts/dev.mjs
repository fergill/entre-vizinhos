import { spawn } from 'node:child_process';
const args = process.argv.slice(2);
const get = (flag, fallback) => {
  const inline = args.find((s) => s.startsWith(flag + '='));
  if (inline) return inline.slice(flag.length + 1);
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('-') ? args[i + 1] : fallback;
};
const build = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'build'], { stdio: 'inherit' });
await new Promise((resolve, reject) => {
  build.on('error', reject);
  build.on('exit', (code) => (code === 0 ? resolve() : reject(Error('Falha ao compilar.'))));
});
const child = spawn(
  process.execPath,
  [
    'node_modules/wrangler/bin/wrangler.js',
    'dev',
    '--ip',
    get('--host', '127.0.0.1'),
    '--port',
    get('--port', '4173'),
    '--persist-to',
    '.local-state',
  ],
  { stdio: 'inherit', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } },
);
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('exit', (code) => {
  process.exitCode = code || 0;
});
