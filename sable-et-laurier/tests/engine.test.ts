import { describe, expect, it } from 'vitest';
import { COMBAT, ENGINE_VERSION, PROGRESS } from '../src/shared/balance';
import { SKILLS, WEAPONS } from '../src/shared/content';
import { simulateFight } from '../src/shared/engine';
import { behaviorIds, makeBot, styleIds } from '../src/shared/generate';
import { createRng, fingerprint } from '../src/shared/rng';
import type { FightInput, FighterSpec, StyleId } from '../src/shared/types';

const duel = (a: FighterSpec, b: FighterSpec, seed: number): FightInput => ({ engine: ENGINE_VERSION, seed, arena: 'port', fighters: [a, b] });
const random = (i: number) => { const r = createRng(i); const level = 1 + (i % 10); return duel(makeBot(r, level), makeBot(r, level), i * 97); };
const bot = (seed: number, level: number, fix: Partial<FighterSpec> = {}) => ({ ...makeBot(createRng(seed), level), ...fix });

describe('moteur de combat', () => {
  it('rejoue exactement le même combat à partir de la même entrée', () => {
    for (let i = 0; i < 50; i++) {
      const input = random(i);
      const a = simulateFight(input);
      const b = simulateFight(JSON.parse(JSON.stringify(input)));
      expect(b).toEqual(a);
    }
    expect(simulateFight({ ...random(3), seed: 1 }).digest).not.toBe(simulateFight({ ...random(3), seed: 2 }).digest);
  });

  it('garde une empreinte stable tant que ENGINE_VERSION ne change pas', () => {
    // Si ce test échoue, le déroulé des combats a changé : augmenter ENGINE_VERSION, puis mettre à jour l'empreinte.
    const all = Array.from({ length: 60 }, (_, i) => simulateFight(random(i)).digest).join();
    expect([ENGINE_VERSION, fingerprint(all)]).toMatchInlineSnapshot(`
      [
        1,
        "9a69daba",
      ]
    `);
  });

  it('respecte les invariants du déroulé', () => {
    for (let i = 0; i < 400; i++) {
      const input = random(i);
      const r = simulateFight(input);
      let last = 0;
      const hp = [...r.maxHp];
      const stunnedUntil = [0, 0];
      for (const e of r.events) {
        expect(e.t).toBeGreaterThanOrEqual(last);
        last = e.t;
        if (e.k === 'move') { expect(e.to).toBeGreaterThanOrEqual(0); expect(e.to).toBeLessThanOrEqual(COMBAT.arenaLength); }
        if (e.k === 'hit') { expect(e.dmg).toBeGreaterThanOrEqual(0); expect(e.hp).toBeLessThanOrEqual(hp[1 - e.s]!); hp[1 - e.s] = e.hp; }
        if (e.k === 'bleed') hp[e.s] = e.hp;
        if (e.k === 'survive') hp[e.s] = e.hp;
        if (e.k === 'rest') hp[e.s] = r.maxHp[e.s]!;
        if (e.k === 'swing') expect(e.t).toBeGreaterThanOrEqual(stunnedUntil[e.s]!);
        if (e.k === 'status' && e.id === 'etourdi') stunnedUntil[e.s] = e.t + e.dur;
      }
      const end = r.events.at(-1)!;
      expect(end.k).toBe('end');
      expect(r.events.filter((e) => e.k === 'end')).toHaveLength(1);
      expect(r.duration).toBeLessThanOrEqual(COMBAT.maxDurationMs);
      if (r.reason === 'ko') expect(r.hp[1 - r.winner]).toBe(0);
      expect(r.hp[r.winner]).toBeGreaterThan(0);
    }
  });

  it('dure entre 30 secondes et 2 minutes dans la grande majorité des cas', () => {
    const d = Array.from({ length: 600 }, (_, i) => simulateFight(random(i)).duration).sort((a, b) => a - b);
    expect(d.at(-1)).toBeLessThanOrEqual(120_000);
    expect(d.filter((x) => x < 30_000).length / d.length).toBeLessThan(0.12);
  });

  it('déclenche chaque compétence active et le dernier souffle une seule fois', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 500; i++) {
      const r = simulateFight(random(i));
      const survives = [0, 0];
      for (const e of r.events) {
        if (e.k === 'skill') seen.add(e.id);
        if (e.k === 'survive') survives[e.s]!++;
      }
      expect(Math.max(...survives)).toBeLessThanOrEqual(1);
    }
    expect([...seen].sort()).toEqual(Object.values(SKILLS).filter((s) => s.kind === 'active').map((s) => s.id).sort());
  });

  it('récompense la préparation : plus de points donne plus de victoires', () => {
    let wins = 0;
    for (let i = 0; i < 400; i++) {
      const a = bot(i, 5); const b = { ...a, stats: { force: a.stats.force - 2, endurance: a.stats.endurance - 2, agilite: a.stats.agilite - 2 } };
      if (simulateFight(duel(a, b, i)).winner === 0) wins++;
    }
    expect(wins / 400).toBeGreaterThan(0.65);
  });
});

describe('équilibre', () => {
  const N = 1200;
  const fight = (pickA: (i: number) => FighterSpec, i: number) => {
    const level = [1, 4, 7, 10][i % 4]!;
    const a = pickA(i), b = bot(i * 13 + 5, level);
    const flip = i % 8 >= 4;
    const w = simulateFight(flip ? duel(b, a, i) : duel(a, b, i)).winner;
    return (w === 0) !== flip;
  };
  const styled = (style: StyleId, i: number) => {
    for (let k = i * 101; ; k++) { const f = bot(k, [1, 4, 7, 10][i % 4]!); if (f.style === style) return f; }
  };
  it.each(styleIds)('%s gagne entre 42 et 58 %% de ses combats', (style) => {
    let wins = 0;
    for (let i = 0; i < N; i++) if (fight(() => styled(style, i), i)) wins++;
    expect(wins / N).toBeGreaterThan(0.42);
    expect(wins / N).toBeLessThan(0.58);
  });
  it.each(behaviorIds)('la consigne %s gagne entre 38 et 60 %% de ses combats', (behavior) => {
    let wins = 0;
    for (let i = 0; i < N; i++) if (fight(() => bot(i * 7 + 1, [1, 4, 7, 10][i % 4]!, { behavior }), i)) wins++;
    expect(wins / N).toBeGreaterThan(0.38);
    expect(wins / N).toBeLessThan(0.6);
  });
});

it('les données sont cohérentes', () => {
  expect(Object.keys(WEAPONS)).toHaveLength(28);
  expect(new Set(Object.values(WEAPONS).map((w) => w.name)).size).toBe(28);
  expect(Object.values(WEAPONS).every((w) => w.level <= PROGRESS.maxLevel && w.min < w.max)).toBe(true);
});
