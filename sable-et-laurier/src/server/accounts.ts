import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { RuleError } from '../shared/rules';
import type { Db, Sql } from './db';
import { audit } from './store';

const SESSION_DAYS = 90;
const COST = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const derive = (password: string, salt: Buffer) => new Promise<Buffer>((ok, ko) => scrypt(password.normalize('NFKC'), salt, 32, COST, (e, k) => (e ? ko(e) : ok(k))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('base64')}$${(await derive(password, salt)).toString('base64')}`;
}
export async function checkPassword(password: string, stored: string) {
  const [, salt, key] = stored.split('$');
  return timingSafeEqual(await derive(password, Buffer.from(salt!, 'base64')), Buffer.from(key!, 'base64'));
}
/** Comparé quand le compte n'existe pas, pour que la réponse prenne le même temps. */
const decoy = hashPassword(randomBytes(12).toString('hex'));

export interface Player { id: string; username: string | null; status: 'active' | 'suspended' | 'banned' }
const tokenHash = (token: string) => createHash('sha256').update(token).digest();

export function createAccounts(db: Db) {
  async function openSession(sql: Sql, playerId: string) {
    const token = randomBytes(32).toString('base64url');
    await sql.query(`INSERT INTO sessions (token_hash, player_id, expires_at) VALUES ($1, $2, now() + interval '${SESSION_DAYS} days')`, [tokenHash(token), playerId]);
    return token;
  }
  return {
    sessionSeconds: SESSION_DAYS * 86400,
    async fromToken(token: string | undefined): Promise<Player | null> {
      if (!token) return null;
      const { rows } = await db.query<Player & { stale: boolean }>(
        `SELECT p.id, p.username, p.status, p.last_seen_at < now() - interval '1 hour' AS stale FROM sessions s JOIN players p ON p.id = s.player_id WHERE s.token_hash = $1 AND s.expires_at > now()`, [tokenHash(token)]);
      const p = rows[0];
      if (!p) return null;
      if (p.stale) await db.query('UPDATE players SET last_seen_at = now() WHERE id = $1', [p.id]);
      return { id: p.id, username: p.username, status: p.status };
    },
    guest: () => db.transaction(async (sql) => {
      const id = randomUUID();
      await sql.query('INSERT INTO players (id) VALUES ($1)', [id]);
      return openSession(sql, id);
    }),
    /** Transforme l'invité en compte protégé. Les autres sessions de ce joueur sont fermées. */
    async protect(playerId: string, username: string, password: string) {
      const hash = await hashPassword(password);
      try {
        return await db.transaction(async (sql) => {
          const { rows } = await sql.query('UPDATE players SET username = $2, password_hash = $3 WHERE id = $1 AND username IS NULL RETURNING id', [playerId, username, hash]);
          if (!rows.length) throw new RuleError('compte_deja_protege');
          await sql.query('DELETE FROM sessions WHERE player_id = $1', [playerId]);
          await audit(sql, playerId, 'compte_cree');
          return openSession(sql, playerId);
        });
      } catch (e) {
        if ((e as { code?: string }).code === '23505') throw new RuleError('nom_deja_pris');
        throw e;
      }
    },
    async login(username: string, password: string) {
      const { rows } = await db.query<{ id: string; password_hash: string }>('SELECT id, password_hash FROM players WHERE username = $1', [username]);
      const ok = await checkPassword(password, rows[0]?.password_hash ?? (await decoy));
      if (!rows[0] || !ok) throw new RuleError('identifiants_invalides');
      const id = rows[0].id;
      return db.transaction(async (sql) => { await audit(sql, id, 'connexion'); return openSession(sql, id); });
    },
    async logout(token: string) { await db.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash(token)]); },
    /** Efface tout ce qui se rapporte au joueur, et son nom dans l'historique des autres. */
    remove: (playerId: string) => db.transaction(async (sql) => {
      const anonymous = JSON.stringify('Gladiateur parti');
      await sql.query(`UPDATE fights SET input = jsonb_set(input, '{fighters,1,name}', $2::jsonb) WHERE rival_id = (SELECT id FROM gladiators WHERE player_id = $1)`, [playerId, anonymous]);
      await sql.query(
        `UPDATE gladiators g SET offers = (SELECT coalesce(jsonb_agg(CASE WHEN o->>'rivalId' = r.id::text THEN jsonb_set(o, '{fighter,name}', $2::jsonb) ELSE o END), '[]') FROM jsonb_array_elements(g.offers) o)
         FROM gladiators r WHERE r.player_id = $1 AND g.offers @> jsonb_build_array(jsonb_build_object('rivalId', r.id::text))`, [playerId, anonymous]);
      await sql.query('DELETE FROM players WHERE id = $1', [playerId]);
    }),
    async cleanup() {
      await db.query('DELETE FROM sessions WHERE expires_at < now()');
      await db.query(`DELETE FROM players p WHERE username IS NULL AND (last_seen_at < now() - interval '120 days' OR (last_seen_at < now() - interval '2 days' AND NOT EXISTS (SELECT 1 FROM gladiators g WHERE g.player_id = p.id)))`);
    },
  };
}
