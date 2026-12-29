import { BEHAVIOR_BALANCE, COMBAT as C, type BehaviorBalance } from './balance';
import { CATEGORIES, SKILLS, WEAPONS, type Trait } from './content';
import { derive, type Derived } from './derive';
import { createRng, fingerprint, type Rng } from './rng';
import type { AttackKind, FightEvent, FightInput, FightResult, FighterSpec, Side, SideTally, StatusId } from './types';

/**
 * Moteur de combat : une simulation déterministe à pas fixe, sans DOM, sans horloge et sans Math.random.
 * Le serveur l'exécute pour décider du résultat, le client l'exécute pour rejouer la scène.
 * N'utiliser que + - * / et Math.min/max/floor/round/abs : Math.pow, exp, sin… peuvent varier d'un
 * navigateur à l'autre et casseraient l'empreinte commune.
 */

type Posture = 'libre' | 'elan' | 'garde' | 'pause' | 'recup';
interface Pending { at: number; atk: AttackKind; mult: number; range: number; heavy: boolean }

interface Fighter {
  side: Side; spec: FighterSpec; d: Derived; w: BehaviorBalance; trait: Trait;
  x: number; hp: number; stamina: number; posture: Posture; busyUntil: number;
  pending: Pending[]; status: Map<StatusId, number>; bleed: { next: number; left: number } | null;
  cooldown: Map<string, number>; usedLastBreath: boolean; safeUntil: number;
  /** Multiplicateur du prochain coup : ouverture gagnée par une garde ou par le Pas de l'Ombre. */
  opening: number;
  lastStaminaSent: number; tally: SideTally;
}

const emptyTally = (): SideTally => ({ swings: 0, hits: 0, crits: 0, damage: 0, dodged: 0, blocked: 0, parried: 0, bleed: 0, stunnedMs: 0, nettedMs: 0, exhausted: 0, guardBreaks: 0, skills: 0 });

function spawn(spec: FighterSpec, side: Side): Fighter {
  const d = derive(spec);
  return {
    side, spec, d, w: BEHAVIOR_BALANCE[spec.behavior], trait: CATEGORIES[WEAPONS[spec.weapon]!.category].trait,
    x: C.startPositions[side], hp: d.maxHp, stamina: C.staminaMax, posture: 'libre', busyUntil: 0,
    pending: [], status: new Map(), bleed: null, cooldown: new Map(), usedLastBreath: false, safeUntil: 0, opening: 1,
    lastStaminaSent: C.staminaMax, tally: emptyTally(),
  };
}

const round2 = (v: number) => Math.round(v * 100) / 100;

export function simulateFight(input: FightInput): FightResult {
  const rng: Rng = createRng(input.seed);
  const events: FightEvent[] = [];
  const both: [Fighter, Fighter] = [spawn(input.fighters[0], 0), spawn(input.fighters[1], 1)];
  let t = 0;
  let winner: Side | null = null;
  let fever = false;

  const other = (f: Fighter) => both[(1 - f.side) as Side];
  const gap = () => Math.abs(both[0].x - both[1].x);
  const has = (f: Fighter, id: StatusId) => (f.status.get(id) ?? 0) > t;
  const knows = (f: Fighter, id: string) => f.spec.skills.includes(id);
  const raging = (f: Fighter) => knows(f, 'rage') && f.hp < f.d.maxHp * 0.35;
  const speedOf = (f: Fighter) => f.d.attackSpeed * (raging(f) ? 1.1 : 1) * (has(f, 'entrave') ? 0.65 : 1);

  function addStatus(f: Fighter, id: StatusId, dur: number) {
    f.status.set(id, t + dur);
    if (id === 'etourdi') {
      f.tally.stunnedMs += dur;
      f.pending = [];
      f.posture = 'libre';
      f.busyUntil = t + dur;
    }
    if (id === 'entrave') f.tally.nettedMs += dur;
    events.push({ t, k: 'status', s: f.side, id, dur });
  }

  function drain(f: Fighter, amount: number) {
    f.stamina = Math.max(0, f.stamina - amount);
  }

  function push(f: Fighter, by: number) {
    const dir = f.side === 0 ? -1 : 1;
    const to = round2(Math.min(C.arenaLength, Math.max(0, f.x + dir * by)));
    if (to === f.x) return;
    f.x = to;
    events.push({ t, k: 'move', s: f.side, to, dur: 220, why: 'pousse' });
  }

  function hurt(target: Fighter, amount: number): number {
    if (t < target.safeUntil) return 0;
    const dmg = Math.max(1, Math.round(amount));
    target.hp = Math.max(0, target.hp - dmg);
    return dmg;
  }

  /** À appeler après avoir émis l'événement qui a causé les dégâts. */
  function checkDown(target: Fighter) {
    if (target.hp > 0 || winner !== null) return;
    if (knows(target, 'dernier_souffle') && !target.usedLastBreath) {
      target.usedLastBreath = true;
      target.hp = Math.round(target.d.maxHp * 0.1);
      target.safeUntil = t + 900;
      events.push({ t, k: 'survive', s: target.side, hp: target.hp });
      return;
    }
    winner = (1 - target.side) as Side;
    events.push({ t, k: 'end', winner, reason: 'ko' });
  }

  function startBleed(f: Fighter) {
    f.bleed = { next: t + C.bleed.everyMs, left: C.bleed.ticks };
    addStatus(f, 'saignement', C.bleed.ticks * C.bleed.everyMs);
  }

  function maybeRiposte(f: Fighter) {
    if (!knows(f, 'riposte') || has(f, 'etourdi') || !rng.chance(0.3)) return;
    strike(f, { at: t, atk: 'riposte', mult: 0.5, range: f.d.reach + 0.6, heavy: false });
  }

  function strike(a: Fighter, p: Pending) {
    const b = other(a);
    if (winner !== null) return;
    a.tally.swings++;
    if (gap() > p.range + 0.35 || rng.chance(C.missChance)) {
      events.push({ t, k: 'miss', s: a.side, atk: p.atk });
      return;
    }
    const counter = p.atk === 'riposte' || p.atk === 'centurion';
    if (!counter && has(b, 'ombre')) {
      b.status.delete('ombre');
      b.opening = 1.4;
      b.tally.dodged++;
      events.push({ t, k: 'dodge', s: b.side, atk: p.atk });
      return;
    }
    if (!counter && has(b, 'centurion')) {
      b.status.delete('centurion');
      b.tally.parried++;
      events.push({ t, k: 'parry', s: b.side, atk: p.atk });
      strike(b, { at: t, atk: 'centurion', mult: 0.7, range: 9, heavy: false });
      if (winner === null) addStatus(a, 'etourdi', 850);
      return;
    }
    const canDodge = !counter && !has(b, 'etourdi') && !has(b, 'entrave');
    if (canDodge && rng.chance(Math.min(0.42, b.d.dodge))) {
      b.tally.dodged++;
      events.push({ t, k: 'dodge', s: b.side, atk: p.atk });
      maybeRiposte(b);
      return;
    }

    let dmg = rng.range(a.d.dmgMin, a.d.dmgMax) * p.mult;
    const crit = rng.chance(a.d.crit);
    if (crit) dmg *= C.critMultiplier;
    if (has(a, 'galvanise')) dmg *= 1.3;
    if (raging(a)) dmg *= 1.25;
    if (knows(a, 'grace') && b.hp < b.d.maxHp * 0.35) dmg *= 1.35;
    dmg *= a.opening;
    a.opening = 1;
    if (t > C.feverAtMs) dmg *= 1 + ((t - C.feverAtMs) / 1000) * C.feverDamagePerSecond;

    const pierce = a.trait === 'perce';
    const guarding = b.posture === 'garde' && b.busyUntil > t;
    let blocked = false;
    let broke = false;
    if (!counter && !has(b, 'etourdi') && (guarding || rng.chance(b.d.block * (pierce ? 0.5 : 1)))) {
      blocked = true;
      const heavy = p.heavy && guarding;
      const reduction = (heavy ? C.guard.heavyReduction : b.d.guardReduction) * (pierce ? 0.75 : 1);
      dmg *= 1 - reduction;
      if (guarding) {
        drain(b, heavy ? C.guard.heavyStamina : C.guard.staminaPerBlock);
        broke = heavy || b.stamina <= 0;
        if (!broke) b.opening = Math.max(b.opening, C.guard.advantage);
      }
    }
    const armor = pierce ? (knows(b, 'bronze') ? 0.1 : 0) : b.d.armor;
    const dealt = hurt(b, dmg * (1 - armor));

    a.tally.hits++;
    a.tally.damage += dealt;
    if (crit) a.tally.crits++;
    if (blocked) b.tally.blocked++;
    events.push({ t, k: 'hit', s: a.side, atk: p.atk, dmg: dealt, crit, blocked, hp: b.hp });
    checkDown(b);
    if (winner !== null) return;

    if (broke) {
      a.tally.guardBreaks++;
      events.push({ t, k: 'break', s: b.side });
      addStatus(b, 'etourdi', C.exhaustedStunMs * 0.8);
    } else if (p.atk === 'charge') {
      addStatus(b, 'etourdi', 750);
    } else if (p.heavy && a.trait === 'etourdit' && !blocked && !has(b, 'etourdi')) {
      addStatus(b, 'etourdi', 600);
    }
    if (p.atk === 'riposte' || (a.trait === 'saigne' && !blocked && rng.chance(0.16))) startBleed(b);
    push(b, p.heavy ? C.heavy.knockback : 0.15);
    if (blocked) maybeRiposte(b);
  }

  function beginAttack(f: Fighter, atk: AttackKind, o: { windup: number; recover: number; stamina: number; mult: number; range: number; heavy: boolean }) {
    const s = speedOf(f);
    const windup = Math.round(o.windup / s);
    // Une arme rapide fatigue moins par coup : le souffle limite le temps passé à frapper, pas le nombre de coups.
    drain(f, o.stamina / f.d.attackSpeed);
    f.pending.push({ at: t + windup, atk, mult: o.mult, range: o.range, heavy: o.heavy });
    f.posture = 'elan';
    f.busyUntil = t + windup + Math.round(o.recover / s);
    events.push({ t, k: 'swing', s: f.side, atk, dur: windup });
  }

  function walk(f: Fighter, dir: 1 | -1) {
    const foe = other(f);
    const toward = f.side === 0 ? 1 : -1;
    const dur = 250;
    const step = f.d.moveSpeed * (dir < 0 ? C.retreatFactor : 1) * (dur / 1000);
    let to = f.x + toward * dir * step;
    to = f.side === 0 ? Math.min(to, foe.x - C.minGap) : Math.max(to, foe.x + C.minGap);
    to = round2(Math.min(C.arenaLength, Math.max(0, to)));
    if (dir < 0) drain(f, 1.5);
    f.busyUntil = t + dur;
    f.posture = 'libre';
    if (to !== f.x) {
      f.x = to;
      events.push({ t, k: 'move', s: f.side, to, dur, why: dir > 0 ? 'avance' : 'recule' });
    }
  }

  function useSkill(f: Fighter, id: string) {
    const sk = SKILLS[id]!;
    const foe = other(f);
    f.tally.skills++;
    f.cooldown.set(id, t + sk.cooldown!);
    events.push({ t, k: 'skill', s: f.side, id, dur: sk.windup! });
    const reach = f.d.reach;
    switch (id) {
      case 'colosse':
        beginAttack(f, 'colosse', { windup: sk.windup!, recover: 850, stamina: sk.stamina!, mult: 2.5, range: reach, heavy: true });
        return;
      case 'danse': {
        beginAttack(f, 'danse', { windup: sk.windup!, recover: 1150, stamina: sk.stamina!, mult: 0.48, range: reach + 0.3, heavy: false });
        const first = f.pending[f.pending.length - 1]!;
        for (let i = 1; i < 4; i++) f.pending.push({ ...first, at: first.at + i * 190 });
        return;
      }
      case 'charge': {
        beginAttack(f, 'charge', { windup: sk.windup!, recover: 600, stamina: sk.stamina!, mult: 1.1, range: reach, heavy: false });
        const toward = f.side === 0 ? 1 : -1;
        f.x = round2(foe.x - toward * Math.min(gap(), Math.max(C.minGap, reach - 0.3)));
        events.push({ t, k: 'move', s: f.side, to: f.x, dur: sk.windup!, why: 'charge' });
        return;
      }
    }
    drain(f, sk.stamina!);
    f.posture = 'recup';
    f.busyUntil = t + sk.windup! + 250;
    if (id === 'filet') {
      if (has(foe, 'ombre')) {
        foe.status.delete('ombre');
        foe.opening = 1.4;
        events.push({ t, k: 'dodge', s: foe.side, atk: 'frappe' });
      } else if (rng.chance(0.85)) addStatus(foe, 'entrave', 2400);
      else events.push({ t, k: 'miss', s: f.side, atk: 'frappe' });
    } else if (id === 'cri') {
      addStatus(f, 'galvanise', 6000);
      drain(foe, 18);
    } else if (id === 'ombre') addStatus(f, 'ombre', 3500);
    else if (id === 'parade_centurion') {
      f.busyUntil = t + 900;
      addStatus(f, 'centurion', 1800);
    }
  }

  /** L'IA note chaque action jouable selon la situation, puis garde la meilleure. */
  function decide(f: Fighter) {
    const foe = other(f);
    const w = f.w;
    const dist = gap();
    const reach = f.d.reach;
    const inReach = dist <= reach;
    const threatened = dist <= foe.d.reach + 0.2;
    const hp = f.hp / f.d.maxHp;
    const foeHp = foe.hp / foe.d.maxHp;
    const st = f.stamina;
    const foeStunned = has(foe, 'etourdi');
    const foeNetted = has(foe, 'entrave');
    const foeGuarding = foe.posture === 'garde' && foe.busyUntil > t;
    const incoming = foe.pending.find((p) => p.at > t && dist <= p.range + 0.2);
    const foeTired = foe.stamina < 25;
    const danger = 1 - hp;
    const inCorner = f.side === 0 ? f.x < 0.6 : f.x > C.arenaLength - 0.6;

    let best = -Infinity;
    let act: () => void = () => {};
    const option = (score: number, run: () => void) => {
      const s = score + rng.range(-0.1, 0.1);
      if (s > best) { best = s; act = run; }
    };

    if (inReach && st >= C.strike.stamina + (foeStunned || foeHp < 0.2 ? 0 : w.reserve)) {
      let s = 1 * w.attack;
      if (foeStunned) s += 0.35 * w.read;
      if (foeNetted) s += 0.35 * w.read;
      if (foeGuarding) s -= 0.4 * w.read;
      if (has(foe, 'centurion')) s -= 0.7 * w.read;
      option(s, () => beginAttack(f, 'frappe', { ...C.strike, mult: C.strike.damage, range: reach, heavy: false }));
    }
    if (inReach && st >= C.heavy.stamina + w.reserve * 0.6) {
      let s = 0.62 * w.heavy;
      if (foeGuarding) s += 0.75 * w.read;
      if (foeStunned) s += 0.75 * w.read;
      if (foeNetted) s += 0.35 * w.read;
      if (foe.spec.style === 'muraille') s += 0.12 * w.read;
      if (incoming) s -= 0.25 * w.read;
      if (has(foe, 'centurion')) s -= 0.7 * w.read;
      option(s, () => beginAttack(f, 'puissant', { ...C.heavy, mult: C.heavy.damage, range: reach, heavy: true }));
    }
    if (threatened && st >= 10 && !foeStunned) {
      let s = 0.4 * w.guard + 0.25 * danger * w.guard + f.d.block * 0.4;
      if (incoming) s += (incoming.heavy ? 0.3 : 0.6) * Math.min(1.25, w.read);
      if (foeTired) s -= 0.3 * w.read;
      if (foeNetted) s -= 0.4;
      option(s, () => {
        f.posture = 'garde';
        f.busyUntil = t + C.guard.duration;
        events.push({ t, k: 'guard', s: f.side, dur: C.guard.duration });
      });
    }
    {
      const need = 1 - st / C.staminaMax;
      let s = need * need * 1.35 * w.rest;
      if (!threatened) s += need * 0.35;
      if (foeStunned || foeNetted) s -= 0.2;
      option(s, () => {
        f.posture = 'pause';
        f.busyUntil = t + C.rest.duration;
        f.stamina = Math.min(C.staminaMax, f.stamina + C.rest.stamina);
        if (knows(f, 'poumons')) f.hp = Math.min(f.d.maxHp, f.hp + Math.round(f.d.maxHp * 0.016));
        events.push({ t, k: 'rest', s: f.side, dur: C.rest.duration });
      });
    }
    if (!has(f, 'entrave')) {
      if (!inReach) option(1.05 * (st > 30 ? 1 : 0.7), () => walk(f, 1));
      // Garder l'allonge : reculer quand on frappe de plus loin que l'autre, ou pour souffler.
      if (!inCorner && dist < reach + 0.4) {
        let s = 0;
        if (reach > foe.d.reach + 0.4 && dist < foe.d.reach + 0.1) s += 0.85;
        if (st < 25) s += 0.3;
        if (hp < 0.3 && foeHp > hp) s += 0.15;
        if (foeStunned || foeNetted) s -= 0.5;
        if (s > 0) option(s * w.retreat, () => walk(f, -1));
      }
    }
    for (const id of f.spec.skills) {
      const sk = SKILLS[id]!;
      if (sk.kind !== 'active' || (f.cooldown.get(id) ?? 0) > t || st < sk.stamina!) continue;
      const range = id === 'colosse' || id === 'danse' ? reach : sk.range!;
      if (dist > range) continue;
      let s = 1.05 * w.skill;
      if (id === 'parade_centurion') s = (threatened ? 0.55 : 0) * w.skill + (incoming ? 0.75 * w.read : 0);
      if (id === 'ombre') s = (threatened ? 0.7 : 0) * w.skill + (incoming ? 0.5 * w.read : 0);
      if (id === 'filet' && (foeStunned || foeNetted)) s = 0;
      if (id === 'charge') s = (dist > reach ? 1.25 : 0.9) * w.skill - (foeStunned ? 0.6 : 0);
      if (id === 'colosse') s += (foeStunned || foeNetted || foeGuarding ? 0.6 : -0.1) * w.read;
      if (id === 'danse') s += (foeStunned || foeNetted ? 0.4 : 0) * w.read - (foeGuarding ? 0.4 : 0) * w.read;
      if (id === 'cri' && dist > reach + 1.5) s -= 0.4;
      option(s, () => useSkill(f, id));
    }
    act();
  }

  // L'initiative (agilité, puis hasard) décide qui agit en premier quand tout est simultané.
  const lead: Side = both[0].spec.stats.agilite + rng.range(0, 6) >= both[1].spec.stats.agilite + rng.range(0, 6) ? 0 : 1;
  const order = [both[lead], both[(1 - lead) as Side]];

  while (winner === null) {
    t += C.tickMs;
    if (!fever && t >= C.feverAtMs) { fever = true; events.push({ t, k: 'fever' }); }

    for (const f of order) {
      if (f.pending.length === 0) continue;
      const due = f.pending.filter((p) => p.at <= t);
      if (due.length === 0) continue;
      f.pending = f.pending.filter((p) => p.at > t);
      for (const p of due) strike(f, p);
      if (winner !== null) break;
    }
    if (winner !== null) break;

    for (const f of order) {
      if (f.bleed && t >= f.bleed.next) {
        const dmg = hurt(f, f.d.maxHp * C.bleed.damagePercent);
        other(f).tally.bleed += dmg;
        other(f).tally.damage += dmg;
        f.bleed = f.bleed.left > 1 ? { next: f.bleed.next + C.bleed.everyMs, left: f.bleed.left - 1 } : null;
        events.push({ t, k: 'bleed', s: f.side, dmg, hp: f.hp });
        checkDown(f);
        if (winner !== null) break;
      }
      f.stamina = Math.min(C.staminaMax, f.stamina + (f.d.regen * C.tickMs) / 1000);
      if (f.stamina < 8 && f.posture === 'libre' && f.busyUntil <= t) f.tally.exhausted++;
    }
    if (winner !== null) break;

    for (const f of order) {
      if (f.busyUntil > t || has(f, 'etourdi')) continue;
      f.posture = 'libre';
      decide(f);
    }
    for (const f of both) {
      const v = Math.round(f.stamina);
      if (Math.abs(v - f.lastStaminaSent) >= 5) { f.lastStaminaSent = v; events.push({ t, k: 'stamina', s: f.side, v }); }
    }

    if (t >= C.maxDurationMs) {
      const r0 = both[0].hp / both[0].d.maxHp;
      const r1 = both[1].hp / both[1].d.maxHp;
      winner = r0 === r1 ? lead : r0 > r1 ? 0 : 1;
      events.push({ t, k: 'end', winner, reason: 'points' });
    }
  }

  const last = events[events.length - 1]!;
  const w: Side = winner;
  return {
    winner: w,
    reason: last.k === 'end' ? last.reason : 'ko',
    duration: t,
    hp: [both[0].hp, both[1].hp],
    maxHp: [both[0].d.maxHp, both[1].d.maxHp],
    tally: [both[0].tally, both[1].tally],
    events,
    digest: fingerprint(JSON.stringify(events)),
  };
}
