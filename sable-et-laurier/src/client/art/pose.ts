/**
 * Squelette des gladiateurs. Angles en degrés : 0 = membre qui pend, positif = vers l'avant.
 * Une pose est appliquée en posant un attribut transform sur chaque articulation, sans passer par React.
 */
export interface Pose {
  x: number; y: number; rot: number; sx: number; sy: number;
  lean: number; head: number;
  fArm: number; fFore: number; wep: number;
  bArm: number; bFore: number; off: number;
  fThigh: number; fShin: number; bThigh: number; bShin: number;
  alpha: number;
}
export const STAND: Pose = { x: 0, y: 0, rot: 0, sx: 1, sy: 1, lean: 0, head: 0, fArm: 8, fFore: 22, wep: 60, bArm: 14, bFore: 34, off: 40, fThigh: 13, fShin: -9, bThigh: -15, bShin: -5, alpha: 1 };
export const GUARD: Pose = { ...STAND, y: 5, lean: 9, head: -5, fArm: -14, fFore: 82, wep: 62, bArm: 42, bFore: 46, off: 30, fThigh: 30, fShin: -28, bThigh: -24, bShin: -16 };

const KEYS = Object.keys(STAND) as (keyof Pose)[];
export function mix(a: Pose, b: Partial<Pose>, t: number): Pose {
  const out = { ...a };
  for (const k of KEYS) if (b[k] !== undefined) out[k] = a[k] + (b[k]! - a[k]) * t;
  return out;
}
export const ease = (t: number) => t * t * (3 - 2 * t);
export const snap = (t: number) => 1 - (1 - t) * (1 - t) * (1 - t);
export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

export const HIP = -80;
const J = {
  shoulderF: [-7, -48], shoulderB: [10, -48], elbow: [0, 27], hand: [0, 26], neck: [2, -56],
  hipF: [-6, 0], hipB: [7, 0], knee: [0, 38],
} as const;
const at = (p: readonly [number, number], a: number) => `translate(${p[0]} ${p[1]}) rotate(${(-a).toFixed(2)})`;

/** Transform de chaque articulation, utilisé au rendu initial comme à chaque image. */
export function joints(p: Pose): Record<string, string> {
  return {
    root: `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${p.rot.toFixed(2)}) scale(${p.sx.toFixed(3)} ${p.sy.toFixed(3)})`,
    torso: `translate(0 ${HIP}) rotate(${p.lean.toFixed(2)})`,
    legs: `translate(0 ${HIP})`,
    head: `translate(${J.neck[0]} ${J.neck[1]}) rotate(${p.head.toFixed(2)})`,
    fArm: at(J.shoulderF, p.fArm), fFore: at(J.elbow, p.fFore), wep: at(J.hand, p.wep),
    bArm: at(J.shoulderB, p.bArm), bFore: at(J.elbow, p.bFore), off: at(J.hand, p.off),
    fThigh: at(J.hipF, p.fThigh), fShin: at(J.knee, p.fShin),
    bThigh: at(J.hipB, p.bThigh), bShin: at(J.knee, p.bShin),
  };
}
export function applyPose(nodes: Joint[], p: Pose) {
  const t = joints(p);
  for (const [name, node] of nodes) {
    node.setAttribute('transform', t[name]!);
    if (name === 'root') node.setAttribute('opacity', p.alpha.toFixed(2));
  }
}
export type Joint = [string, SVGGElement];
/** Une liste et non une table : `legs` et `torso` existent en deux exemplaires, derrière et devant le corps. */
export const collect = (root: Element): Joint[] => [...root.querySelectorAll<SVGGElement>('[data-j]')].map((n) => [n.dataset.j!, n]);
