import { CATEGORIES, WEAPONS } from '../../shared/content';
import type { AttackKind, FightInput, FightResult, Side } from '../../shared/types';
import { COMBAT } from '../../shared/balance';
import { GUARD, clamp01, ease, mix, snap, type Pose } from '../art/pose';

/** Transforme les événements du moteur en pistes d'animation que l'on peut lire à n'importe quel instant. */
export const UNIT = 74;

type Clip =
  | { k: 'swing'; t: number; end: number; atk: AttackKind; dur: number; n: number }
  | { k: 'guard' | 'rest' | 'stun' | 'block' | 'fall' | 'win'; t: number; end: number }
  | { k: 'cast'; t: number; end: number; id: string };
interface Step { t: number; end: number; from: number; to: number; push: boolean }
interface Jolt { t: number; dur: number; kind: 'hit' | 'heavy' | 'dodge' }
interface Track { clips: Clip[]; steps: Step[]; jolts: Jolt[]; long: boolean; dual: boolean; shield: boolean; status: { id: string; t: number; end: number }[] }

/** Une parade ou une esquive garantie se consomme avant la fin de sa durée. */
function endStatus(tr: Track, id: string, t: number) {
  for (const s of tr.status) if (s.id === id && s.t <= t && s.end > t) s.end = t;
}

export function buildTracks(input: FightInput, result: FightResult): [Track, Track] {
  const tracks = input.fighters.map((f): Track => ({
    clips: [], steps: [], jolts: [], status: [],
    long: CATEGORIES[WEAPONS[f.weapon]!.category].reach > 2, dual: f.style === 'dimachaerus', shield: f.style === 'muraille' || f.style === 'secutor',
  })) as [Track, Track];
  const x = [...COMBAT.startPositions];
  const counts = [0, 0];
  for (const e of result.events) {
    if (e.k === 'end') {
      tracks[e.winner].clips.push({ k: 'win', t: e.t + 350, end: Infinity });
      if (e.reason === 'ko') tracks[(1 - e.winner) as Side].clips.push({ k: 'fall', t: e.t, end: Infinity });
      continue;
    }
    if (e.k === 'fever') continue;
    const me = tracks[e.s], foe = tracks[(1 - e.s) as Side];
    switch (e.k) {
      case 'move': me.steps.push({ t: e.t, end: e.t + e.dur, from: x[e.s]!, to: e.to, push: e.why === 'pousse' }); x[e.s] = e.to; break;
      case 'swing': me.clips.push({ k: 'swing', t: e.t, dur: e.dur, end: e.t + e.dur + (e.atk === 'danse' ? 830 : 380), atk: e.atk, n: counts[e.s]!++ }); break;
      case 'hit':
        if (e.atk === 'riposte' || e.atk === 'centurion') me.clips.push({ k: 'swing', t: e.t - 60, dur: 60, end: e.t + 340, atk: e.atk, n: counts[e.s]!++ });
        if (e.blocked) foe.clips.push({ k: 'block', t: e.t, end: e.t + 280 });
        foe.jolts.push({ t: e.t, dur: e.atk === 'puissant' || e.atk === 'colosse' || e.crit ? 380 : 240, kind: e.atk === 'puissant' || e.atk === 'colosse' || e.crit ? 'heavy' : 'hit' });
        break;
      case 'dodge': endStatus(me, 'ombre', e.t); me.jolts.push({ t: e.t - 90, dur: 420, kind: 'dodge' }); break;
      case 'parry': endStatus(me, 'centurion', e.t); me.clips.push({ k: 'block', t: e.t, end: e.t + 240 }); break;
      case 'guard': me.clips.push({ k: 'guard', t: e.t, end: e.t + e.dur }); break;
      case 'rest': me.clips.push({ k: 'rest', t: e.t, end: e.t + e.dur }); break;
      case 'skill': if (['filet', 'cri', 'ombre', 'parade_centurion'].includes(e.id)) me.clips.push({ k: 'cast', id: e.id, t: e.t, end: e.t + Math.max(650, e.dur + 300) }); break;
      case 'status': me.status.push({ id: e.id, t: e.t, end: e.t + e.dur }); if (e.id === 'etourdi') me.clips.push({ k: 'stun', t: e.t, end: e.t + e.dur }); break;
    }
  }
  for (const tr of tracks) { tr.clips.sort((a, b) => a.t - b.t); tr.jolts.sort((a, b) => a.t - b.t); }
  return tracks;
}

function lastAt<T extends { t: number }>(list: T[], t: number): number {
  let lo = 0, hi = list.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (list[m]!.t <= t) lo = m + 1; else hi = m; }
  return lo - 1;
}

export function positionAt(tr: Track, side: Side, t: number): { x: number; moving: number } {
  const i = lastAt(tr.steps, t);
  if (i < 0) return { x: COMBAT.startPositions[side], moving: 0 };
  const s = tr.steps[i]!;
  if (t >= s.end) return { x: s.to, moving: 0 };
  const u = (t - s.t) / (s.end - s.t);
  return { x: s.from + (s.to - s.from) * (s.push ? snap(u) : u), moving: s.push ? 0 : Math.sign(s.to - s.from) * (side === 0 ? 1 : -1) };
}

/** Enchaîne des poses clés : [instant 0..1, pose partielle]. */
function frames(base: Pose, u: number, keys: [number, Partial<Pose>][]): Pose {
  let prev: Pose = base, at = 0;
  for (const [k, target] of keys) {
    const next = mix(base, target, 1);
    if (u <= k) return mix(prev, next, ease(clamp01((u - at) / (k - at || 1))));
    prev = next; at = k;
  }
  return prev;
}

function swingPose(base: Pose, c: Clip & { k: 'swing' }, t: number, tr: Track): Pose {
  if (c.atk === 'danse') {
    const local = t - c.t;
    if (local < c.dur) return frames(base, local / c.dur, [[1, { lean: 16, fArm: -40, fFore: 95, wep: 70, bArm: -20, bFore: 80, y: 10 }]]);
    const s = Math.sin(((local - c.dur) / 190) * Math.PI);
    const fade = clamp01((c.end - t) / 200);
    return mix(base, { lean: 18 + s * 5, fArm: 55 + s * 40, fFore: 25 - s * 15, wep: 10, bArm: 55 - s * 40, bFore: 25 + s * 15, off: 10, x: 14, fThigh: 40, bThigh: -34 }, fade);
  }
  const hit = c.dur / (c.end - c.t);
  const u = clamp01((t - c.t) / (c.end - c.t));
  const alt = tr.dual && c.n % 2 === 1;
  if (c.atk === 'charge') return frames(base, u, [[hit * 0.25, { lean: 22, y: 12, fArm: -30 }], [hit, { lean: 32, head: -20, fArm: 40, fFore: 60, wep: 10, bArm: 72, bFore: 40, fThigh: 58, bThigh: -48, bShin: -30, x: 12 }], [1, {}]]);
  if (c.atk === 'colosse') return frames(base, u, [[hit * 0.7, { lean: -16, y: -6, fArm: 150, fFore: 40, wep: tr.long ? 10 : 34, bArm: 120, bFore: 40, sy: 1.06, sx: 0.96, fThigh: 40 }], [hit * 0.86, { lean: -18, y: -34, fArm: 160, fFore: 40, wep: tr.long ? 10 : 38, bArm: 126, fThigh: 60, fShin: -60 }], [hit, { lean: 34, y: 12, x: 16, fArm: 58, fFore: 8, wep: 6, bArm: 40, sx: 1.07, sy: 0.93, fThigh: 46, bThigh: -38 }], [hit + (1 - hit) * 0.5, { lean: 34, y: 12, x: 16, fArm: 48, fFore: 8, wep: 0 }], [1, {}]]);
  const heavy = c.atk === 'puissant';
  if (tr.long) return frames(base, u, [
    [hit * 0.7, { lean: heavy ? -14 : -5, x: heavy ? -12 : -6, fArm: -48, fFore: heavy ? 108 : 100, wep: heavy ? 40 : 44, bArm: 60, bFore: 30, fThigh: 24 }],
    [hit, { lean: heavy ? 24 : 16, x: heavy ? 20 : 12, fArm: 74, fFore: 12, wep: heavy ? -18 : -8, bArm: -10, fThigh: heavy ? 52 : 40, bThigh: -36, y: 9 }],
    [hit + (1 - hit) * 0.35, { lean: heavy ? 24 : 15, x: 14, fArm: 70, fFore: 14, wep: heavy ? -18 : -8 }], [1, {}]]);
  if (heavy) return frames(base, u, [
    [hit * 0.72, { lean: -14, y: 0, x: -8, fArm: 132, fFore: 62, wep: 44, bArm: 64, sy: 1.04, fThigh: 34 }],
    [hit, { lean: 28, y: 11, x: 16, fArm: 56, fFore: 6, wep: 14, bArm: 10, sy: 0.95, sx: 1.04, fThigh: 46, bThigh: -36 }],
    [hit + (1 - hit) * 0.4, { lean: 28, x: 15, y: 11, fArm: 34, fFore: 6, wep: 4 }], [1, {}]]);
  if (alt) return frames(base, u, [[hit * 0.65, { lean: 0, bArm: -36, bFore: 96, off: 80 }], [hit, { lean: 18, x: 12, bArm: 80, bFore: 8, off: 6, fArm: -30, fThigh: 40, bThigh: -32 }], [hit + (1 - hit) * 0.35, { lean: 16, x: 10, bArm: 66, bFore: 8, off: -10 }], [1, {}]]);
  return frames(base, u, c.n % 2
    ? [[hit * 0.65, { lean: -4, fArm: -46, fFore: 104, wep: 30 }], [hit, { lean: 17, x: 13, fArm: 80, fFore: 8, wep: 4, fThigh: 42, bThigh: -34, y: 8 }], [hit + (1 - hit) * 0.35, { lean: 15, x: 11, fArm: 74, fFore: 10, wep: 4 }], [1, {}]]
    : [[hit * 0.65, { lean: -7, fArm: 104, fFore: 76, wep: 54 }], [hit, { lean: 18, x: 12, fArm: 62, fFore: 8, wep: 16, fThigh: 40, bThigh: -32, y: 8 }], [hit + (1 - hit) * 0.4, { lean: 18, x: 10, fArm: 36, fFore: 12, wep: 6 }], [1, {}]]);
}

export function poseAt(tr: Track, side: Side, t: number, calm: boolean): Pose {
  const breath = Math.sin(t / 260 + side * 2);
  let base = mix(GUARD, tr.long ? { fArm: -8, fFore: 72, wep: 28, bArm: 30, bFore: 44, off: -30 } : tr.dual ? { bArm: 34, bFore: 58, off: 48 } : tr.shield ? { bArm: 40, bFore: 48, off: -82 } : {}, 1);
  base = mix(base, { lean: base.lean + breath * 1.5, fArm: base.fArm + breath * 3, y: base.y + breath * 0.8 }, 1);

  const { x, moving } = positionAt(tr, side, t);
  if (moving) {
    const s = Math.sin(x * 4.6);
    const c = Math.cos(x * 4.6);
    base = mix(base, { fThigh: 8 + s * 34, fShin: -14 - Math.max(0, c) * 34, bThigh: 8 - s * 34, bShin: -14 - Math.max(0, -c) * 34, y: 3 - Math.abs(c) * 6, lean: moving > 0 ? 13 : -3, fArm: base.fArm - s * 12 }, 1);
  }
  let i = lastAt(tr.clips, t);
  while (i >= 0 && tr.clips[i]!.end <= t) i--;
  // Un clip plus ancien encore ouvert ne doit pas reprendre sous un clip plus récent déjà fini (coup interrompu).
  const c = i >= 0 ? tr.clips[i]! : null;
  const interrupted = c?.k === 'swing' && tr.clips.slice(i + 1).some((n) => n.k === 'stun' && n.t <= t);
  let p = base;
  if (c && !interrupted) {
    const age = t - c.t, left = c.end - t;
    const inOut = (inn: number, out: number) => ease(Math.min(clamp01(age / inn), clamp01(left / out)));
    switch (c.k) {
      case 'swing': p = swingPose(base, c, t, tr); break;
      case 'guard': p = mix(base, tr.shield ? { lean: 4, y: 12, bArm: 62, bFore: 34, off: -90, fArm: -34, fThigh: 40, fShin: -44, head: 4 } : { lean: -6, y: 9, fArm: 62, fFore: 62, wep: tr.long ? -18 : 44, bArm: 58, bFore: 66, off: tr.dual ? 60 : -40, fThigh: 36, fShin: -38 }, inOut(120, 160)); break;
      case 'block': p = mix(base, tr.shield ? { lean: -5, y: 9, x: -7, bArm: 74, bFore: 26, off: -94, head: -6 } : { lean: -10, x: -8, fArm: 74, fFore: 60, wep: tr.long ? -20 : 40, bArm: 60, bFore: 70 }, inOut(40, 200)); break;
      case 'rest': p = mix(base, { lean: 24 + Math.sin(t / 110) * 3, y: 12, head: 12, fArm: 24, fFore: 30, wep: tr.long ? 110 : 30, bArm: 26, bFore: 20, fThigh: 38, fShin: -44 }, inOut(180, 180)); break;
      case 'stun': p = mix(base, { lean: 6 + Math.sin(t / 130) * 10, head: Math.sin(t / 95) * 18, fArm: 14, fFore: 12, wep: tr.long ? 110 : 20, bArm: 12, bFore: 14, y: 8, x: Math.sin(t / 130) * 4 }, inOut(90, 160)); break;
      case 'cast': {
        const u = clamp01(age / (c.end - c.t));
        if (c.id === 'filet') p = frames(base, u, [[0.4, { lean: -14, bArm: -70, bFore: 40, off: 0 }], [0.62, { lean: 22, x: 10, bArm: 104, bFore: 6, off: 0, fThigh: 44 }], [1, {}]]);
        else if (c.id === 'cri') p = frames(base, u, [[0.35, { lean: 14, y: 12, fArm: 10, bArm: 10 }], [0.55, { lean: -16, head: -20, y: -4, fArm: 118, fFore: 40, wep: 10, bArm: 128, bFore: 30, sx: 1.05, sy: 1.05 }], [0.85, { lean: -16, head: -20, y: -2, fArm: 122, fFore: 40, wep: 10, bArm: 132, bFore: 30, sx: 1.05, sy: 1.05 }], [1, {}]]);
        else if (c.id === 'ombre') p = frames(base, u, [[0.4, { lean: 30, y: 22, alpha: 0.35, fThigh: 60, fShin: -80, bThigh: -30 }], [1, { alpha: 0.6 }]]);
        else p = mix(base, { lean: 2, y: 14, bArm: 66, bFore: 30, off: -90, fArm: -50, fThigh: 44, fShin: -50, bThigh: -36 }, inOut(120, 160));
        break;
      }
      case 'fall': {
        const u = clamp01(age / 900);
        const drop = u * u;
        p = mix(base, { rot: -86 * drop + (u > 0.85 ? Math.sin((u - 0.85) * 21) * 4 : 0), x: -34 * u, y: -12 * drop, lean: -8, head: -16, fArm: 120, fFore: 20, wep: 40, bArm: 70, bFore: 10, off: 10, fThigh: 16, fShin: -10, bThigh: 6, bShin: -16 }, ease(clamp01(age / 200)));
        break;
      }
      case 'win': {
        const hop = calm ? 0 : Math.max(0, Math.sin(age / 210)) * 13;
        p = mix(base, { lean: -8, head: -14, y: -hop, fArm: 96, fFore: 72, wep: tr.long ? 10 : 12, bArm: tr.shield ? 50 : 120, bFore: 40, fThigh: 14, fShin: -10, bThigh: -14, bShin: -6 }, ease(clamp01(age / 260)));
        break;
      }
    }
  }
  if (hasStatus(tr, 'entrave', t) && c?.k !== 'fall') p = mix(p, { y: p.y + 9, lean: p.lean + Math.sin(t / 70) * 4, fThigh: 20, bThigh: -10 }, 0.8);
  for (let k = lastAt(tr.jolts, t); k >= 0 && k > lastAt(tr.jolts, t) - 3; k--) {
    const j = tr.jolts[k]!;
    const u = (t - j.t) / j.dur;
    if (u < 0 || u > 1) continue;
    const s = Math.sin(Math.PI * Math.sqrt(u));
    if (j.kind === 'dodge') p = mix(p, { x: p.x - 34 * s, y: p.y - 16 * s, lean: p.lean - 26 * s, head: p.head + 12 * s }, 1);
    else { const m = j.kind === 'heavy' ? 1.7 : 1; p = mix(p, { x: p.x - 9 * m * s, lean: p.lean - 15 * m * s, head: p.head - 13 * m * s, bArm: p.bArm - 12 * s }, 1); }
  }
  return p;
}
export const hasStatus = (tr: Track, id: string, t: number) => tr.status.some((s) => s.id === id && s.t <= t && t < s.end);
export type { Track };
