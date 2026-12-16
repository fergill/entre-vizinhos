import { mkdir, cp, writeFile, rm } from 'node:fs/promises';
await rm('pages-upload', { recursive: true, force: true });
await mkdir('pages-upload', { recursive: true });
await cp('dist', 'pages-upload', { recursive: true });
await cp('.worker-build/index.js', 'pages-upload/_worker.js');
await writeFile(
  'pages-upload/_routes.json',
  JSON.stringify({ version: 1, include: ['/api/*'], exclude: [] }, null, 2),
);
console.log('Publicação Pages pronta: pages-upload/');
