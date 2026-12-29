import { useState } from 'react';
import { PROGRESS, xpToNext } from '../../shared/balance';
import { BEHAVIORS, ORIGINS, SKILLS, STATS, STYLES, titleFor } from '../../shared/content';
import { derive } from '../../shared/derive';
import { behaviorIds } from '../../shared/generate';
import { equippedWeapon, respecCost, toSpec, type Gladiator } from '../../shared/rules';
import type { StatId, Stats } from '../../shared/types';
import { Scenery } from '../art/Backdrop';
import { GladiatorFigure } from '../art/Gladiator';
import { sfx } from '../audio';
import { Dialog, Icon } from '../ui';
import type { Actions } from '../App';

const pct = (v: number) => `${Math.round(v * 100)} %`;
const ids = Object.keys(STATS) as StatId[];
const NONE: Stats = { force: 0, endurance: 0, agilite: 0 };

/** La maîtresse d'armes guide les premiers pas : une seule consigne à la fois, la plus utile maintenant. */
function advice(g: Gladiator): string {
  const n = g.wins + g.losses;
  if (g.pendingSkills.length) return 'Tu as appris quelque chose. Choisis bien : une compétence se garde pour toujours.';
  if (g.points) return `${g.points > 1 ? `${g.points} points` : "Un point"} à répartir. Force pour finir vite, Endurance pour durer, Agilité pour ne pas être là quand ça tombe.`;
  if (n === 0) return 'Moi, c’est Hedra. J’ai formé pire que toi. Va dans l’Arène et choisis un adversaire Favorable : tu regardes, ton corps apprend.';
  if (n === 1) return 'Tu sais marcher sur le sable. Change de consigne ci-dessous et regarde ce que ça change au prochain combat.';
  if (n === 2) return 'Ouvre l’Armurerie. Tu as deux armes, et elles ne servent pas contre les mêmes gens.';
  if (g.losses > g.wins) return 'Tu perds ? Lis l’analyse après le combat. Elle dit pourquoi, et je ne le dirai pas mieux.';
  if (g.level >= PROGRESS.maxLevel) return 'Je n’ai plus rien à t’apprendre. Reste à prouver que ce n’est pas moi qui t’ai porté jusque-là.';
  return 'Un combat Périlleux rapporte plus du double d’un Favorable. À toi de voir combien vaut ton dos.';
}

export function Ludus({ g, act, busy, goArena }: { g: Gladiator; act: Actions; busy: boolean; goArena: () => void }) {
  const [add, setAdd] = useState<Stats>(NONE);
  const [confirm, setConfirm] = useState(false);
  const left = g.points - add.force - add.endurance - add.agilite;
  const spec = toSpec(g);
  const now = derive(spec);
  const then = derive({ ...spec, stats: { force: g.stats.force + add.force, endurance: g.stats.endurance + add.endurance, agilite: g.stats.agilite + add.agilite } });
  const changed = left !== g.points;
  const rows: [string, (d: typeof now) => string][] = [
    ['Vie', (d) => String(d.maxHp)], ['Dégâts', (d) => `${Math.round(d.dmgMin)} à ${Math.round(d.dmgMax)}`], ['Critique', (d) => pct(d.crit)], ['Esquive', (d) => pct(d.dodge)],
    ['Vitesse d’attaque', (d) => d.attackSpeed.toFixed(2).replace('.', ',')], ['Portée', (d) => d.reach.toLocaleString('fr')], ['Armure', (d) => pct(d.armor)], ['Souffle par seconde', (d) => d.regen.toFixed(1).replace('.', ',')],
  ];
  const maxed = g.level >= PROGRESS.maxLevel;
  return <main className="ludus">
    <section className="hero-stage"><Scenery arena="amphitheatre" view="60 -400 700 470" /><GladiatorFigure appearance={g.appearance} style={g.style} weapon={equippedWeapon(g)} label={`${g.name}, ${STYLES[g.style].name}`} />
      <div className="plate"><h1>{g.name}</h1><p>{titleFor(g.level)}, niveau {g.level}</p><div className="xp" role="meter" aria-label="Expérience" aria-valuemin={0} aria-valuemax={maxed ? 1 : xpToNext(g.level)} aria-valuenow={maxed ? 1 : g.xp}><i style={{ width: maxed ? '100%' : `${(g.xp / xpToNext(g.level)) * 100}%` }} /></div><p className="xp-text">{maxed ? 'Niveau maximum de cette version' : `${g.xp} / ${xpToNext(g.level)} d’expérience`}</p></div></section>

    <div className="ludus-side">
      <blockquote className="doctore"><p>{advice(g)}</p><footer>Hedra, maîtresse d’armes</footer></blockquote>
      {g.pendingSkills.length > 0 && <section className="card alert"><h2>Une compétence à apprendre</h2><div className="skill-pick">{g.pendingSkills.map((id) => { const s = SKILLS[id]!; return <button key={id} disabled={busy} onClick={() => { sfx.level(); void act.skill(id); }}><b>{s.name}</b><small>{s.kind === 'active' ? `Active, ${s.cooldown! / 1000} s de recharge` : 'Passive'}</small><span>{s.text}</span></button>; })}</div></section>}
      <section className={`card ${g.points ? 'alert' : ''}`}><h2>Caractéristiques{g.points > 0 && <span className="count">{left} à répartir</span>}</h2>
        {ids.map((id) => <div className="stat" key={id}><div><b>{STATS[id].name}</b><small>{STATS[id].effect}</small></div>
          {g.points > 0 && <button aria-label={`Retirer un point de ${STATS[id].name}`} disabled={!add[id]} onClick={() => setAdd({ ...add, [id]: add[id] - 1 })}><Icon name="minus" /></button>}
          <output className={add[id] ? 'up' : ''}>{g.stats[id] + add[id]}</output>
          {g.points > 0 && <button aria-label={`Ajouter un point de ${STATS[id].name}`} disabled={!left} onClick={() => { sfx.tap(); setAdd({ ...add, [id]: add[id] + 1 }); }}><Icon name="plus" /></button>}</div>)}
        {changed && <button className="primary" disabled={busy} onClick={async () => { await act.allocate(add); setAdd(NONE); }}>Valider la répartition</button>}
        <dl className="derived">{rows.map(([label, f]) => <div key={label}><dt>{label}</dt><dd>{changed && f(then) !== f(now) ? <><s>{f(now)}</s> <b className="up">{f(then)}</b></> : f(now)}</dd></div>)}</dl>
        {g.level > 1 && <button className="link" onClick={() => setConfirm(true)}>Redistribuer tous mes points ({respecCost(g)} deniers)</button>}
      </section>
      <section className="card"><h2>Consigne de combat</h2><div className="choices compact">{behaviorIds.map((id) => <label className="choice" key={id}><input type="radio" name="consigne" checked={g.behavior === id} disabled={busy} onChange={() => { sfx.tap(); void act.behavior(id); }} /><span><b>{BEHAVIORS[id].name}</b><i>{BEHAVIORS[id].text}</i></span></label>)}</div></section>
      <section className="card"><h2>Compétences</h2><ul className="skills">{g.skills.map((id) => { const s = SKILLS[id]!; return <li key={id}><b>{s.name}</b><small>{s.signature ? 'Signature du style' : s.kind === 'active' ? 'Active' : 'Passive'}{s.cooldown ? `, ${s.cooldown / 1000} s de recharge, ${s.stamina} de souffle` : ''}</small><span>{s.text}</span><small>Condition : {s.condition.toLowerCase()}.</small></li>; })}</ul>
        <p className="hint">{ORIGINS[g.origin]!.name} : {ORIGINS[g.origin]!.bonus}. Bilan : {g.wins} victoires, {g.losses} défaites.</p></section>
    </div>
    <div className="cta"><button className="primary big" onClick={goArena}>Choisir un adversaire</button></div>
    {confirm && <Dialog title="Redistribuer les points" onClose={() => setConfirm(false)}><p>Tous les points gagnés vous reviennent. Cela coûte {respecCost(g)} deniers ; vous en avez {g.gold}. Les compétences ne changent pas.</p><div className="row"><button className="secondary" onClick={() => setConfirm(false)}>Annuler</button><button className="primary" disabled={busy || g.gold < respecCost(g)} onClick={async () => { await act.respec(); setAdd(NONE); setConfirm(false); }}>Redistribuer</button></div></Dialog>}
  </main>;
}
