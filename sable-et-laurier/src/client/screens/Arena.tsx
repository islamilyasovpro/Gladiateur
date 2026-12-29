import { useState } from 'react';
import { PROGRESS } from '../../shared/balance';
import { ARENAS, BEHAVIORS, SKILLS, STYLES, WEAPONS } from '../../shared/content';
import { derive } from '../../shared/derive';
import type { FightSummary } from '../../shared/game';
import { behaviorIds } from '../../shared/generate';
import { toSpec, type Gladiator } from '../../shared/rules';
import { matchupAdvice } from '../../shared/analysis';
import { ENGINE_VERSION } from '../../shared/balance';
import type { StyleId } from '../../shared/types';
import { Scenery } from '../art/Backdrop';
import { GladiatorFigure } from '../art/Gladiator';
import { T } from '../fr';
import { sfx } from '../audio';
import { Icon } from '../ui';
import type { Actions } from '../App';

export function Arena({ g, fights, act, busy, onFight, onReplay }: { g: Gladiator; fights: FightSummary[]; act: Actions; busy: boolean; onFight: (offer: string) => void; onReplay: (id: string) => void }) {
  const [chosen, setChosen] = useState(g.offers[1]?.id);
  const offer = g.offers.find((o) => o.id === chosen) ?? g.offers[1]!;
  const me = toSpec(g), foe = offer.fighter;
  const a = derive(me), b = derive(foe);
  const avg = (d: typeof a) => (d.dmgMin + d.dmgMax) / 2;
  const bars: [string, number, number, string, string][] = [
    ['Vie', a.maxHp, b.maxHp, String(a.maxHp), String(b.maxHp)],
    ['Dégâts moyens', avg(a), avg(b), String(Math.round(avg(a))), String(Math.round(avg(b)))],
    ['Vitesse', a.attackSpeed, b.attackSpeed, a.attackSpeed.toFixed(2).replace('.', ','), b.attackSpeed.toFixed(2).replace('.', ',')],
    ['Esquive', a.dodge, b.dodge, `${Math.round(a.dodge * 100)} %`, `${Math.round(b.dodge * 100)} %`],
    ['Portée', a.reach, b.reach, a.reach.toLocaleString('fr'), b.reach.toLocaleString('fr')],
  ];
  const reward = PROGRESS.difficulty[offer.difficulty];
  return <main className="arena">
    <h1>Qui affrontez-vous ?</h1>
    <div className="offers" role="radiogroup" aria-label="Adversaires">{g.offers.map((o) => <label key={o.id} className={`offer ${o.difficulty}`}><input type="radio" name="adversaire" checked={o.id === offer.id} onChange={() => { sfx.tap(); setChosen(o.id); }} />
      <span className="offer-body"><Scenery arena={o.arena} view="250 -330 340 400" /><GladiatorFigure appearance={o.fighter.appearance} style={o.fighter.style} weapon={o.fighter.weapon} helmet flip mood="pret" />
        <span className="offer-text"><em>{T.difficulty[o.difficulty]}</em><b>{o.fighter.name}</b><small>{STYLES[o.fighter.style].name}, niveau {o.fighter.level}</small>{o.rivalId && <small className="human">Autre joueur</small>}</span></span></label>)}</div>

    <section className="card versus"><h2><span>{g.name}</span><span>{foe.name}</span></h2>
      <div className="bars">{bars.map(([label, x, y, tx, ty]) => { const m = Math.max(x, y); return <div key={label}><b className={x >= y ? 'best' : ''}>{tx}</b><i className="left"><u style={{ width: `${(x / m) * 100}%` }} /></i><span>{label}</span><i><u style={{ width: `${(y / m) * 100}%` }} /></i><b className={y >= x ? 'best' : ''}>{ty}</b></div>; })}</div>
      <p><b>{WEAPONS[foe.weapon]!.name}</b> en main. {foe.skills.length > 0 && <>Compétences : {foe.skills.map((s) => SKILLS[s]!.name).join(', ')}.</>} Combat : {ARENAS[offer.arena].name.toLowerCase()}.</p>
      <p className="hint">{matchupAdvice(me, foe)}</p>
      <div className="orders" role="radiogroup" aria-label="Consigne"><span>Consigne</span>{behaviorIds.map((id) => <label className="pill" key={id} title={BEHAVIORS[id].text}><input type="radio" name="consigne-arene" checked={g.behavior === id} disabled={busy} onChange={() => { sfx.tap(); void act.behavior(id); }} /><span>{BEHAVIORS[id].name}</span></label>)}</div>
      <p className="reward">En cas de victoire : {reward.xpWin} d’expérience, au moins {reward.goldWin} deniers et parfois une arme.</p>
    </section>
    <div className="cta"><button className="primary big" disabled={busy} onClick={() => onFight(offer.id)}>{busy ? 'La grille se lève…' : `Combattre ${foe.name}`}</button></div>

    {fights.length > 0 && <section className="card"><h2>Derniers combats</h2><ul className="history">{fights.slice(0, 8).map((f) => <li key={f.id} className={f.won ? 'won' : 'lost'}><b>{f.won ? 'Victoire' : 'Défaite'}</b><span>contre {f.opponent}<small>{STYLES[f.style as StyleId].name}, niveau {f.level}</small></span>{f.engine === ENGINE_VERSION ? <button className="secondary" onClick={() => onReplay(f.id)}><Icon name="replay" />Revoir</button> : <small>Ancienne version</small>}</li>)}</ul></section>}
  </main>;
}
