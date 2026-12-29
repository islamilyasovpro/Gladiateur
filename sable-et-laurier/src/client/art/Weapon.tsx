import type { Rarity, WeaponCategory } from '../../shared/types';
import { INK } from './palette';

const METAL: Record<Rarity, { blade: string; light: string; grip: string; trim: string }> = {
  commun: { blade: '#a79fa3', light: '#cfc9c8', grip: '#7a4a2a', trim: '#8a6a45' },
  peu_commun: { blade: '#c3ccd2', light: '#f0f4f2', grip: '#8a3b25', trim: '#c98f3a' },
  rare: { blade: '#8fcfe0', light: '#e0f7f8', grip: '#2459b8', trim: '#f0b83c' },
  epique: { blade: '#ffce54', light: '#fff3c0', grip: '#8a2a9b', trim: '#e2452f' },
};

/** Arme tenue à l'origine, pointée vers +y. Même dessin en combat, dans l'inventaire et en boutique. */
export function Weapon({ category, rarity }: { category: WeaponCategory; rarity: Rarity }) {
  const m = METAL[rarity];
  const s = { stroke: INK, strokeWidth: 2.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  const shaft = (from: number, to: number, w = 5) => <path d={`M${-w / 2} ${from}H${w / 2}V${to}H${-w / 2}Z`} fill={m.grip} {...s} />;
  switch (category) {
    case 'glaive':
      return <g>{shaft(-9, 9, 6)}<circle cy={-11} r={5} fill={m.trim} {...s} /><path d="M-7 12V54L0 70L7 54V12Z" fill={m.blade} {...s} /><path d="M1 14V62L5 53V14Z" fill={m.light} /><path d="M-12 8H12V14H-12Z" fill={m.trim} {...s} /></g>;
    case 'dagues':
      return <g>{shaft(-7, 7, 6)}<circle cy={-8} r={4} fill={m.trim} {...s} /><path d="M-6 9L-4 30L1 44L6 28L6 9Z" fill={m.blade} {...s} /><path d="M1 11V38L4 28V11Z" fill={m.light} /><path d="M-10 6H10V11H-10Z" fill={m.trim} {...s} /></g>;
    case 'sicas':
      return <g>{shaft(-8, 8, 6)}<circle cy={-9} r={4} fill={m.trim} {...s} /><path d="M-5 9C-8 26 -2 40 20 52C14 38 9 26 7 9Z" fill={m.blade} {...s} /><path d="M2 11C3 26 7 36 15 46C10 35 7 25 5 11Z" fill={m.light} /><path d="M-9 6H11V11H-9Z" fill={m.trim} {...s} /></g>;
    case 'hache':
      return <g>{shaft(-14, 60, 6)}<path d="M2 36C14 32 22 26 26 20C34 36 34 54 26 70C22 62 14 56 2 54Z" fill={m.blade} {...s} /><path d="M24 26C29 38 29 52 24 64" fill="none" stroke={m.light} strokeWidth={3} strokeLinecap="round" />{rarity !== 'commun' && <path d="M-2 38C-10 35 -14 32 -17 28C-22 40 -22 50 -17 62C-14 57 -10 54 -2 52Z" fill={m.blade} {...s} />}<path d="M-5 34H6V57H-5Z" fill={m.trim} {...s} /></g>;
    case 'masse':
      return <g>{shaft(-12, 44, 6)}<path d="M-13 40L-10 34H10L13 40V62L8 69H-8L-13 62Z" fill={m.blade} {...s} />{[42, 51, 60].map((y) => <g key={y} fill={m.trim} {...s}><path d={`M13 ${y - 4}L21 ${y}L13 ${y + 4}Z`} /><path d={`M-13 ${y - 4}L-21 ${y}L-13 ${y + 4}Z`} /></g>)}<path d="M4 38V64L9 60V41Z" fill={m.light} /></g>;
    case 'trident':
      return <g>{shaft(-58, 88)}<path d="M-16 118V96C-16 88 -8 86 0 86C8 86 16 88 16 96V118" fill="none" stroke={INK} strokeWidth={10} strokeLinecap="round" /><path d="M0 84V124" stroke={INK} strokeWidth={10} strokeLinecap="round" /><path d="M-16 116V96C-16 88 -8 87 0 87C8 87 16 88 16 96V116M0 86V122" fill="none" stroke={m.blade} strokeWidth={5} strokeLinecap="round" />{[-16, 0, 16].map((x) => <path key={x} d={`M${x - 6} ${x ? 114 : 120}L${x} ${x ? 129 : 137}L${x + 6} ${x ? 114 : 120}Z`} fill={m.light} {...s} />)}<path d="M-6 76H6V86H-6Z" fill={m.trim} {...s} /></g>;
    case 'lance':
      return <g>{shaft(-66, 112)}<path d="M0 154L9 126L4 110H-4L-9 126Z" fill={m.blade} {...s} /><path d="M1 146L6 126L2 113H1Z" fill={m.light} /><path d="M-6 102H6V111H-6Z" fill={m.trim} {...s} />{rarity !== 'commun' && <path d="M4 100L18 92L14 84L20 76L4 82Z" fill={m.trim} {...s} />}</g>;
  }
}

const VIEW: Record<WeaponCategory, string> = { glaive: '-22 -20 44 94', dagues: '-24 -17 48 66', sicas: '-20 -18 46 76', hache: '-28 -18 66 92', masse: '-28 -18 56 92', trident: '-34 -64 68 206', lance: '-30 -72 60 232' };
export function WeaponIcon({ category, rarity }: { category: WeaponCategory; rarity: Rarity }) {
  const [x, y, w, h] = VIEW[category].split(' ').map(Number) as [number, number, number, number];
  return <svg viewBox={VIEW[category]} className="weapon-icon" aria-hidden="true"><g transform={`rotate(180 ${x + w / 2} ${y + h / 2})`}><Weapon category={category} rarity={rarity} /></g></svg>;
}
