import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** `--mode demo` produit une page unique sans serveur : même jeu, sauvegarde dans le navigateur. */
export default defineConfig(({ mode }) => {
  const demo = mode === 'demo';
  return {
    root: 'src/client',
    plugins: [react(), ...(demo ? [viteSingleFile()] : [])],
    define: { __DEMO__: JSON.stringify(demo) },
    build: { outDir: demo ? '../../dist/demo' : '../../dist/client', emptyOutDir: true, assetsInlineLimit: demo ? 1e8 : 4096 },
    server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:3000' } },
    test: { root: '.', include: ['tests/**/*.test.ts'], testTimeout: 30_000 },
  };
});
