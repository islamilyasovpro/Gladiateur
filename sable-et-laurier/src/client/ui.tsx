import { useEffect, useRef, type ReactNode } from 'react';
import { CATEGORIES, RARITIES, WEAPONS } from '../shared/content';
import { WeaponIcon } from './art/Weapon';

const PATHS = {
  ludus: 'M4 20V10L12 4L20 10V20M9 20V14H15V20', arene: 'M3 19H21M4 19V11C4 7 8 5 12 5C16 5 20 7 20 11V19M8 19V14A2 2 0 0 1 12 14V19M12 14A2 2 0 0 1 16 14V19',
  armes: 'M5 19L17 7M17 7L20 4M4 16L8 20M7 5L19 17M4 4L7 5M20 16L16 20', chronique: 'M6 4H18V20H6ZM9 8H15M9 12H15M9 16H12', reglages: 'M4 7H14M18 7H20M4 17H6M10 17H20M16 5V9M8 15V19',
  play: 'M7 5L19 12L7 19Z', pause: 'M8 5V19M16 5V19', sound: 'M4 10H8L13 5V19L8 14H4ZM16 9C18 11 18 13 16 15M19 6C22 10 22 14 19 18', mute: 'M4 10H8L13 5V19L8 14H4ZM17 9L22 15M22 9L17 15',
  plus: 'M12 5V19M5 12H19', minus: 'M5 12H19', dice: 'M5 5H19V19H5ZM9 9V9.01M15 15V15.01M12 12V12.01', coin: 'M12 4A8 8 0 1 0 12 20A8 8 0 1 0 12 4M12 8V16', back: 'M14 5L7 12L14 19', check: 'M5 13L10 18L19 7', replay: 'M5 12A7 7 0 1 0 8 6.3M8 3V7H12',
};
export type IconName = keyof typeof PATHS;
export const Icon = ({ name }: { name: IconName }) => <svg viewBox="0 0 24 24" className="icon" aria-hidden="true"><path d={PATHS[name]} /></svg>;

export const Laurel = () => <svg viewBox="0 0 64 60" className="laurel" aria-hidden="true">{[1, -1].map((s) => <g key={s} transform={`translate(32 0) scale(${s} 1)`}><path d="M0 56C-22 50 -30 28 -18 6" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />{[[-5, 54, 20], [-15, 47, 45], [-22, 37, 70], [-25, 26, 92], [-23, 15, 112]].map(([x, y, r]) => <g key={y} transform={`translate(${x} ${y}) rotate(${r})`} fill="currentColor"><ellipse cx={-6} cy={-5} rx={7.5} ry={3.4} transform="rotate(28)" /><ellipse cx={-6} cy={6} rx={7.5} ry={3.4} transform="rotate(-28)" /></g>)}</g>)}</svg>;
export const Gold = ({ n }: { n: number }) => <span className="gold"><Icon name="coin" />{n}<span className="sr"> deniers</span></span>;

export function WeaponCard({ id, children, held, locked }: { id: string; children?: ReactNode; held?: boolean; locked?: string }) {
  const w = WEAPONS[id]!, c = CATEGORIES[w.category], r = RARITIES[w.rarity];
  return <article className={`weapon ${held ? 'held' : ''} ${locked ? 'locked' : ''}`} style={{ '--rarity': r.color } as React.CSSProperties}>
    <div className="weapon-art"><WeaponIcon category={w.category} rarity={w.rarity} /></div>
    <div className="weapon-text"><h3>{w.name}</h3><p className="weapon-kind"><b>{r.name}</b>, {c.name.toLowerCase()}, niveau {w.level}</p>
      <p className="weapon-nums"><b>{w.min.toLocaleString('fr')} à {w.max.toLocaleString('fr')}</b> dégâts, vitesse {c.speed.toLocaleString('fr')}, portée {c.reach.toLocaleString('fr')}</p><p className="trait">{c.traitText}</p><p className="flavor">{w.text}</p></div>
    <div className="weapon-act">{locked && <small>{locked}</small>}{children}</div>
  </article>;
}

/** Boîte de dialogue native : piège le focus, se ferme avec Échap. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}><h2>{title}</h2>{children}</dialog>;
}
