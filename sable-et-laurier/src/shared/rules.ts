import { PROGRESS, STYLE_BALANCE, xpToNext, type Difficulty } from './balance';
import { BEHAVIORS, CHOICE_SKILLS, ORIGINS, STYLES, WEAPONS, titleFor } from './content';
import { APPEARANCE_COUNTS, arenaIds, difficulties, makeBot, type Offer } from './generate';
import type { Rng } from './rng';
import type { Appearance, BehaviorId, FighterSpec, FightResult, StatId, Stats, StyleId } from './types';

/**
 * Règles de progression, sans accès réseau ni base. Chaque fonction modifie le gladiateur reçu
 * ou lève une RuleError dont le code est traduit par l'interface.
 */
export class RuleError extends Error {
  constructor(public code: string) { super(code); }
}
function ensure(ok: unknown, code: string): asserts ok { if (!ok) throw new RuleError(code); }

export interface Item { id: string; weapon: string }
export interface Gladiator {
  id: string; name: string; style: StyleId; origin: string; behavior: BehaviorId; appearance: Appearance;
  level: number; xp: number; gold: number; points: number; stats: Stats; skills: string[];
  /** Compétences proposées, en attente d'un choix. Vide si aucun choix n'est dû. */
  pendingSkills: string[];
  items: Item[]; equipped: string;
  wins: number; losses: number; offers: Offer[];
}

export interface CreateInput { name: string; style: StyleId; origin: string; appearance: Appearance }

/** Lettres (accents compris), espaces, tirets et apostrophes, de 3 à 20 caractères. */
export const NAME_PATTERN = /^(?=.{3,20}$)\p{L}+(?:[ '’-]\p{L}+)*$/u;

export function baseStats(origin: string): Stats {
  const add = ORIGINS[origin]?.stats ?? {};
  const s = PROGRESS.startStats;
  return { force: s + (add.force ?? 0), endurance: s + (add.endurance ?? 0), agilite: s + (add.agilite ?? 0) };
}

export function createGladiator(input: CreateInput, newId: () => string): Gladiator {
  const name = input.name.trim().replace(/\s+/g, ' ');
  ensure(NAME_PATTERN.test(name), 'nom_invalide');
  ensure(Object.hasOwn(STYLES, input.style) && Object.hasOwn(ORIGINS, input.origin), 'choix_invalide');
  const appearance = {} as Appearance;
  for (const k of Object.keys(APPEARANCE_COUNTS) as (keyof Appearance)[]) {
    const v = input.appearance[k];
    ensure(Number.isInteger(v) && v >= 0 && v < APPEARANCE_COUNTS[k], 'apparence_invalide');
    appearance[k] = v;
  }
  const items = STYLE_BALANCE[input.style].weapons.map((c) => ({ id: newId(), weapon: `${c}_1` }));
  return {
    id: newId(), name, style: input.style, origin: input.origin, behavior: 'equilibre', appearance,
    level: 1, xp: 0, gold: PROGRESS.startGold + (ORIGINS[input.origin]!.gold ?? 0), points: 0,
    stats: baseStats(input.origin), skills: [STYLE_BALANCE[input.style].signature], pendingSkills: [],
    items, equipped: items[0]!.id, wins: 0, losses: 0, offers: [],
  };
}

export const equippedWeapon = (g: Gladiator) => g.items.find((i) => i.id === g.equipped)!.weapon;
export function toSpec(g: Gladiator): FighterSpec {
  return { name: g.name, title: titleFor(g.level), level: g.level, style: g.style, behavior: g.behavior, stats: { ...g.stats }, weapon: equippedWeapon(g), skills: [...g.skills], appearance: { ...g.appearance } };
}

export function allocate(g: Gladiator, add: Stats) {
  const values = [add.force, add.endurance, add.agilite];
  ensure(values.every((v) => Number.isInteger(v) && v >= 0), 'repartition_invalide');
  const sum = values.reduce((a, b) => a + b, 0);
  ensure(sum > 0 && sum <= g.points, 'points_insuffisants');
  for (const k of ['force', 'endurance', 'agilite'] as StatId[]) g.stats[k] += add[k];
  g.points -= sum;
}

export function setBehavior(g: Gladiator, b: BehaviorId) {
  ensure(Object.hasOwn(BEHAVIORS, b), 'choix_invalide');
  g.behavior = b;
}

export function chooseSkill(g: Gladiator, id: string, rng: Rng) {
  ensure(g.pendingSkills.includes(id), 'competence_indisponible');
  g.skills.push(id);
  g.pendingSkills = [];
  offerSkills(g, rng);
}

/** Propose un choix tant que le gladiateur a moins de compétences que son niveau n'en autorise. */
function offerSkills(g: Gladiator, rng: Rng) {
  const due = PROGRESS.skillLevels.filter((l) => l <= g.level).length;
  if (g.pendingSkills.length > 0 || g.skills.length - 1 >= due) return;
  const pool = CHOICE_SKILLS.filter((s) => !g.skills.includes(s));
  while (g.pendingSkills.length < PROGRESS.skillChoices && pool.length) g.pendingSkills.push(pool.splice(rng.int(0, pool.length - 1), 1)[0]!);
}

export const respecCost = (g: Gladiator) => g.level * PROGRESS.respecCostPerLevel;
export function respec(g: Gladiator) {
  const spent = (g.level - 1) * PROGRESS.pointsPerLevel - g.points;
  ensure(spent > 0, 'rien_a_reinitialiser');
  ensure(g.gold >= respecCost(g), 'or_insuffisant');
  g.gold -= respecCost(g);
  g.points += spent;
  g.stats = baseStats(g.origin);
}

export const canUse = (g: Gladiator, weapon: string) => {
  const w = WEAPONS[weapon];
  return !!w && w.level <= g.level && STYLE_BALANCE[g.style].weapons.includes(w.category);
};
export const sellPrice = (weapon: string) => Math.round(WEAPONS[weapon]!.price * PROGRESS.sellRatio);
/** L'armurerie vend les armes du style jusqu'à « rare ». Les épiques se gagnent seulement au combat. */
export const shopFor = (g: Gladiator) => Object.values(WEAPONS).filter((w) => w.rarity !== 'epique' && STYLE_BALANCE[g.style].weapons.includes(w.category) && w.level > 1).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));

export function equip(g: Gladiator, itemId: string) {
  const item = g.items.find((i) => i.id === itemId);
  ensure(item, 'objet_introuvable');
  ensure(canUse(g, item.weapon), 'niveau_insuffisant');
  g.equipped = itemId;
}
export function sell(g: Gladiator, itemId: string): number {
  const item = g.items.find((i) => i.id === itemId);
  ensure(item, 'objet_introuvable');
  ensure(item.id !== g.equipped, 'objet_equipe');
  const price = sellPrice(item.weapon);
  g.items = g.items.filter((i) => i.id !== itemId);
  g.gold += price;
  return price;
}
export function buy(g: Gladiator, weapon: string, newId: () => string): number {
  ensure(shopFor(g).some((w) => w.id === weapon), 'objet_introuvable');
  ensure(canUse(g, weapon), 'niveau_insuffisant');
  ensure(g.items.length < PROGRESS.inventoryMax, 'inventaire_plein');
  const price = WEAPONS[weapon]!.price;
  ensure(g.gold >= price, 'or_insuffisant');
  g.gold -= price;
  g.items.push({ id: newId(), weapon });
  return price;
}

export interface Rival { id: string; fighter: FighterSpec }

/** Trois adversaires : un plus facile, un égal, un plus dur. Un vrai joueur peut prendre la place d'un bot. */
export function makeOffers(g: Gladiator, rng: Rng, newId: () => string, rivals: Rival[] = []): Offer[] {
  const gentle = g.wins + g.losses < PROGRESS.gentleFights ? PROGRESS.gentlePoints : 0;
  const names = [g.name];
  const pool = [...rivals];
  return difficulties.map((difficulty) => {
    const d = PROGRESS.difficulty[difficulty];
    const level = Math.max(1, Math.min(PROGRESS.maxLevel, g.level + d.level));
    const at = pool.findIndex((r) => r.fighter.level === level && !names.includes(r.fighter.name));
    const rival = gentle === 0 && at >= 0 && rng.chance(0.6) ? pool.splice(at, 1)[0]! : null;
    // Au niveau 1 (ou au maximum), le décalage de niveau manque : on le remplace par des points.
    const missing = (g.level + d.level - level) * PROGRESS.pointsPerLevel;
    const fighter = rival ? rival.fighter : makeBot(rng, level, d.points + missing + gentle, names);
    names.push(fighter.name);
    return { id: newId(), difficulty, arena: rng.pick(arenaIds), fighter, rivalId: rival?.id ?? null };
  });
}

export interface Rewards { xp: number; gold: number; loot: string | null; lootSold: number; levels: number; points: number }

export function applyFight(g: Gladiator, offer: Offer, result: Pick<FightResult, 'winner'>, rng: Rng, newId: () => string): Rewards {
  const d = PROGRESS.difficulty[offer.difficulty as Difficulty];
  const won = result.winner === 0;
  const bonus = 1 + (ORIGINS[g.origin]!.xp ?? 0);
  const xp = Math.round(d.xpWin * (won ? 1 : PROGRESS.xpLossRatio) * bonus);
  const gold = won ? d.goldWin + rng.int(0, 6) : PROGRESS.goldLoss;
  let loot: string | null = null;
  let lootSold = 0;
  if (won) {
    g.wins++;
    if (rng.chance(PROGRESS.lootChance)) {
      loot = rollLoot(g, rng);
      if (loot && g.items.length < PROGRESS.inventoryMax) g.items.push({ id: newId(), weapon: loot });
      else if (loot) { lootSold = sellPrice(loot); g.gold += lootSold; }
    }
  } else g.losses++;
  g.gold += gold;

  const before = g.level;
  if (g.level < PROGRESS.maxLevel) g.xp += xp;
  while (g.level < PROGRESS.maxLevel && g.xp >= xpToNext(g.level)) {
    g.xp -= xpToNext(g.level);
    g.level++;
    g.points += PROGRESS.pointsPerLevel;
  }
  if (g.level >= PROGRESS.maxLevel) g.xp = 0;
  offerSkills(g, rng);
  return { xp, gold, loot, lootSold, levels: g.level - before, points: (g.level - before) * PROGRESS.pointsPerLevel };
}

const LOOT_WEIGHT = { commun: 40, peu_commun: 34, rare: 18, epique: 8 } as const;
function rollLoot(g: Gladiator, rng: Rng): string | null {
  const pool = Object.values(WEAPONS).filter((w) => STYLE_BALANCE[g.style].weapons.includes(w.category) && w.level <= g.level + 1);
  let roll = rng.next() * pool.reduce((s, w) => s + LOOT_WEIGHT[w.rarity], 0);
  for (const w of pool) { roll -= LOOT_WEIGHT[w.rarity]; if (roll <= 0) return w.id; }
  return pool[0]?.id ?? null;
}
