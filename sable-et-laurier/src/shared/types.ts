/** Types partagés entre le moteur, le serveur et le client. */

export type StyleId = 'muraille' | 'retiaire' | 'secutor' | 'dimachaerus';
export type BehaviorId = 'agressif' | 'equilibre' | 'defensif' | 'tactique';
export type WeaponCategory = 'glaive' | 'masse' | 'hache' | 'trident' | 'lance' | 'dagues' | 'sicas';
export type Rarity = 'commun' | 'peu_commun' | 'rare' | 'epique';
export type StatId = 'force' | 'endurance' | 'agilite';
export type Stats = Record<StatId, number>;
export type StatusId = 'saignement' | 'etourdi' | 'entrave' | 'galvanise' | 'ombre' | 'centurion';
export type ArenaId = 'amphitheatre' | 'port' | 'volcan';
export type Side = 0 | 1;

export interface Appearance {
  build: number;
  skin: number;
  face: number;
  hair: number;
  hairColor: number;
  eyes: number;
  beard: number;
  marking: number;
  outfit: number;
}

/** Tout ce que le moteur doit connaître d'un combattant. Sert aussi de fiche publique. */
export interface FighterSpec {
  name: string;
  title: string;
  level: number;
  style: StyleId;
  behavior: BehaviorId;
  stats: Stats;
  weapon: string;
  skills: string[];
  appearance: Appearance;
}

/** Un combat est entièrement déterminé par cet objet : même entrée, même déroulé. */
export interface FightInput {
  engine: number;
  seed: number;
  arena: ArenaId;
  fighters: [FighterSpec, FighterSpec];
}

export type AttackKind = 'frappe' | 'puissant' | 'riposte' | 'centurion' | 'charge' | 'danse' | 'colosse';

/** Événements horodatés (ms). `s` désigne l'auteur, l'autre combattant est `1 - s`. */
export type FightEvent =
  | { t: number; k: 'move'; s: Side; to: number; dur: number; why: 'avance' | 'recule' | 'charge' | 'pousse' }
  | { t: number; k: 'swing'; s: Side; atk: AttackKind; dur: number }
  | { t: number; k: 'hit'; s: Side; atk: AttackKind; dmg: number; crit: boolean; blocked: boolean; hp: number }
  | { t: number; k: 'dodge'; s: Side; atk: AttackKind }
  | { t: number; k: 'miss'; s: Side; atk: AttackKind }
  | { t: number; k: 'parry'; s: Side; atk: AttackKind }
  | { t: number; k: 'guard'; s: Side; dur: number }
  | { t: number; k: 'break'; s: Side }
  | { t: number; k: 'rest'; s: Side; dur: number }
  | { t: number; k: 'skill'; s: Side; id: string; dur: number }
  | { t: number; k: 'status'; s: Side; id: StatusId; dur: number }
  | { t: number; k: 'bleed'; s: Side; dmg: number; hp: number }
  | { t: number; k: 'survive'; s: Side; hp: number }
  | { t: number; k: 'stamina'; s: Side; v: number }
  | { t: number; k: 'fever' }
  | { t: number; k: 'end'; winner: Side; reason: 'ko' | 'points' };

export interface SideTally {
  swings: number;
  hits: number;
  crits: number;
  damage: number;
  dodged: number;
  blocked: number;
  parried: number;
  bleed: number;
  stunnedMs: number;
  nettedMs: number;
  exhausted: number;
  guardBreaks: number;
  skills: number;
}

export interface FightResult {
  winner: Side;
  reason: 'ko' | 'points';
  duration: number;
  hp: [number, number];
  maxHp: [number, number];
  tally: [SideTally, SideTally];
  events: FightEvent[];
  /** Empreinte du déroulé : serveur et client doivent trouver la même. */
  digest: string;
}
