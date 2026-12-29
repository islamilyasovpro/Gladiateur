import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildApp } from './app';
import { migrate, openDb } from './db';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const production = process.env.NODE_ENV === 'production';
const target = process.env.DATABASE_URL ?? (production ? '' : 'data/dev');
if (!target) throw new Error('DATABASE_URL est obligatoire en production.');

const db = await openDb(target);
const applied = await migrate(db, here('./migrations'));
if (applied.length) console.log('Migrations appliquées :', applied.join(', '));

const staticDir = here('../client');
const { app, accounts } = await buildApp({
  db, logger: true,
  staticDir: existsSync(`${staticDir}/index.html`) && production ? staticDir : undefined,
  // En production derrière HTTPS. COOKIE_INSECURE=1 permet d'essayer la version construite en local.
  secureCookies: production && process.env.COOKIE_INSECURE !== '1',
  trustProxy: process.env.TRUST_PROXY === '1',
});
await accounts.cleanup();
const timer = setInterval(() => accounts.cleanup().catch((e) => app.log.error(e)), 6 * 3600_000);

await app.listen({ port: Number(process.env.PORT ?? 3000), host: process.env.HOST ?? (production ? '0.0.0.0' : '127.0.0.1') });
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => { clearInterval(timer); await app.close(); await db.close(); process.exit(0); });
}
