import { build } from 'esbuild';
const names = ['gateway', 'identity', 'catalog', 'condo'];
const selected = process.argv.slice(2);
if (selected.some((n) => !names.includes(n))) throw Error(names.join(', '));
await build({
  entryPoints: (selected.length ? selected : names).map((n) => 'micro/' + n + '.ts'),
  outdir: '.worker-build/services',
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  logLevel: 'info',
});
