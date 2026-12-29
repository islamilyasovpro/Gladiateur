import { ENGINE_VERSION, PROGRESS } from './balance';
import { simulateFight } from './engine';
import type { Difficulty } from './balance';
import type { Offer } from './generate';
import { createRng } from './rng';
import * as rules from './rules';
import { RuleError, type CreateInput, type Gladiator, type Rewards, type Rival } from './rules';
import type { BehaviorId, FightInput, Side, Stats } from './types';

/**
 * Cas d'usage du jeu. Le serveur les branche sur PostgreSQL ; la version d'essai sans serveur les
 * branche sur le stockage du navigateur. Les règles n'existent donc qu'à un seul endroit.
 */
export interface FightRecord {
  id: string; at: string; difficulty: Difficulty; rivalId: string | null;
  input: FightInput; winner: Side; duration: number; digest: string; rewards: Rewards;
}
export interface FightSummary { id: string; at: string; opponent: string; style: string; level: number; won: boolean; xp: number; gold: number; engine: number }
export interface View { gladiator: Gladiator | null; fights: FightSummary[] }

export interface Tx {
  /** Lit le gladiateur en le verrouillant jusqu'à la fin de la transaction. */
  load(): Promise<Gladiator | null>;
  save(g: Gladiator): Promise<void>;
  addFight(f: FightRecord, gladiatorId: string): Promise<void>;
  lastFightAt(): Promise<number>;
  /** Journal : trace des mouvements d'or et des actions importantes. */
  log(kind: string, data: Record<string, unknown>, gold?: number): Promise<void>;
}
export interface Store {
  tx<T>(playerId: string, run: (tx: Tx) => Promise<T>): Promise<T>;
  rivals(playerId: string, level: number): Promise<Rival[]>;
  fights(playerId: string): Promise<FightSummary[]>;
  fight(playerId: string, id: string): Promise<FightRecord | null>;
}
export interface GameDeps { store: Store; newId: () => string; newSeed: () => number; now: () => number }

export const summarize = (f: FightRecord): FightSummary => {
  const foe = f.input.fighters[1];
  return { id: f.id, at: f.at, opponent: foe.name, style: foe.style, level: foe.level, won: f.winner === 0, xp: f.rewards.xp, gold: f.rewards.gold, engine: f.input.engine };
};

export function createGame({ store, newId, newSeed, now }: GameDeps) {
  const view = async (playerId: string): Promise<View> => ({
    gladiator: await store.tx(playerId, (tx) => tx.load()),
    fights: await store.fights(playerId),
  });

  /** Charge, applique une règle, journalise, enregistre : le tout dans une seule transaction. */
  async function change(playerId: string, kind: string, apply: (g: Gladiator) => Record<string, unknown> | void) {
    await store.tx(playerId, async (tx) => {
      const g = await tx.load();
      if (!g) throw new RuleError('aucun_gladiateur');
      const gold = g.gold;
      const data = apply(g) ?? {};
      await tx.save(g);
      await tx.log(kind, data, g.gold - gold);
    });
    return view(playerId);
  }

  return {
    view,
    async create(playerId: string, input: CreateInput) {
      await store.tx(playerId, async (tx) => {
        if (await tx.load()) throw new RuleError('gladiateur_existant');
        const g = rules.createGladiator(input, newId);
        g.offers = rules.makeOffers(g, createRng(newSeed()), newId);
        await tx.save(g);
        await tx.log('creation', { style: g.style, origin: g.origin }, g.gold);
      });
      return view(playerId);
    },
    allocate: (p: string, add: Stats) => change(p, 'points', (g) => { rules.allocate(g, add); return { ...add }; }),
    behavior: (p: string, b: BehaviorId) => change(p, 'consigne', (g) => { rules.setBehavior(g, b); return { b }; }),
    skill: (p: string, id: string) => change(p, 'competence', (g) => { rules.chooseSkill(g, id, createRng(newSeed())); return { id }; }),
    respec: (p: string) => change(p, 'reinitialisation', (g) => rules.respec(g)),
    equip: (p: string, item: string) => change(p, 'equiper', (g) => { rules.equip(g, item); return { item }; }),
    sell: (p: string, item: string) => change(p, 'vente', (g) => { const weapon = g.items.find((i) => i.id === item)?.weapon; rules.sell(g, item); return { weapon }; }),
    buy: (p: string, weapon: string) => change(p, 'achat', (g) => { rules.buy(g, weapon, newId); return { weapon }; }),

    /** Le client n'envoie que l'identifiant d'une offre : graine, déroulé et gains sont décidés ici. */
    async fight(playerId: string, offerId: string) {
      const before = await store.tx(playerId, (tx) => tx.load());
      if (!before) throw new RuleError('aucun_gladiateur');
      const rivals = await store.rivals(playerId, before.level);
      const record = await store.tx(playerId, async (tx) => {
        const g = await tx.load();
        const offer: Offer | undefined = g?.offers.find((o) => o.id === offerId);
        if (!g || !offer) throw new RuleError('adversaire_introuvable');
        if (now() - (await tx.lastFightAt()) < PROGRESS.fightCooldownMs) throw new RuleError('trop_vite');
        const input: FightInput = { engine: ENGINE_VERSION, seed: newSeed(), arena: offer.arena, fighters: [rules.toSpec(g), offer.fighter] };
        const result = simulateFight(input);
        const rng = createRng(newSeed());
        const rewards = rules.applyFight(g, offer, result, rng, newId);
        g.offers = rules.makeOffers(g, rng, newId, rivals);
        const f: FightRecord = {
          id: newId(), at: new Date(now()).toISOString(), difficulty: offer.difficulty, rivalId: offer.rivalId,
          input, winner: result.winner, duration: result.duration, digest: result.digest, rewards,
        };
        await tx.save(g);
        await tx.addFight(f, g.id);
        await tx.log('combat', { fight: f.id, won: f.winner === 0, loot: rewards.loot }, rewards.gold + rewards.lootSold);
        return f;
      });
      return { fight: record, view: await view(playerId) };
    },
    async replay(playerId: string, id: string) {
      const f = await store.fight(playerId, id);
      if (!f) throw new RuleError('combat_introuvable');
      return f;
    },
  };
}
export type Game = ReturnType<typeof createGame>;
