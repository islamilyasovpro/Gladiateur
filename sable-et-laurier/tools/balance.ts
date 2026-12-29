/**
 * Mesure l'équilibrage : chaque style contre chaque style, puis consignes, répartitions et armes.
 * Usage : npm run balance [combats par duel] [styles|consignes|stats|armes|competences]
 */
import { ENGINE_VERSION, PROGRESS, STYLE_BALANCE } from '../src/shared/balance';
import { CHOICE_SKILLS, titleFor } from '../src/shared/content';
import { simulateFight } from '../src/shared/engine';
import { bestWeapon, behaviorIds, randomAppearance, spread, styleIds } from '../src/shared/generate';
import { createRng, type Rng } from '../src/shared/rng';
import type { FighterSpec } from '../src/shared/types';

const N = Number(process.argv[2] ?? 1500);
const only = process.argv[3];
const section = (name: string, run: () => void) => { if (!only || only === name) run(); };
const LEVELS = [1, 4, 7, 10];
const PROFILES: Record<string, [number, number, number]> = { force: [3, 1, 1], endurance: [1, 3, 1], agilite: [1, 1, 3], equilibre: [1, 1, 1] };

function fighter(rng: Rng, level: number, fix: Partial<FighterSpec> & { profile?: [number, number, number]; must?: string } = {}): FighterSpec {
  const style = fix.style ?? rng.pick(styleIds);
  const pool = CHOICE_SKILLS.filter((s) => s !== fix.must);
  const slots = PROGRESS.skillLevels.filter((l) => l <= level).length;
  const extra = fix.must && slots ? [fix.must] : [];
  while (extra.length < slots) extra.push(pool.splice(rng.int(0, pool.length - 1), 1)[0]!);
  return {
    name: 'x', title: titleFor(level), level, style,
    behavior: fix.behavior ?? rng.pick(behaviorIds),
    stats: spread((level - 1) * PROGRESS.pointsPerLevel + 2, fix.profile ?? rng.pick(Object.values(PROFILES))),
    weapon: fix.weapon ?? bestWeapon(rng.pick(STYLE_BALANCE[style].weapons), level),
    skills: [STYLE_BALANCE[style].signature, ...extra], appearance: randomAppearance(createRng(1)),
  };
}

const durations: number[] = [];
let points = 0, total = 0;
function rate(a: (r: Rng, l: number) => FighterSpec, b: (r: Rng, l: number) => FighterSpec, n = N, levels = LEVELS) {
  let wins = 0;
  for (let i = 0; i < n; i++) {
    const rng = createRng(i * 7919 + 13);
    const level = levels[i % levels.length]!;
    const flip = i % 8 >= 4;
    const A = a(rng, level), B = b(rng, level);
    const r = simulateFight({ engine: ENGINE_VERSION, seed: i * 104729 + 7, arena: 'port', fighters: flip ? [B, A] : [A, B] });
    if ((r.winner === 0) !== flip) wins++;
    durations.push(r.duration); total++; if (r.reason === 'points') points++;
  }
  return wins / n;
}
const pct = (v: number) => `${(v * 100).toFixed(1).padStart(5)} %`;
const any = (r: Rng, l: number) => fighter(r, l);

section('styles', () => {
  console.log('Styles (ligne contre colonne)');
  console.log(''.padEnd(14) + styleIds.map((s) => s.slice(0, 9).padStart(10)).join(''), '   moyenne');
  for (const a of styleIds) {
    const row = styleIds.map((b) => (a === b ? 0.5 : rate((r, l) => fighter(r, l, { style: a }), (r, l) => fighter(r, l, { style: b }))));
    console.log(a.padEnd(14) + row.map((v) => pct(v).padStart(10)).join(''), '  ', pct((row.reduce((x, y) => x + y) - 0.5) / 3));
  }
  console.log('\nStyles par niveau contre tous');
  for (const a of styleIds) console.log(a.padEnd(14), LEVELS.map((l) => `n${l} ${pct(rate((r, x) => fighter(r, x, { style: a }), any, N, [l]))}`).join('  '));
});
section('consignes', () => {
  console.log('\nConsignes contre toutes');
  for (const b of behaviorIds) console.log(b.padEnd(14), pct(rate((r, l) => fighter(r, l, { behavior: b }), any, N * 2)), styleIds.map((s) => `${s.slice(0, 5)} ${pct(rate((r, l) => fighter(r, l, { behavior: b, style: s }), any))}`).join('  '));
});
section('stats', () => {
  console.log('\nRépartitions (niveaux 4, 7, 10)');
  for (const [k, p] of Object.entries(PROFILES)) console.log(k.padEnd(14), pct(rate((r, l) => fighter(r, l, { profile: p }), any, N * 2, [4, 7, 10])), styleIds.map((s) => `${s.slice(0, 5)} ${pct(rate((r, l) => fighter(r, l, { profile: p, style: s }), any, N, [4, 7, 10]))}`).join('  '));
});
section('armes', () => {
  console.log('\nArmes');
  for (const s of styleIds) for (const c of STYLE_BALANCE[s].weapons) console.log(`${s} ${c}`.padEnd(24), pct(rate((r, l) => fighter(r, l, { style: s, weapon: bestWeapon(c, l) }), any)));
});
section('competences', () => {
  console.log('\nCompétences au choix (niveaux 4 et 7)');
  for (const k of CHOICE_SKILLS) console.log(k.padEnd(16), pct(rate((r, l) => fighter(r, l, { must: k }), any, N * 2, [4, 7])));
  console.log('\nÉcart de niveau : +1', pct(rate((r, l) => fighter(r, l + 1), any, N, [1, 4, 7])), ' +2', pct(rate((r, l) => fighter(r, l + 2), any, N, [1, 4, 7])));
});
durations.sort((a, b) => a - b);
const q = (p: number) => (durations[Math.floor(p * (durations.length - 1))]! / 1000).toFixed(0);
console.log(`\nDurée : 5 % ${q(0.05)} s, médiane ${q(0.5)} s, 95 % ${q(0.95)} s ; sous 30 s ${pct(durations.filter((d) => d < 30000).length / total)} ; aux points ${pct(points / total)} (${total} combats)`);
