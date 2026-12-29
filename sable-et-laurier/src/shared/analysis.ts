import { STYLES } from './content';
import type { FightInput, FightResult, Side } from './types';

/**
 * Explique le résultat au joueur (camp 0) à partir des décomptes du moteur :
 * les deux ou trois écarts qui ont le plus pesé, puis un conseil applicable.
 */
export interface Analysis { reasons: { good: boolean; text: string }[]; tip: string }

export function analyse(input: FightInput, r: FightResult): Analysis {
  const [me, foe] = input.fighters;
  const [a, b] = r.tally;
  const won = r.winner === 0;
  const found: { good: boolean; weight: number; text: string; tip?: string }[] = [];
  const rate = (hits: number, swings: number) => (swings ? Math.round((hits / swings) * 100) : 0);
  const add = (good: boolean, weight: number, text: string, tip?: string) => { if (weight > 0) found.push({ good, weight, text, tip }); };

  const mine = rate(a.hits, a.swings), theirs = rate(b.hits, b.swings);
  add(mine > theirs, Math.abs(mine - theirs) / 14, `Précision : ${mine} % des coups de ${me.name} ont touché, contre ${theirs} % pour ${foe.name}.`, 'Plus d’Agilité réduit le nombre de coups encaissés.');
  const da = a.hits ? a.damage / a.hits : 0, db = b.hits ? b.damage / b.hits : 0;
  add(da > db, Math.abs(da - db) / Math.max(da, db, 1) * 2.4, `Puissance : ${Math.round(da)} dégâts par coup en moyenne, contre ${Math.round(db)} en face.`, 'Une meilleure arme ou de la Force ferait mal plus vite.');
  add(a.swings > b.swings, Math.abs(a.swings - b.swings) / Math.max(a.swings, b.swings, 1) * 2.6, `Rythme : ${a.swings} attaques lancées contre ${b.swings}.`, 'Une arme plus rapide ou la consigne Agressif augmenterait le rythme.');
  add(a.crits > b.crits, Math.abs(a.crits - b.crits) / 2.4, `Coups critiques : ${a.crits} contre ${b.crits}.`, 'L’Agilité, les glaives et les dagues donnent plus de critiques.');
  const good = a.blocked + a.parried * 2, bad = b.blocked + b.parried * 2;
  add(good > bad, Math.abs(good - bad) / 6, `Défense : ${a.blocked + a.parried} coups bloqués ou parés contre ${b.blocked + b.parried}.`, 'Contre un bouclier, prenez une hache ou la consigne Tactique : elle brise les gardes.');
  const la = a.stunnedMs + a.nettedMs, lb = b.stunnedMs + b.nettedMs;
  add(la < lb, Math.abs(la - lb) / 3200, `Contrôle : ${(la / 1000).toFixed(0)} s passées étourdi ou entravé, contre ${(lb / 1000).toFixed(0)} s pour l’adversaire.`, 'Le Pas de l’Ombre évite aussi le filet.');
  add(a.bleed > b.bleed, Math.abs(a.bleed - b.bleed) / 30, `Saignement : ${Math.max(a.bleed, b.bleed)} dégâts ${a.bleed > b.bleed ? `infligés à ${foe.name}` : 'subis'}.`);
  add(r.maxHp[0] > r.maxHp[1], (Math.abs(r.maxHp[0] - r.maxHp[1]) / Math.max(...r.maxHp)) * 5, `Résistance : ${r.maxHp[0]} points de vie contre ${r.maxHp[1]}.`, 'L’Endurance donne de la vie et du souffle.');

  // D'abord ce qui explique le résultat, puis au plus un facteur contraire pour nuancer.
  found.sort((x, y) => y.weight - x.weight);
  const main = found.filter((f) => f.good === won).slice(0, 2);
  const counter = found.filter((f) => f.good !== won).slice(0, 3 - Math.max(1, main.length));
  const tip = won
    ? r.hp[0] / r.maxHp[0] < 0.2 ? 'Victoire à l’arraché. Avant plus fort, dépensez vos points et vérifiez votre arme.' : `Belle victoire. ${STYLES[foe.style].name.replace('Le ', 'Contre un ')}, cette préparation tient la route.`
    : main.find((m) => m.tip)?.tip ?? 'Essayez une autre consigne ou un adversaire Favorable pour gagner un niveau.';
  return { reasons: [...main, ...counter].map(({ good: g, text }) => ({ good: g, text })), tip };
}

/** Résumé du face-à-face avant le combat. */
export function matchupAdvice(mine: FightInput['fighters'][Side], foe: FightInput['fighters'][Side]): string {
  if (foe.style === 'muraille') return mine.behavior === 'tactique' ? 'Votre consigne Tactique cherchera à briser sa garde.' : 'Il bloque beaucoup. La consigne Tactique cherche à briser les gardes.';
  if (foe.style === 'retiaire') return mine.style === 'secutor' ? 'Votre charge annule son allonge.' : 'Il frappe de loin et immobilise. Il faut le coller.';
  if (foe.style === 'dimachaerus') return mine.style === 'muraille' ? 'Votre bouclier use ce genre de tempête.' : 'Rapide mais fragile. Survivez au début, il s’essouffle.';
  return 'Solide partout. Sa charge arrive tôt : gardez du souffle.';
}
