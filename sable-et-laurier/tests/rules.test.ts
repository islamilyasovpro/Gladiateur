import { describe, expect, it } from 'vitest';
import { PROGRESS, xpToNext } from '../src/shared/balance';
import { WEAPONS } from '../src/shared/content';
import { makeOffers, allocate, applyFight, buy, chooseSkill, createGladiator, equip, equippedWeapon, respec, respecCost, sell, type CreateInput, type Gladiator } from '../src/shared/rules';
import { createRng } from '../src/shared/rng';

let n = 0;
const newId = () => `id${++n}`;
const input: CreateInput = { name: 'Vibia l’Éclair', style: 'secutor', origin: 'forgeron', appearance: { build: 1, skin: 2, face: 0, hair: 1, hairColor: 2, eyes: 1, beard: 0, marking: 0, outfit: 3 } };
const make = (over: Partial<CreateInput> = {}): Gladiator => { const g = createGladiator({ ...input, ...over }, newId); g.offers = makeOffers(g, createRng(1), newId); return g; };
const win = (g: Gladiator, seed = 1) => applyFight(g, { ...g.offers[2]! }, { winner: 0 }, createRng(seed), newId);

describe('création', () => {
  it('applique le bonus d’origine et donne deux armes', () => {
    const g = make();
    expect(g.stats).toEqual({ force: 7, endurance: 5, agilite: 5 });
    expect(g.items).toHaveLength(2);
    expect(make({ origin: 'noble' }).gold).toBe(PROGRESS.startGold + 160);
  });
  it.each(['ab', 'x'.repeat(21), '<b>Max</b>', 'Max  ', '123', ' - '])('refuse ou nettoie le nom « %s »', (name) => {
    if (name.trim() === 'Max') expect(make({ name }).name).toBe('Max');
    else expect(() => make({ name })).toThrow('nom_invalide');
  });
  it('refuse une origine ou une apparence inventée', () => {
    expect(() => make({ origin: 'constructor' })).toThrow('choix_invalide');
    expect(() => make({ appearance: { ...input.appearance, hair: 99 } })).toThrow('apparence_invalide');
  });
});

describe('progression', () => {
  it('fait monter de niveau, donne des points et propose une compétence', () => {
    const g = make();
    let guard = 0;
    while (g.level < 2 && guard++ < 20) win(g, guard);
    expect(g.level).toBe(2);
    expect(g.points).toBe(PROGRESS.pointsPerLevel);
    expect(g.pendingSkills).toHaveLength(3);
    expect(() => chooseSkill(g, 'filet', createRng(1))).toThrow('competence_indisponible');
    chooseSkill(g, g.pendingSkills[0]!, createRng(1));
    expect(g.skills).toHaveLength(2);
    expect(g.pendingSkills).toEqual([]);
  });
  it('propose les choix en retard l’un après l’autre et s’arrête au niveau maximum', () => {
    const g = make();
    for (let i = 0; i < 200; i++) win(g, i);
    expect(g.level).toBe(PROGRESS.maxLevel);
    expect(g.xp).toBe(0);
    let picks = 0;
    while (g.pendingSkills.length) { chooseSkill(g, g.pendingSkills[0]!, createRng(picks)); picks++; }
    expect(picks).toBe(PROGRESS.skillLevels.length);
    expect(new Set(g.skills).size).toBe(g.skills.length);
    expect(g.items.length).toBeLessThanOrEqual(PROGRESS.inventoryMax);
  });
  it('n’autorise pas à dépenser plus de points que possédés, ni des points négatifs', () => {
    const g = make(); g.points = 3;
    expect(() => allocate(g, { force: 4, endurance: 0, agilite: 0 })).toThrow('points_insuffisants');
    expect(() => allocate(g, { force: 5, endurance: -2, agilite: 0 })).toThrow('repartition_invalide');
    allocate(g, { force: 1, endurance: 1, agilite: 1 });
    expect(g.points).toBe(0);
  });
  it('rend tous les points lors d’une réinitialisation payante', () => {
    const g = make(); g.level = 3; g.points = 6; g.gold = 500;
    allocate(g, { force: 6, endurance: 0, agilite: 0 });
    const cost = respecCost(g);
    respec(g);
    expect([g.points, g.stats.force, g.gold]).toEqual([6, 7, 500 - cost]);
    expect(() => respec(g)).toThrow('rien_a_reinitialiser');
  });
  it('une défaite rapporte moins qu’une victoire mais jamais rien', () => {
    const a = make(), b = make();
    const lost = applyFight(a, a.offers[1]!, { winner: 1 }, createRng(1), newId);
    const won = applyFight(b, b.offers[1]!, { winner: 0 }, createRng(1), newId);
    expect(lost.xp).toBeGreaterThan(0);
    expect(lost.xp).toBeLessThan(won.xp);
    expect(xpToNext(2)).toBeGreaterThan(xpToNext(1));
  });
});

describe('armes', () => {
  it('vérifie le niveau, le style et l’or', () => {
    const g = make(); g.gold = 1000;
    expect(() => buy(g, 'hache_2', newId)).toThrow('niveau_insuffisant');
    expect(() => buy(g, 'trident_1', newId)).toThrow('objet_introuvable');
    expect(() => buy(g, 'hache_4', newId)).toThrow('objet_introuvable');
    g.level = 3; g.gold = 10;
    expect(() => buy(g, 'hache_2', newId)).toThrow('or_insuffisant');
    g.gold = 1000;
    buy(g, 'hache_2', newId);
    expect(g.gold).toBe(1000 - WEAPONS.hache_2!.price);
    const id = g.items.at(-1)!.id;
    equip(g, id);
    expect(equippedWeapon(g)).toBe('hache_2');
    expect(() => sell(g, id)).toThrow('objet_equipe');
    sell(g, g.items[0]!.id);
    expect(g.items).toHaveLength(2);
  });
});

it('les adversaires n’ont jamais le nom du joueur et utilisent les vrais rivaux disponibles', () => {
  const g = make(); g.wins = 5; g.level = 4;
  const rival = { ...g.offers[0]!.fighter, name: 'Rivale', level: 4 };
  const offers = Array.from({ length: 40 }, (_, i) => makeOffers(g, createRng(i), newId, [{ id: 'r', fighter: rival }])).flat();
  expect(offers.some((o) => o.rivalId === 'r' && o.fighter.name === 'Rivale')).toBe(true);
  expect(offers.every((o) => (o.rivalId === null) === (o.fighter.name !== 'Rivale'))).toBe(true);
});
