/** Lance le serveur (rechargé à chaque changement) et l'interface. Aucune base à installer : PGlite écrit dans data/dev. */
import { spawn } from 'node:child_process';

const bin = (name) => new URL(`../node_modules/.bin/${name}${process.platform === 'win32' ? '.cmd' : ''}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const start = (cmd, args) => spawn(bin(cmd), args, { stdio: 'inherit', shell: process.platform === 'win32' });
const children = [start('tsx', ['watch', '--clear-screen=false', 'src/server/main.ts']), start('vite', [])];
const stop = () => { for (const c of children) c.kill(); };
for (const c of children) c.on('exit', (code) => { stop(); process.exitCode ??= code ?? 0; });
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
