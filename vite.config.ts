import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
export default defineConfig(({ mode }) => {
  const demo = mode === 'visita';
  const views = resolve(demo ? 'demo/views' : 'src/views');
  return {
    root: demo ? 'demo' : '.',
    plugins: [react()],
    resolve: {
      alias: {
        '@catalog': resolve(views, 'Catalog.tsx'),
        '@documents': resolve(views, 'Documents.tsx'),
      },
    },
    build: { outDir: 'dist', sourcemap: false },
  };
});
