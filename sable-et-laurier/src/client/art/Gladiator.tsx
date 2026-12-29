import { useEffect, useId, useRef } from 'react';
import { CATEGORIES, WEAPONS } from '../../shared/content';
import type { Appearance, StyleId } from '../../shared/types';
import { EYES, HAIRS, INK, OUTFITS, SKINS, shade } from './palette';
import { STAND, applyPose, collect, joints, mix, type Pose } from './pose';
import { Weapon } from './Weapon';

const S = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

/** Membre effilé, avec une ombre côté dos et un filet de lumière côté face. */
function Limb({ len, a, b, fill }: { len: number; a: number; b: number; fill: string }) {
  const h = a / 2, k = b / 2;
  return <g>
    <path d={`M${-h} 0A${h} ${h} 0 0 1 ${h} 0C${h + 1.5} ${len * 0.4} ${k} ${len * 0.7} ${k} ${len}A${k} ${k} 0 0 1 ${-k} ${len}C${-k} ${len * 0.7} ${-h - 1.5} ${len * 0.4} ${-h} 0Z`} fill={fill} {...S} />
    <path d={`M${-h + 1.6} -1C${-h} ${len * 0.4} ${-k + 1.4} ${len * 0.7} ${-k + 1.4} ${len}H${-k * 0.1}C${-k * 0.1} ${len * 0.6} ${-h * 0.35} ${len * 0.4} ${-h * 0.25} -1Z`} fill={shade(fill, -0.32)} opacity={0.75} />
  </g>;
}

function Hair({ kind, color, layer }: { kind: number; color: string; layer: 'back' | 'front' }) {
  const dark = shade(color, -0.35);
  if (layer === 'back') {
    if (kind === 3) return <path d="M-20 -46C-46 -62 -56 -34 -44 -8C-40 -16 -34 -22 -26 -24Z" fill={dark} {...S} />;
    if (kind === 4) return <path d="M-24 -48C-44 -30 -42 2 -34 22C-24 20 -10 16 -6 6L-4 -40Z" fill={dark} {...S} />;
    if (kind === 6) return <g fill={dark} {...S}><path d="M-22 -30C-36 -20 -38 -4 -34 20L-26 22C-26 4 -24 -8 -14 -18Z" /><path d="M-35 16L-25 18L-29 32Z" fill="#f2a423" /></g>;
    return null;
  }
  switch (kind) {
    case 0: return <path d="M-22 -38C-18 -56 4 -62 18 -50" fill="none" stroke={dark} strokeWidth={2} opacity={0.35} strokeLinecap="round" />;
    case 1: return <path d="M-26 -22C-34 -52 -8 -68 12 -62C26 -58 29 -48 27 -42C16 -48 6 -46 -4 -42C-10 -38 -12 -32 -13 -24L-19 -14Z" fill={color} {...S} />;
    case 2: return <g fill={color} {...S}>{[[-24, -26, 9], [-26, -40, 10], [-16, -53, 11], [0, -58, 11], [15, -54, 10], [24, -45, 7]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}<path d="M-20 -26C-20 -46 0 -52 20 -45C8 -43 -8 -40 -13 -22Z" stroke="none" /></g>;
    case 3: return <g><path d="M-26 -22C-32 -50 -8 -66 12 -61C25 -57 28 -49 27 -43C10 -50 -8 -44 -14 -24L-19 -15Z" fill={color} {...S} /><path d="M-30 -50L-18 -56L-14 -44L-26 -38Z" fill="#f2a423" {...S} /></g>;
    case 4: return <path d="M-29 4C-38 -46 -14 -68 12 -62C25 -58 29 -49 27 -42C12 -50 -2 -44 -10 -32C-13 -20 -13 -4 -18 8Z" fill={color} {...S} />;
    case 5: return <g><path d="M-22 -38C-18 -56 4 -62 18 -50" fill="none" stroke={dark} strokeWidth={2} opacity={0.35} /><path d="M-26 -24L-40 -34L-30 -42L-38 -56L-22 -58L-20 -74L-6 -66L4 -80L12 -66L26 -70L24 -48C10 -56 -10 -52 -18 -30Z" fill={color} {...S} /></g>;
    default: return <g><path d="M-26 -20C-34 -50 -8 -66 12 -61C25 -57 28 -49 27 -43C12 -50 -6 -45 -13 -24L-19 -13Z" fill={color} {...S} /><path d="M-22 -36C-10 -52 10 -56 24 -49M-24 -28C-14 -44 0 -50 14 -49" fill="none" stroke={dark} strokeWidth={2.4} /></g>;
  }
}

function Beard({ kind, color }: { kind: number; color: string }) {
  if (kind === 1) return <path d="M-10 -14C-6 4 14 8 24 -6C18 -2 8 -4 2 -12Z" fill={color} opacity={0.35} />;
  if (kind === 2) return <path d="M-14 -20C-12 0 0 9 12 8C23 6 27 -4 26 -12C20 -8 8 -8 2 -14C-4 -18 -8 -20 -14 -20Z" fill={color} {...S} strokeWidth={2.4} />;
  if (kind === 3) return <path d="M-15 -22C-16 4 -4 30 8 34C20 26 29 4 26 -12C20 -8 8 -8 2 -14C-4 -19 -8 -22 -15 -22Z" fill={color} {...S} strokeWidth={2.4} />;
  if (kind === 4) return <path d="M4 -13C10 -18 16 -17 18 -14C22 -17 28 -15 32 -9C26 -8 21 -8 18 -10C12 -7 6 -8 4 -13Z" fill={color} {...S} strokeWidth={2.2} />;
  return null;
}

/** Visage de trois quarts : quatre caractères, reconnaissables aux sourcils, aux yeux et à la bouche. */
function Face({ a, skin, hair }: { a: Appearance; skin: string; hair: string }) {
  const eye = EYES[a.eyes]!;
  const f = [
    { brow: 'M-2 -40L10 -36M17 -36L26 -39', lid: 1, mouth: 'M8 -9H19', nose: 'M17 -31L24 -19H16' },
    { brow: 'M-3 -43L11 -35M16 -35L27 -42', lid: 0.62, mouth: 'M6 -7C11 -12 17 -12 21 -8', nose: 'M17 -31L26 -20L16 -18' },
    { brow: 'M-2 -38C2 -43 8 -42 11 -39M17 -42C21 -45 25 -43 27 -40', lid: 0.85, mouth: 'M7 -10C12 -5 19 -6 23 -13', nose: 'M17 -31C20 -26 24 -22 23 -19H16' },
    { brow: 'M-2 -41C2 -44 7 -44 11 -41M17 -41C20 -43 24 -43 26 -41', lid: 1.12, mouth: 'M9 -9C12 -7 16 -7 19 -9', nose: 'M18 -30C24 -24 26 -18 16 -18' },
  ][a.face]!;
  return <g>
    <path d="M-24 -34C-24 -56 -6 -62 8 -60C22 -58 28 -46 27 -32C29 -22 28 -8 20 -1C13 5 2 5 -6 -2C-12 -7 -15 -12 -17 -18C-22 -20 -24 -26 -24 -34Z" fill={skin} {...S} />
    <path d="M-22 -34C-22 -46 -16 -54 -8 -57C-14 -44 -12 -22 -2 -6L-6 -4C-12 -9 -14 -14 -15 -19C-20 -21 -22 -27 -22 -34Z" fill={shade(skin, -0.32)} opacity={0.7} />
    <path d="M-20 -33C-27 -36 -29 -24 -21 -20C-18 -19 -16 -21 -16 -24" fill={skin} {...S} strokeWidth={2.4} />
    {a.marking === 3 && <g fill="#d63a2c" opacity={0.9}><path d="M-8 -24L9 -20V-15L-6 -18Z" /><path d="M20 -21L28 -23L27 -18L20 -16Z" /></g>}
    {a.marking === 5 && <g fill="#0e9f9c"><path d="M8 -58L16 -57L14 -40L10 -40Z" /><circle cx={0} cy={-18} r={2.6} /><circle cx={6} cy={-15} r={2} /></g>}
    <Beard kind={a.beard} color={hair} />
    <g><ellipse cx={5} cy={-29} rx={6} ry={5.6 * f.lid} fill="#fffaf0" stroke={INK} strokeWidth={2} /><circle cx={7.4} cy={-29} r={3.3} fill={eye} /><circle cx={8} cy={-29} r={1.7} fill={INK} /><circle cx={8.8} cy={-30.6} r={1} fill="#fff" />
      <ellipse cx={21.5} cy={-29} rx={4.4} ry={5.2 * f.lid} fill="#fffaf0" stroke={INK} strokeWidth={2} /><circle cx={23} cy={-29} r={2.9} fill={eye} /><circle cx={23.4} cy={-29} r={1.5} fill={INK} /><circle cx={24} cy={-30.4} r={0.9} fill="#fff" /></g>
    <path d={f.nose} fill={shade(skin, 0.12)} stroke={INK} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    <path d={f.brow} fill="none" stroke={shade(hair, -0.3)} strokeWidth={4} strokeLinecap="round" />
    <path d={f.mouth} fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
    {a.marking === 1 && <path d="M-8 -20L4 -10M-5 -13L-1 -18M-1 -10L3 -15" fill="none" stroke="#a83a34" strokeWidth={2.4} strokeLinecap="round" />}
    {a.marking === 2 && <path d="M1 -48L9 -14" fill="none" stroke="#a83a34" strokeWidth={2.8} strokeLinecap="round" />}
  </g>;
}

function Helmet({ style, outfit }: { style: StyleId; outfit: string }) {
  if (style === 'muraille') return <g>
    <path d="M-30 -52C-38 -86 4 -104 34 -72C22 -78 4 -76 -6 -62Z" fill={outfit} {...S} /><path d="M-22 -66C-12 -82 8 -88 24 -76" fill="none" stroke={shade(outfit, 0.45)} strokeWidth={3} strokeLinecap="round" />
    <path d="M-29 -20C-34 -58 -8 -70 10 -66C28 -62 32 -50 31 -42L-6 -40L-8 -2L-20 -6Z" fill="#d79a3a" {...S} /><path d="M-24 -40C-20 -58 0 -63 16 -58" fill="none" stroke="#ffe39a" strokeWidth={4} strokeLinecap="round" /><path d="M-32 -44H35V-37H-30Z" fill="#b5722a" {...S} />
  </g>;
  if (style === 'secutor') return <g>
    <path d="M-30 -16C-38 -58 -10 -72 10 -68C32 -64 36 -44 32 -24L30 -42C20 -46 4 -46 -8 -41L-9 2C-20 2 -28 -4 -30 -16Z" fill="#9db0bb" {...S} /><path d="M-24 -38C-20 -58 0 -64 16 -58" fill="none" stroke="#eef6f6" strokeWidth={4.5} strokeLinecap="round" /><path d="M-16 -68C-6 -80 12 -80 22 -64L14 -66C4 -70 -6 -70 -16 -68Z" fill="#6f8794" {...S} />{[-30, -20, -10].map((y) => <circle key={y} cx={-15} cy={y} r={2.2} fill={INK} />)}
  </g>;
  if (style === 'retiaire') return <g><path d="M-25 -44C-10 -52 12 -53 28 -46L28 -39C12 -45 -8 -44 -25 -36Z" fill={outfit} {...S} strokeWidth={2.4} /><path d="M-24 -42L-42 -36L-38 -28L-48 -18L-24 -34Z" fill={outfit} {...S} strokeWidth={2.4} /></g>;
  return <g><path d="M-26 -34C-30 -60 -6 -70 10 -66C24 -63 29 -52 28 -43C12 -49 -8 -46 -14 -34Z" fill="#8c5130" {...S} /><path d="M-4 -67L4 -47M-28 -42C-12 -52 12 -54 28 -45" fill="none" stroke="#f0b83c" strokeWidth={4} /></g>;
}

function OffHand({ style, outfit, weapon }: { style: StyleId; outfit: string; weapon: string }) {
  const light = shade(outfit, 0.4);
  if (style === 'muraille') return <g transform="rotate(8)"><path d="M-22 -60C-8 -68 12 -68 24 -58C28 -20 28 24 24 58C10 66 -8 66 -22 58C-26 20 -26 -22 -22 -60Z" fill={outfit} {...S} strokeWidth={3.4} /><path d="M-18 -56C-20 -20 -20 20 -18 54C-12 57 -6 58 -2 58V-61C-8 -61 -14 -59 -18 -56Z" fill={shade(outfit, -0.3)} opacity={0.65} /><path d="M2 -60V60M-23 0H26" stroke="#f0b83c" strokeWidth={5} /><path d="M2 -44L12 -28H-8ZM2 44L12 28H-8Z" fill={light} /><circle cx={2} r={11} fill="#d79a3a" {...S} /><circle cx={0} cy={-3} r={3.6} fill="#ffe39a" /></g>;
  if (style === 'secutor') return <g transform="rotate(8)"><ellipse rx={25} ry={34} fill={outfit} {...S} strokeWidth={3.4} /><path d="M-3 -31C-30 -26 -30 26 -3 31C-14 14 -14 -14 -3 -31Z" fill={shade(outfit, -0.3)} opacity={0.7} /><ellipse rx={18} ry={26} fill="none" stroke="#dfe7ea" strokeWidth={3} /><circle r={9} fill="#9db0bb" {...S} /><circle cx={-2} cy={-3} r={3} fill="#eef6f6" /></g>;
  if (style === 'retiaire') return <g data-net=""><path d="M-8 -4C-18 14 -14 42 0 52C16 44 20 16 8 -4Z" fill="#cdb27e" fillOpacity={0.55} {...S} strokeWidth={2.4} /><path d="M-10 10L10 34M-12 24L4 46M10 8L-10 34M14 22L-4 46" stroke="#7a5a30" strokeWidth={2} />{[[-10, 44], [2, 53], [13, 40]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={3.4} fill="#6d6f7d" stroke={INK} strokeWidth={2} />)}</g>;
  const w = WEAPONS[weapon]!;
  return <Weapon category={w.category} rarity={w.rarity} />;
}

export interface GladiatorProps { appearance: Appearance; style: StyleId; weapon: string; helmet?: boolean; pose?: Pose }

/** Marionnette complète, pieds à l'origine, tournée vers la droite, haute d'environ 200 unités. */
export function GladiatorBody({ appearance: a, style, weapon, helmet = false, pose = STAND }: GladiatorProps) {
  const j = joints(pose);
  const skin = SKINS[a.skin]!, hair = HAIRS[a.hairColor]!, outfit = OUTFITS[a.outfit]!;
  const w = WEAPONS[weapon]!;
  const heavy = style === 'muraille' || style === 'secutor';
  const k = [0.88, 1, 1.18][a.build]!;
  const metal = style === 'muraille' ? '#d79a3a' : '#9db0bb';
  const back = shade(skin, -0.16);
  const hand = (c: string) => <circle cy={26} r={8 * Math.min(1.08, k)} fill={c} {...S} />;
  const foot = (c: string) => <g><path d="M-8 30C-8 38 -9 44 -9 47H17C18 40 8 36 6 30Z" fill={c} {...S} /><path d="M-9 44H18V48H-9Z" fill="#6b3a22" stroke={INK} strokeWidth={2} /><path d="M-8 32L7 36M-8 38L10 41" stroke="#6b3a22" strokeWidth={3} /></g>;
  const greave = <path d="M-11 4C-3 -1 7 -1 11 4L8 30C2 33 -4 33 -9 30Z" fill={metal} {...S} />;
  const tw = 19 * k;
  return <g data-j="root" transform={j.root}>
    <g data-j="legs" transform={j.legs}>
      <g data-j="bThigh" transform={j.bThigh}><Limb len={38} a={25 * k} b={18 * k} fill={back} /><g data-j="bShin" transform={j.bShin}><Limb len={34} a={19 * k} b={12} fill={back} />{foot(back)}</g></g>
    </g>
    <g data-j="torso" transform={j.torso}>
      <g data-j="bArm" transform={j.bArm}><Limb len={27} a={16 * k} b={13 * k} fill={back} /><g data-j="bFore" transform={j.bFore}><Limb len={24} a={13 * k} b={10} fill={back} />{hand(back)}<g data-j="off" transform={j.off}><OffHand style={style} outfit={outfit} weapon={weapon} /></g></g></g>
    </g>
    <g data-j="legs" transform={j.legs}>
      <g data-j="fThigh" transform={j.fThigh}><Limb len={38} a={27 * k} b={19 * k} fill={skin} /><g data-j="fShin" transform={j.fShin}><Limb len={34} a={20 * k} b={13} fill={skin} />{foot(skin)}{heavy && greave}</g></g>
    </g>
    <g data-j="torso" transform={j.torso}>
      <path d={`M${-tw} -44C${-tw - 3} -20 ${-tw + 5} -8 ${-tw + 4} 6H${tw - 2}C${tw - 2} -8 ${tw + 5} -22 ${tw + 1} -44C${tw - 3} -56 ${-tw + 3} -56 ${-tw} -44Z`} fill={skin} {...S} />
      <path d={`M${-tw + 1.5} -44C${-tw - 1} -20 ${-tw + 6} -8 ${-tw + 6} 5H-4C-8 -10 -8 -34 -5 -51C-12 -52 ${-tw + 3} -50 ${-tw + 1.5} -44Z`} fill={shade(skin, -0.32)} opacity={0.65} />
      {a.build < 2 ? <path d={`M2 -36C8 -32 14 -33 ${tw - 2} -36M4 -20H12M4 -12H11`} fill="none" stroke={shade(skin, -0.5)} strokeWidth={2.2} strokeLinecap="round" /> : <path d="M0 -36C8 -31 14 -32 20 -36M4 -16C10 -12 16 -12 20 -16" fill="none" stroke={shade(skin, -0.5)} strokeWidth={2.2} strokeLinecap="round" />}
      {heavy
        ? <g><path d={`M${-tw - 1} -46C${-tw - 4} -26 ${-tw + 4} -12 ${-tw + 3} -4H${tw - 1}C${tw} -14 ${tw + 6} -26 ${tw + 2} -46L10 -52C6 -44 -4 -44 -8 -52Z`} fill={style === 'muraille' ? outfit : metal} {...S} /><path d={`M${-tw + 1} -45C${-tw - 1} -26 ${-tw + 6} -12 ${-tw + 5} -5H-6C-10 -18 -10 -34 -6 -47Z`} fill={shade(style === 'muraille' ? outfit : metal, -0.35)} opacity={0.6} /><path d={`M${-tw + 1} -32H${tw + 3}M${-tw + 3} -20H${tw + 1}`} stroke={style === 'muraille' ? '#f0b83c' : '#6f8794'} strokeWidth={3} /></g>
        : <path d={`M${-tw} -42L${tw - 3} -4L${tw - 6} 4L${-tw + 2} -30Z`} fill={style === 'retiaire' ? '#8c5130' : outfit} {...S} strokeWidth={2.4} />}
      <path d={`M${-tw + 1} -4H${tw}L${tw + 6} 20L${tw - 5} 27L8 21L-2 29L-12 22L${-tw - 4} 25Z`} fill={outfit} {...S} />
      <path d={`M${-tw + 2} 0H-6L-9 21L-13 20L${-tw - 2} 23Z`} fill={shade(outfit, -0.35)} opacity={0.6} />
      <path d={`M${-tw - 1} -7H${tw + 2}V2H${-tw - 1}Z`} fill="#8c5130" {...S} /><circle cx={tw * 0.45} cy={-2.5} r={5.5} fill="#f0b83c" {...S} strokeWidth={2.2} />
      <path d="M-7 -60H9V-48C5 -44 -4 -44 -7 -48Z" fill={shade(skin, -0.22)} {...S} />
      <g data-j="head" transform={j.head}><g transform="translate(0 6)">
        {!(helmet && heavy) && <Hair kind={a.hair} color={hair} layer="back" />}
        <Face a={a} skin={skin} hair={hair} />
        {!(helmet && style !== 'retiaire') && <Hair kind={a.hair} color={hair} layer="front" />}
        {helmet && <Helmet style={style} outfit={outfit} />}
      </g></g>
      <g data-j="fArm" transform={j.fArm}><Limb len={27} a={18 * k} b={14 * k} fill={skin} />
        {a.marking === 4 && <path d="M-6 10L0 5L6 10M-6 16L0 11L6 16" fill="none" stroke="#24508a" strokeWidth={2.6} strokeLinecap="round" />}
        {style !== 'dimachaerus' && <path d={`M${-11 * k} -6C${-8 * k} -14 ${8 * k} -14 ${11 * k} -6L${10 * k} 9C4 13 -4 13 ${-10 * k} 9Z`} fill={style === 'retiaire' ? '#d79a3a' : metal} {...S} />}
        <g data-j="fFore" transform={j.fFore}><g data-j="wep" transform={j.wep}><Weapon category={w.category} rarity={w.rarity} /></g><Limb len={24} a={14 * k} b={11} fill={skin} /><path d="M-7 8H7L6.5 20H-6.5Z" fill="#8c5130" {...S} strokeWidth={2.4} />{hand(skin)}</g>
      </g>
    </g>
  </g>;
}

export type Mood = 'repos' | 'fier' | 'pret';
/** Portrait en pied animé doucement, pour les écrans hors combat. */
export function GladiatorFigure({ mood = 'repos', flip = false, label, crop, ...props }: GladiatorProps & { mood?: Mood; flip?: boolean; label?: string; crop?: 'buste' }) {
  const ref = useRef<SVGSVGElement>(null);
  const shadow = useId();
  const long = ['trident', 'lance'].includes(WEAPONS[props.weapon]!.category);
  const base: Pose = {
    ...STAND, wep: long ? 128 : 74, fFore: long ? 40 : 26, off: props.style === 'retiaire' ? -20 : props.style === 'dimachaerus' ? 74 : -30,
    ...(mood === 'fier' ? { fArm: 84, fFore: 74, wep: long ? 20 : 8, head: -6, lean: -4, fThigh: 15, bThigh: -16 } : mood === 'pret' ? { lean: 7, fThigh: 24, fShin: -22, bThigh: -20, bShin: -10, y: 4, fFore: 60, wep: long ? 38 : 60 } : {}),
  };
  const baseRef = useRef(base); baseRef.current = base;
  useEffect(() => {
    if (!ref.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const nodes = collect(ref.current);
    let raf = 0;
    const loop = (t: number) => {
      const b = baseRef.current;
      const s = Math.sin(t / 620);
      applyPose(nodes, mix(b, { lean: b.lean + s * 1.3, head: b.head - s * 1.8, fArm: b.fArm + s * 2.4, bArm: b.bArm - s * 2, sy: 1 + s * 0.008, y: b.y }, 1));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [props.style, props.weapon, props.appearance.marking]);
  const box = crop === 'buste' ? '-46 -214 92 92' : '-92 -262 184 276';
  return <svg ref={ref} viewBox={box} className={`figure ${crop ?? ''}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    <defs><radialGradient id={shadow}><stop offset="0" stopColor={INK} stopOpacity=".45" /><stop offset="1" stopColor={INK} stopOpacity="0" /></radialGradient></defs>
    {!crop && <ellipse rx={62} ry={11} fill={`url(#${shadow})`} />}
    <g transform={flip ? 'scale(-1 1)' : undefined}><GladiatorBody {...props} pose={base} /></g>
  </svg>;
}
export const isLong = (weapon: string) => CATEGORIES[WEAPONS[weapon]!.category].reach > 2;
