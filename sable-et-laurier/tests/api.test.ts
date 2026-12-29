import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/server/app';
import { migrate, openDb, type Db } from '../src/server/db';
import { simulateFight } from '../src/shared/engine';
import type { Offer } from '../src/shared/generate';

/** Par défaut sur PGlite. Avec TEST_DATABASE_URL, les mêmes tests tournent sur un vrai PostgreSQL. */
const target = process.env.TEST_DATABASE_URL ?? 'memory';
const migrations = fileURLToPath(new URL('../src/server/migrations', import.meta.url));
let db: Db;
let app: Awaited<ReturnType<typeof buildApp>>['app'];
let clock = Date.now();

beforeAll(async () => {
  db = await openDb(target);
  await migrate(db, migrations);
  expect(await migrate(db, migrations)).toEqual([]);
  ({ app } = await buildApp({ db, secureCookies: true, limits: false, now: () => clock }));
}, 60_000);
afterAll(async () => { await app.close(); await db.close(); });

const appearance = { build: 1, skin: 2, face: 0, hair: 1, hairColor: 2, eyes: 1, beard: 0, marking: 0, outfit: 3 };
class Client {
  cookie = '';
  async call(method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object, headers: Record<string, string> = {}) {
    const r = await app.inject({ method, url, payload, headers: { cookie: this.cookie, ...headers } });
    const set = r.cookies.find((c) => c.name === 'laurier');
    if (set) this.cookie = set.value ? `laurier=${set.value}` : '';
    return { status: r.statusCode, body: r.json(), headers: r.headers, set };
  }
  static async withGladiator(name = 'Testia', style = 'secutor') {
    const c = new Client();
    await c.call('POST', '/api/guest', {});
    const r = await c.call('POST', '/api/gladiator', { name, style, origin: 'legionnaire', appearance });
    expect(r.status).toBe(200);
    return { c, g: r.body.gladiator };
  }
  fight(offer: string) { clock += 10_000; return this.call('POST', '/api/fights', { offer }); }
}
const user = () => `u${randomUUID().slice(0, 8)}`;

describe('session et compte', () => {
  it('pose un cookie illisible par JavaScript et refuse les inconnus', async () => {
    const c = new Client();
    expect((await c.call('GET', '/api/me')).body.account).toBeNull();
    expect((await c.call('POST', '/api/fights', { offer: randomUUID() })).status).toBe(401);
    const r = await c.call('POST', '/api/guest', {});
    expect(r.set).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Lax' });
  });
  it('protège un compte invité, puis le retrouve depuis un autre appareil', async () => {
    const { c } = await Client.withGladiator('Marcia');
    const username = user();
    const before = c.cookie;
    expect((await c.call('POST', '/api/account', { username, password: 'court' })).status).toBe(400);
    const ok = await c.call('POST', '/api/account', { username, password: 'olivier-trident' });
    expect(ok.body.account.username).toBe(username);
    const old = new Client(); old.cookie = before;
    expect((await old.call('GET', '/api/me')).body.account).toBeNull();

    const phone = new Client();
    expect((await phone.call('POST', '/api/login', { username, password: 'mauvais-mdp' })).status).toBe(401);
    expect((await phone.call('POST', '/api/login', { username: user(), password: 'mauvais-mdp' })).body.error).toBe('identifiants_invalides');
    expect((await phone.call('POST', '/api/login', { username, password: 'olivier-trident' })).body.gladiator.name).toBe('Marcia');

    const other = new Client(); await other.call('POST', '/api/guest', {});
    expect((await other.call('POST', '/api/account', { username, password: 'olivier-trident' })).body.error).toBe('nom_deja_pris');
    const { rows } = await db.query<{ password_hash: string }>('SELECT password_hash FROM players WHERE username = $1', [username]);
    expect(rows[0]!.password_hash).not.toContain('olivier');
  });
  it('refuse une requête venue d’un autre site', async () => {
    const { c } = await Client.withGladiator();
    const r = await c.call('POST', '/api/gladiator/behavior', { behavior: 'agressif' }, { origin: 'https://ailleurs.example', host: 'jeu.example' });
    expect(r.status).toBe(403);
    const text = await app.inject({ method: 'POST', url: '/api/fights', payload: '{}', headers: { cookie: c.cookie, 'content-type': 'text/plain' } });
    expect(text.statusCode).toBe(415);
  });
  it('bloque un compte suspendu', async () => {
    const { c, g } = await Client.withGladiator();
    await db.query(`UPDATE players SET status = 'suspended' WHERE id = (SELECT player_id FROM gladiators WHERE id = $1)`, [g.id]);
    expect((await c.call('GET', '/api/me')).body.error).toBe('compte_suspendu');
  });
});

describe('triche', () => {
  it('ignore toute tentative de fixer ses propres valeurs', async () => {
    const { c, g } = await Client.withGladiator();
    expect((await c.call('POST', '/api/fights', { offer: g.offers[0].id, winner: 0, seed: 1 })).status).toBe(400);
    expect((await c.call('POST', '/api/gladiator/points', { force: 50, endurance: 0, agilite: 0 })).body.error).toBe('points_insuffisants');
    expect((await c.call('POST', '/api/gladiator', { name: 'Doublon', style: 'secutor', origin: 'noble', appearance })).body.error).toBe('gladiateur_existant');
    expect((await c.call('GET', '/api/me')).body.gladiator).toEqual(g);
  });
  it('ne laisse ni utiliser les objets ni lire les combats d’un autre joueur', async () => {
    const a = await Client.withGladiator('Alba'), b = await Client.withGladiator('Bruna');
    expect((await a.c.call('POST', '/api/items/equip', { item: b.g.items[1].id })).body.error).toBe('objet_introuvable');
    expect((await a.c.fight(b.g.offers[0].id)).body.error).toBe('adversaire_introuvable');
    const f = await b.c.fight(b.g.offers[0].id);
    expect((await a.c.call('GET', `/api/fights/${f.body.fight.id}`)).body.error).toBe('combat_introuvable');
  });
  it('ne paie qu’une fois deux clics simultanés sur le même adversaire', async () => {
    const { c, g } = await Client.withGladiator();
    clock += 10_000;
    const rs = await Promise.all([1, 2, 3].map(() => c.call('POST', '/api/fights', { offer: g.offers[0].id })));
    expect(rs.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect((await c.call('GET', '/api/me')).body.fights).toHaveLength(1);
  });
  it('impose un délai entre deux combats', async () => {
    const { c, g } = await Client.withGladiator();
    const r = await c.fight(g.offers[0].id);
    expect((await c.call('POST', '/api/fights', { offer: r.body.gladiator.offers[0].id })).status).toBe(429);
  });
});

describe('partie complète', () => {
  it('le client recalcule le combat du serveur à l’identique', async () => {
    const { c, g } = await Client.withGladiator('Vera');
    const { body } = await c.fight(g.offers[1].id);
    const local = simulateFight(body.fight.input);
    expect([local.digest, local.winner, local.duration]).toEqual([body.fight.digest, body.fight.winner, body.fight.duration]);
    const again = await c.call('GET', `/api/fights/${body.fight.id}`);
    expect(simulateFight(again.body.input).digest).toBe(body.fight.digest);
  });
  it('monte de niveau, se développe, et le journal retrouve l’or au denier près', async () => {
    const { c, g } = await Client.withGladiator('Flavia');
    let me = g;
    for (let i = 0; i < 14; i++) {
      const r = await c.fight(me.offers[0].id);
      expect(r.status).toBe(200);
      me = r.body.gladiator;
      if (me.points) me = (await c.call('POST', '/api/gladiator/points', { force: me.points, endurance: 0, agilite: 0 })).body.gladiator;
      if (me.pendingSkills.length) me = (await c.call('POST', '/api/gladiator/skill', { skill: me.pendingSkills[0] })).body.gladiator;
    }
    expect(me.level).toBeGreaterThan(2);
    const spare = me.items.find((i: { id: string }) => i.id !== me.equipped);
    me = (await c.call('POST', '/api/items/sell', { item: spare.id })).body.gladiator;
    if (me.gold >= me.level * 25) me = (await c.call('POST', '/api/gladiator/respec', {})).body.gladiator;
    const { rows } = await db.query<{ gold: number }>('SELECT sum(gold)::int AS gold FROM audit_log WHERE player_id = (SELECT player_id FROM gladiators WHERE id = $1)', [me.id]);
    expect(rows[0]!.gold).toBe(me.gold);
    expect((await c.call('GET', '/api/me')).body.gladiator).toEqual(me);
  }, 30_000);
  it('oppose de vrais joueurs, puis efface leur nom quand ils partent', async () => {
    const rival = await Client.withGladiator('Zorana', 'retiaire');
    const { c, g } = await Client.withGladiator('Hector');
    let offers: Offer[] = g.offers;
    let met: Offer | undefined;
    for (let i = 0; i < 40 && !met; i++) {
      await db.query('UPDATE gladiators SET level = 1, updated_at = now() + interval \'1 hour\' WHERE id = $1', [rival.g.id]);
      await db.query('UPDATE gladiators SET level = 1, xp = 0 WHERE id = $1', [g.id]);
      offers = (await c.fight(offers[1]!.id)).body.gladiator.offers;
      met = offers.find((o) => o.rivalId === rival.g.id);
    }
    expect(met?.fighter.name).toBe('Zorana');
    expect((await rival.c.call('DELETE', '/api/account')).status).toBe(200);
    expect((await rival.c.call('GET', '/api/me')).body.account).toBeNull();
    const after = (await c.call('GET', '/api/me')).body.gladiator.offers.find((o: Offer) => o.id === met!.id);
    expect(after.fighter.name).toBe('Gladiateur parti');
    const r = await c.fight(met!.id);
    expect(r.status).toBe(200);
    expect(r.body.fight.input.fighters[1].name).toBe('Gladiateur parti');
  }, 60_000);
});
