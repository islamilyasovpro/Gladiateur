import { useState } from 'react';
import { PROGRESS } from '../../shared/balance';
import { WEAPONS } from '../../shared/content';
import { canUse, sellPrice, shopFor, type Gladiator } from '../../shared/rules';
import { sfx } from '../audio';
import { Gold, WeaponCard } from '../ui';
import type { Actions } from '../App';

export function Armory({ g, act, busy }: { g: Gladiator; act: Actions; busy: boolean }) {
  const [selling, setSelling] = useState<string | null>(null);
  const full = g.items.length >= PROGRESS.inventoryMax;
  return <main className="armory">
    <section><h1>Votre râtelier <small>{g.items.length} sur {PROGRESS.inventoryMax}</small></h1>
      <div className="weapons">{[...g.items].sort((a, b) => Number(b.id === g.equipped) - Number(a.id === g.equipped) || WEAPONS[b.weapon]!.level - WEAPONS[a.weapon]!.level).map((i) => {
        const held = i.id === g.equipped, usable = canUse(g, i.weapon);
        return <WeaponCard key={i.id} id={i.weapon} held={held} locked={usable ? undefined : `Niveau ${WEAPONS[i.weapon]!.level} requis`}>
          {held ? <strong className="in-hand">En main</strong> : <>{usable && <button className="primary" disabled={busy} onClick={() => { sfx.block(); void act.equip(i.id); }}>Équiper</button>}
            {selling === i.id ? <button className="danger" disabled={busy} onClick={() => { sfx.coin(); setSelling(null); void act.sell(i.id); }}>Confirmer la vente</button> : <button className="secondary" onClick={() => setSelling(i.id)}>Vendre <Gold n={sellPrice(i.weapon)} /></button>}</>}
        </WeaponCard>;
      })}</div></section>
    <section><h1>La forge de Baltus</h1><blockquote className="doctore"><p>« Je ne vends pas de victoires. Je vends du métal. La différence, c’est toi. »</p><footer>Baltus, forgeron. Les armes épiques ne s’achètent pas : elles se gagnent au combat.</footer></blockquote>
      <div className="weapons">{shopFor(g).map((w) => { const ok = canUse(g, w.id); return <WeaponCard key={w.id} id={w.id} locked={ok ? (full ? 'Râtelier plein' : undefined) : `Niveau ${w.level} requis`}><button className="primary" disabled={busy || !ok || full || g.gold < w.price} onClick={() => { sfx.coin(); void act.buy(w.id); }}>Acheter <Gold n={w.price} /></button></WeaponCard>; })}</div></section>
  </main>;
}
