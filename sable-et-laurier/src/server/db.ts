import { readFile, readdir } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

/** Interface minimale commune à PostgreSQL et à PGlite (PostgreSQL embarqué, pour le développement). */
export interface Sql { query<R = Record<string, unknown>>(text: string, params?: unknown[]): Promise<{ rows: R[] }> }
export interface Db extends Sql {
  transaction<T>(run: (sql: Sql) => Promise<T>): Promise<T>;
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
}

async function openPostgres(url: string): Promise<Db> {
  const { Pool } = (await import('pg')).default;
  const pool = new Pool({ connectionString: url, max: Number(process.env.DB_POOL ?? 10) });
  pool.on('error', (e) => console.error('Connexion PostgreSQL perdue :', e.message));
  return {
    query: (text, params) => pool.query(text, params) as never,
    exec: async (sql) => { await pool.query(sql); },
    async transaction(run) {
      const client = await pool.connect();
      let failed: Error | undefined;
      try {
        await client.query('BEGIN');
        const out = await run({ query: (text, params) => client.query(text, params) as never });
        await client.query('COMMIT');
        return out;
      } catch (e) {
        await client.query('ROLLBACK').catch((r: Error) => { failed = r; });
        throw e;
      } finally {
        client.release(failed);
      }
    },
    close: () => pool.end(),
  };
}

async function openPglite(dir?: string): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  if (dir) mkdirSync(dirname(dir), { recursive: true });
  const pg = dir ? new PGlite(dir) : new PGlite();
  await pg.waitReady;
  return {
    query: (text, params) => pg.query(text, params) as never,
    exec: async (sql) => { await pg.exec(sql); },
    transaction: (run) => pg.transaction((tx) => run({ query: (text, params) => tx.query(text, params) as never })) as never,
    close: () => pg.close(),
  };
}

/** `memory` pour les tests, une URL postgres:// en production, sinon un dossier local. */
export async function openDb(target: string): Promise<Db> {
  if (target === 'memory') return openPglite();
  if (/^postgres(ql)?:/.test(target)) return openPostgres(target);
  return openPglite(target);
}

const LOCK = 727_001;
export async function migrate(db: Db, dir: string): Promise<string[]> {
  await db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  const done: string[] = [];
  for (const file of files) {
    const body = await readFile(`${dir}/${file}`, 'utf8');
    await db.transaction(async (sql) => {
      // Deux serveurs qui démarrent ensemble ne doivent pas appliquer deux fois la même migration.
      await sql.query('SELECT pg_advisory_xact_lock($1)', [LOCK]);
      const { rows } = await sql.query('SELECT 1 FROM schema_migrations WHERE name = $1', [file]);
      if (rows.length) return;
      for (const statement of body.split(/;\s*$/m)) if (statement.replace(/--.*$/gm, '').trim()) await sql.query(statement);
      await sql.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
      done.push(file);
    });
  }
  return done;
}
