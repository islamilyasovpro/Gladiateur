import { cp } from 'node:fs/promises';
import { build } from 'esbuild';

const common = { bundle: true, platform: 'node', format: 'esm', target: 'node22', packages: 'external', sourcemap: true };
await build({ ...common, entryPoints: ['src/server/main.ts', 'src/server/admin.ts'], outdir: 'dist/server' });
await cp('src/server/migrations', 'dist/server/migrations', { recursive: true });
console.log('Serveur construit dans dist/server');
