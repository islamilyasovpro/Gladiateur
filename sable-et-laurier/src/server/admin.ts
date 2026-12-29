/**
 * Modération en ligne de commande, à lancer là où tourne le serveur :
 *   npm run admin -- voir <compte ou id>
 *   npm run admin -- suspendre|bannir|retablir <compte ou id> [raison]
 */
import { openDb } from './db';
import { audit } from './store';

const [action, who, ...reason] = process.argv.slice(2);
const statuses: Record<string, string> = { suspendre: 'suspended', bannir: 'banned', retablir: 'active' };
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL est obligatoire.');
if (!who || (action !== 'voir' && !statuses[action ?? ''])) throw new Error('Usage : admin voir|suspendre|bannir|retablir <compte ou id> [raison]');

const db = await openDb(process.env.DATABASE_URL);
try {
  const { rows } = await db.query<{ id: string }>('SELECT p.id, p.username, p.status, p.status_reason, p.created_at, p.last_seen_at, g.name, g.level, g.gold FROM players p LEFT JOIN gladiators g ON g.player_id = p.id WHERE p.username = $1 OR p.id::text = $1', [who.toLowerCase()]);
  const player = rows[0];
  if (!player) throw new Error('Joueur introuvable.');
  if (action === 'voir') {
    console.log(player);
    console.table((await db.query('SELECT created_at, kind, gold, data::text FROM audit_log WHERE player_id = $1 ORDER BY id DESC LIMIT 25', [player.id])).rows);
  } else {
    await db.transaction(async (sql) => {
      await sql.query('UPDATE players SET status = $2, status_reason = $3 WHERE id = $1', [player.id, statuses[action!], reason.join(' ') || null]);
      if (action !== 'retablir') await sql.query('DELETE FROM sessions WHERE player_id = $1', [player.id]);
      await audit(sql, player.id, `moderation_${action}`, { reason: reason.join(' ') });
    });
    console.log(`${who} : ${statuses[action!]}`);
  }
} finally { await db.close(); }
