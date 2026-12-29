import { summarize, type FightRecord, type FightSummary, type Store } from '../shared/game';
import { toSpec, type Gladiator, type Item, type Rival } from '../shared/rules';
import type { Db, Sql } from './db';

interface Row {
  id: string; name: string; style: string; origin: string; behavior: string; appearance: unknown; level: number; xp: number; gold: number; points: number;
  force: number; endurance: number; agilite: number; skills: string[]; pending_skills: string[]; equipped_item: string; wins: number; losses: number; offers: unknown;
}
const fromRow = (r: Row, items: Item[]) => ({
  id: r.id, name: r.name, style: r.style, origin: r.origin, behavior: r.behavior, appearance: r.appearance, level: r.level, xp: r.xp, gold: r.gold, points: r.points,
  stats: { force: r.force, endurance: r.endurance, agilite: r.agilite }, skills: r.skills, pendingSkills: r.pending_skills,
  items, equipped: r.equipped_item, wins: r.wins, losses: r.losses, offers: r.offers,
}) as Gladiator;

interface FightRow { id: string; created_at: Date; difficulty: string; rival_id: string | null; input: unknown; winner: number; duration_ms: number; digest: string; rewards: unknown }
const fightFromRow = (r: FightRow) => ({
  id: r.id, at: new Date(r.created_at).toISOString(), difficulty: r.difficulty, rivalId: r.rival_id,
  input: r.input, winner: r.winner, duration: r.duration_ms, digest: r.digest, rewards: r.rewards,
}) as FightRecord;

const loadItems = async (sql: Sql, id: string) =>
  (await sql.query<Item>('SELECT id, weapon FROM items WHERE gladiator_id = $1 ORDER BY position', [id])).rows;

export async function audit(sql: Sql, playerId: string, kind: string, data: Record<string, unknown> = {}, gold = 0) {
  await sql.query('INSERT INTO audit_log (player_id, kind, gold, data) VALUES ($1, $2, $3, $4)', [playerId, kind, gold, JSON.stringify(data)]);
}

export function createStore(db: Db): Store {
  return {
    tx: (playerId, run) => db.transaction((sql) => run({
      async load() {
        const { rows } = await sql.query<Row>('SELECT * FROM gladiators WHERE player_id = $1 FOR UPDATE', [playerId]);
        return rows[0] ? fromRow(rows[0], await loadItems(sql, rows[0].id)) : null;
      },
      async save(g) {
        await sql.query(
          `INSERT INTO gladiators (id, player_id, name, style, origin, behavior, appearance, level, xp, gold, points, force, endurance, agilite, skills, pending_skills, equipped_item, wins, losses, offers)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
           ON CONFLICT (id) DO UPDATE SET behavior=$6, level=$8, xp=$9, gold=$10, points=$11, force=$12, endurance=$13, agilite=$14,
             skills=$15, pending_skills=$16, equipped_item=$17, wins=$18, losses=$19, offers=$20, updated_at=now()`,
          [g.id, playerId, g.name, g.style, g.origin, g.behavior, JSON.stringify(g.appearance), g.level, g.xp, g.gold, g.points,
            g.stats.force, g.stats.endurance, g.stats.agilite, g.skills, g.pendingSkills, g.equipped, g.wins, g.losses, JSON.stringify(g.offers)],
        );
        await sql.query('DELETE FROM items WHERE gladiator_id = $1 AND NOT (id = ANY($2::uuid[]))', [g.id, g.items.map((i) => i.id)]);
        for (const [position, i] of g.items.entries()) {
          await sql.query('INSERT INTO items (id, gladiator_id, weapon, position) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO UPDATE SET position = $4', [i.id, g.id, i.weapon, position]);
        }
      },
      async addFight(f, gladiatorId) {
        // Le rival a pu supprimer son compte entre-temps : dans ce cas on ne garde pas le lien.
        await sql.query(
          `INSERT INTO fights (id, gladiator_id, rival_id, difficulty, input, winner, duration_ms, digest, rewards, created_at)
           VALUES ($1,$2,(SELECT id FROM gladiators WHERE id = $3),$4,$5,$6,$7,$8,$9,$10)`,
          [f.id, gladiatorId, f.rivalId, f.difficulty, JSON.stringify(f.input), f.winner, f.duration, f.digest, JSON.stringify(f.rewards), f.at],
        );
      },
      async lastFightAt() {
        const { rows } = await sql.query<{ created_at: Date }>('SELECT f.created_at FROM fights f JOIN gladiators g ON g.id = f.gladiator_id WHERE g.player_id = $1 ORDER BY f.created_at DESC LIMIT 1', [playerId]);
        return rows[0] ? new Date(rows[0].created_at).getTime() : 0;
      },
      log: (kind, data, gold = 0) => audit(sql, playerId, kind, data, gold),
    })),
    async rivals(playerId, level) {
      const { rows } = await db.query<Row>(
        `SELECT g.* FROM gladiators g JOIN players p ON p.id = g.player_id
         WHERE g.player_id <> $1 AND p.status = 'active' AND g.level BETWEEN $2 AND $3 ORDER BY g.updated_at DESC LIMIT 30`,
        [playerId, level - 1, level + 2],
      );
      const out: Rival[] = [];
      for (const r of rows) out.push({ id: r.id, fighter: toSpec(fromRow(r, await loadItems(db, r.id))) });
      return out;
    },
    async fights(playerId) {
      const { rows } = await db.query<FightRow>('SELECT f.* FROM fights f JOIN gladiators g ON g.id = f.gladiator_id WHERE g.player_id = $1 ORDER BY f.created_at DESC LIMIT 20', [playerId]);
      return rows.map((r): FightSummary => summarize(fightFromRow(r)));
    },
    async fight(playerId, id) {
      const { rows } = await db.query<FightRow>('SELECT f.* FROM fights f JOIN gladiators g ON g.id = f.gladiator_id WHERE f.id = $1 AND g.player_id = $2', [id, playerId]);
      return rows[0] ? fightFromRow(rows[0]) : null;
    },
  };
}
