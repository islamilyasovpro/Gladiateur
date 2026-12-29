import { useEffect, useMemo } from 'react';
import { analyse } from '../../shared/analysis';
import { STYLES } from '../../shared/content';
import { simulateFight } from '../../shared/engine';
import type { FightRecord } from '../../shared/game';
import { Scenery } from '../art/Backdrop';
import { GladiatorFigure } from '../art/Gladiator';
import { sfx } from '../audio';
import { Icon, Laurel, WeaponCard } from '../ui';

export function Result({ fight, replay, onNext, onAgain, onLudus }: { fight: FightRecord; replay: boolean; onNext: () => void; onAgain: () => void; onLudus: () => void }) {
  const result = useMemo(() => simulateFight(fight.input), [fight]);
  const a = useMemo(() => analyse(fight.input, result), [fight, result]);
  const won = fight.winner === 0;
  const [me, foe] = fight.input.fighters;
  const r = fight.rewards;
  const verified = result.digest === fight.digest;
  useEffect(() => { if (won) sfx.victory(); else sfx.defeat(); if (r.levels && !replay) setTimeout(sfx.level, 1700); }, [won, r.levels, replay]);
  const [x, y] = result.tally;
  const rows: [string, string | number, string | number][] = [['Dégâts infligés', x.damage, y.damage], ['Coups portés', `${x.hits} / ${x.swings}`, `${y.hits} / ${y.swings}`], ['Critiques', x.crits, y.crits], ['Esquives', x.dodged, y.dodged], ['Blocages et parades', x.blocked + x.parried, y.blocked + y.parried]];
  return <main className={`result ${won ? 'won' : 'lost'}`}>
    <section className="result-hero"><Scenery arena={fight.input.arena} view="120 -330 620 345" /><GladiatorFigure appearance={won ? me.appearance : foe.appearance} style={won ? me.style : foe.style} weapon={won ? me.weapon : foe.weapon} mood="fier" flip={!won} />
      <div className="verdict"><Laurel /><h1>{won ? 'Victoire' : 'Défaite'}</h1><p>{won ? `${foe.name} mord le sable après ${Math.round(fight.duration / 1000)} secondes.` : `${foe.name} (${STYLES[foe.style].name}) l’emporte après ${Math.round(fight.duration / 1000)} secondes.`}</p></div></section>
    <div className="result-body">
      {!replay && <section className="card gains"><h2>Gains</h2><ul><li><b>+{r.xp}</b> expérience</li><li><b>+{r.gold}</b> deniers</li></ul>
        {r.levels > 0 && <p className="levelup">Niveau supérieur ! {r.points} points à répartir au ludus.</p>}
        {r.loot && <><p>{r.lootSold ? `Râtelier plein : l’arme trouvée a été vendue ${r.lootSold} deniers.` : 'La foule a jeté une arme sur le sable :'}</p><WeaponCard id={r.loot} /></>}</section>}
      <section className="card"><h2>Pourquoi {won ? 'cette victoire' : 'cette défaite'}</h2><ul className="reasons">{a.reasons.map((k) => <li key={k.text} className={k.good ? 'good' : 'bad'}>{k.text}</li>)}</ul><p className="hint">{a.tip}</p>
        <table><thead><tr><th scope="col"><span className="sr">Mesure</span></th><th scope="col">{me.name}</th><th scope="col">{foe.name}</th></tr></thead><tbody>{rows.map(([l, p, q]) => <tr key={l}><th scope="row">{l}</th><td>{p}</td><td>{q}</td></tr>)}</tbody></table>
        <p className="proof"><Icon name={verified ? 'check' : 'mute'} />{verified ? `Combat vérifié : votre appareil a recalculé le même résultat (empreinte ${fight.digest}).` : 'Ce combat vient d’une autre version du jeu et ne peut pas être vérifié.'}</p></section>
    </div>
    <div className="cta three"><button className="secondary" onClick={onAgain}><Icon name="replay" />Revoir</button><button className="secondary" onClick={onLudus}>Ludus</button><button className="primary big" onClick={onNext}>{r.points && !replay ? 'Répartir les points' : 'Combat suivant'}</button></div>
  </main>;
}
