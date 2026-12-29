import { PROGRESS, STYLE_BALANCE, type Difficulty } from './balance';
import { ARENAS, BEHAVIORS, BOT_NAMES, CATEGORIES, CHOICE_SKILLS, STYLES, WEAPONS, titleFor } from './content';
import type { Rng } from './rng';
import type { Appearance, ArenaId, BehaviorId, FighterSpec, Stats, StyleId, WeaponCategory } from './types';

/** Nombre de variantes par trait d'apparence. Le dessin correspondant est dans client/art. */
export const APPEARANCE_COUNTS: Record<keyof Appearance, number> = { build: 3, skin: 6, face: 4, hair: 7, hairColor: 6, eyes: 5, beard: 5, marking: 6, outfit: 6 };

export function randomAppearance(rng: Rng): Appearance {
  const a = {} as Appearance;
  for (const key of Object.keys(APPEARANCE_COUNTS) as (keyof Appearance)[]) a[key] = rng.int(0, APPEARANCE_COUNTS[key] - 1);
  return a;
}

export const styleIds = Object.keys(STYLES) as StyleId[];
export const behaviorIds = Object.keys(BEHAVIORS) as BehaviorId[];
export const arenaIds = Object.keys(ARENAS) as ArenaId[];

export function bestWeapon(category: WeaponCategory, level: number): string {
  return Object.values(WEAPONS).filter((w) => w.category === category && w.level <= level).sort((a, b) => b.level - a.level)[0]!.id;
}

const PROFILES: [number, number, number][] = [[2, 1, 1], [1, 2, 1], [1, 1, 2], [1, 1, 1], [2, 2, 1], [1, 2, 2], [2, 1, 2]];

/** Répartit `points` selon un profil, au plus près des proportions. */
export function spread(points: number, profile: [number, number, number]): Stats {
  const sum = profile[0] + profile[1] + profile[2];
  const s = PROGRESS.startStats;
  const f = Math.round((points * profile[0]) / sum);
  const e = Math.round((points * profile[1]) / sum);
  return { force: s + f, endurance: s + e, agilite: s + points - f - e };
}

export function makeBot(rng: Rng, level: number, extraPoints = 0, avoidNames: string[] = []): FighterSpec {
  const style = rng.pick(styleIds);
  const points = Math.max(-6, (level - 1) * PROGRESS.pointsPerLevel + 2 + extraPoints);
  const stats = points >= 0 ? spread(points, rng.pick(PROFILES)) : (() => {
    const s = PROGRESS.startStats;
    const cut = Math.floor(-points / 3);
    const rest = -points - cut * 3;
    return { force: s - cut - (rest > 0 ? 1 : 0), endurance: s - cut - (rest > 1 ? 1 : 0), agilite: s - cut };
  })();
  const skills = [STYLE_BALANCE[style].signature];
  const pool = [...CHOICE_SKILLS];
  for (const at of PROGRESS.skillLevels) if (level >= at) skills.push(pool.splice(rng.int(0, pool.length - 1), 1)[0]!);
  return {
    name: rng.pick(BOT_NAMES.filter((n) => !avoidNames.includes(n))),
    title: titleFor(level),
    level, style, stats, skills,
    behavior: rng.pick(behaviorIds),
    weapon: bestWeapon(rng.pick(STYLE_BALANCE[style].weapons), level),
    appearance: randomAppearance(rng),
  };
}

export interface Offer { id: string; difficulty: Difficulty; arena: ArenaId; fighter: FighterSpec;
  /** Gladiateur d'un autre joueur, ou null pour un adversaire du jeu. */
  rivalId: string | null }
export const difficulties = Object.keys(PROGRESS.difficulty) as Difficulty[];

/** Indice de puissance grossier : sert à trier et à étiqueter, jamais à décider d'un combat. */
export function power(f: Pick<FighterSpec, 'level' | 'stats' | 'weapon' | 'skills'>): number {
  const w = WEAPONS[f.weapon]!;
  const cat = CATEGORIES[w.category];
  return Math.round((f.stats.force + f.stats.endurance + f.stats.agilite) * 3 + f.level * 4 + (w.min / cat.min) * 40 + f.skills.length * 6);
}
