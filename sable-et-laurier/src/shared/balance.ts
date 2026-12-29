import type { BehaviorId, StyleId, WeaponCategory } from './types';

/**
 * Toutes les valeurs d'équilibrage du jeu. Pour régler le jeu, on ne touche qu'à ce fichier,
 * puis on lance `npm run balance` pour mesurer l'effet et `npm test` pour vérifier les bornes.
 * Augmenter ENGINE_VERSION dès qu'un changement modifie le déroulé des combats :
 * les anciens replays sont alors marqués comme non rejouables au lieu d'être faux.
 */
export const ENGINE_VERSION = 1;

export const COMBAT = {
  tickMs: 50,
  arenaLength: 14,
  startPositions: [2, 12] as [number, number],
  minGap: 1.2,
  /** Au-delà, la foule s'impatiente : les dégâts montent pour forcer une fin. */
  feverAtMs: 75_000,
  feverDamagePerSecond: 0.035,
  maxDurationMs: 110_000,

  baseHp: 280,
  hpPerEndurance: 15.5,
  hpPerLevel: 8,
  damagePerForce: 0.045,
  attackSpeedPerAgility: 0.016,
  moveSpeed: 2.3,
  moveSpeedPerAgility: 0.02,
  retreatFactor: 0.72,

  missChance: 0.07,
  dodgeBase: 0.03,
  dodgeMax: 0.4,
  dodgeHalf: 42,
  critBase: 0.05,
  critMax: 0.3,
  critHalf: 60,
  critMultiplier: 1.6,

  strike: { windup: 380, recover: 720, stamina: 11, damage: 1 },
  heavy: { windup: 720, recover: 900, stamina: 26, damage: 1.75, knockback: 0.8 },
  guard: { duration: 800, reduction: 0.62, staminaPerBlock: 7, heavyReduction: 0.2, heavyStamina: 24, advantage: 1.2 },
  rest: { duration: 700, stamina: 20 },
  staminaMax: 100,
  staminaRegenPerSecond: 7,
  staminaRegenPerEndurance: 0.09,
  exhaustedStunMs: 900,
  bleed: { ticks: 4, everyMs: 1000, damagePercent: 0.0085 },
};

export interface StyleBalance {
  hp: number;
  damage: number;
  speed: number;
  move: number;
  dodge: number;
  armor: number;
  /** Chance de bloquer sans être en garde (bouclier). */
  block: number;
  guardReduction: number;
  weapons: WeaponCategory[];
  signature: string;
}

export const STYLE_BALANCE: Record<StyleId, StyleBalance> = {
  muraille: { hp: 1.1, damage: 0.815, speed: 0.92, move: 0.88, dodge: -0.03, armor: 0.06, block: 0.2, guardReduction: 0.22, weapons: ['glaive', 'masse'], signature: 'parade_centurion' },
  retiaire: { hp: 1, damage: 1.08, speed: 1, move: 1.12, dodge: 0.05, armor: 0, block: 0, guardReduction: 0, weapons: ['trident', 'lance'], signature: 'filet' },
  secutor: { hp: 1, damage: 0.94, speed: 1, move: 1, dodge: 0, armor: 0.08, block: 0.05, guardReduction: 0.1, weapons: ['glaive', 'hache'], signature: 'charge' },
  dimachaerus: { hp: 0.96, damage: 1.16, speed: 1.12, move: 1.06, dodge: 0.03, armor: 0, block: 0, guardReduction: 0, weapons: ['dagues', 'sicas'], signature: 'danse' },
};

/** Poids de l'IA. 1 est neutre : l'IA note chaque action possible puis garde la meilleure. */
export interface BehaviorBalance {
  attack: number;
  heavy: number;
  guard: number;
  rest: number;
  retreat: number;
  skill: number;
  /** Part d'attention portée à ce que fait l'adversaire (garde brisée, élan, étourdissement). */
  read: number;
  /** Souffle que le combattant refuse d'entamer pour une attaque ordinaire. */
  reserve: number;
}

export const BEHAVIOR_BALANCE: Record<BehaviorId, BehaviorBalance> = {
  agressif: { attack: 1.2, heavy: 1.2, guard: 0.6, rest: 0.85, retreat: 0.4, skill: 1.2, read: 0.6, reserve: 0 },
  equilibre: { attack: 1, heavy: 1, guard: 0.95, rest: 1, retreat: 1, skill: 1, read: 0.95, reserve: 14 },
  defensif: { attack: 0.85, heavy: 0.8, guard: 1.1, rest: 0.95, retreat: 1.05, skill: 1.1, read: 1.25, reserve: 8 },
  tactique: { attack: 0.95, heavy: 0.75, guard: 1, rest: 1.05, retreat: 1.1, skill: 0.95, read: 1.6, reserve: 10 },
};

export const PROGRESS = {
  maxLevel: 10,
  startStats: 5,
  pointsPerLevel: 3,
  skillLevels: [2, 4, 6, 8, 10],
  skillChoices: 3,
  xpBase: 55,
  xpGrowth: 38,
  startGold: 60,
  respecCostPerLevel: 25,
  inventoryMax: 12,
  sellRatio: 0.4,
  lootChance: 0.28,
  /** Les premiers combats sont adoucis pour que le joueur découvre la boucle en gagnant. */
  gentleFights: 2,
  gentlePoints: -5,
  /** Délai minimal entre deux combats, côté serveur. */
  fightCooldownMs: 2500,
  difficulty: {
    facile: { level: -1, points: 1, xpWin: 26, goldWin: 16 },
    egal: { level: 0, points: 0, xpWin: 40, goldWin: 26 },
    difficile: { level: 1, points: -2, xpWin: 60, goldWin: 42 },
  },
  xpLossRatio: 0.35,
  goldLoss: 6,
} as const;

export type Difficulty = keyof typeof PROGRESS.difficulty;

export const xpToNext = (level: number) => PROGRESS.xpBase + PROGRESS.xpGrowth * (level - 1);
