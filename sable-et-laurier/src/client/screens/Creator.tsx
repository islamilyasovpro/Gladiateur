import { useState, type ReactNode } from 'react';
import { ORIGINS, STYLES } from '../../shared/content';
import { APPEARANCE_COUNTS, randomAppearance, styleIds } from '../../shared/generate';
import { createRng } from '../../shared/rng';
import { NAME_PATTERN, type CreateInput } from '../../shared/rules';
import type { Appearance, StyleId } from '../../shared/types';
import { Scenery } from '../art/Backdrop';
import { GladiatorFigure } from '../art/Gladiator';
import { EYES, HAIRS, OUTFITS, SKINS } from '../art/palette';
import { sfx } from '../audio';
import { Icon } from '../ui';

export const STARTER: Record<StyleId, string> = { muraille: 'glaive_1', retiaire: 'trident_1', secutor: 'glaive_1', dimachaerus: 'dagues_1' };
const NAMES = ['Aurelia', 'Cato', 'Damia', 'Evandre', 'Fulvia', 'Galeo', 'Hersilia', 'Junon', 'Lucan', 'Mirabel', 'Nerva', 'Octave', 'Prisca', 'Quintus', 'Rhéa', 'Sabin', 'Talia', 'Ursa', 'Valens', 'Zéphyr'];
const LABELS: Record<keyof Appearance, string[]> = {
  build: ['Sec', 'Athlétique', 'Massif'], skin: [], face: ['Déterminé', 'Farouche', 'Malin', 'Serein'], hair: ['Rasé', 'Court', 'Bouclé', 'Queue haute', 'Long', 'Hérissé', 'Tresse'],
  hairColor: [], eyes: [], beard: ['Sans', 'De trois jours', 'Courte', 'Longue', 'Moustache'], marking: ['Aucune', 'Balafre à la joue', 'Balafre à l’œil', 'Peinture rouge', 'Tatouage au bras', 'Peinture turquoise'], outfit: [],
};
const COLORS: Partial<Record<keyof Appearance, string[]>> = { skin: SKINS, hairColor: HAIRS, eyes: EYES, outfit: OUTFITS };
const ROWS: [keyof Appearance, string][] = [['build', 'Carrure'], ['skin', 'Peau'], ['face', 'Visage'], ['eyes', 'Yeux'], ['hair', 'Coiffure'], ['hairColor', 'Couleur des cheveux'], ['beard', 'Barbe'], ['marking', 'Marques'], ['outfit', 'Tenue']];
const COLOR_NAMES: Partial<Record<keyof Appearance, string[]>> = { skin: ['Très claire', 'Claire', 'Dorée', 'Mate', 'Brune', 'Noire'], hairColor: ['Noir', 'Brun', 'Roux', 'Blond', 'Gris', 'Pourpre'], eyes: ['Bruns', 'Bleus', 'Verts', 'Ambre', 'Gris'], outfit: ['Rouge', 'Turquoise', 'Safran', 'Pourpre', 'Vert', 'Lin'] };
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
const STEPS = ['Style', 'Origine', 'Apparence', 'Nom'];

export function Creator({ onCreate, onBack, error, busy }: { onCreate: (i: CreateInput) => void; onBack: () => void; error: ReactNode; busy: boolean }) {
  const [step, setStep] = useState(0);
  const [style, setStyle] = useState<StyleId>('muraille');
  const [origin, setOrigin] = useState('legionnaire');
  const [appearance, setAppearance] = useState(() => randomAppearance(createRng(seed())));
  const [name, setName] = useState('');
  const go = (n: number) => { sfx.tap(); setStep(n); scrollTo({ top: 0 }); };
  const valid = NAME_PATTERN.test(name.trim());
  const next = () => (step < 3 ? go(step + 1) : valid && onCreate({ name: name.trim(), style, origin, appearance }));

  return <main className="creator">
    <div className="creator-stage"><Scenery arena="amphitheatre" /><GladiatorFigure appearance={appearance} style={style} weapon={STARTER[style]} mood={step === 3 ? 'fier' : 'pret'} label="Aperçu du gladiateur" /></div>
    <form className="creator-panel" onSubmit={(e) => { e.preventDefault(); next(); }}>
      <ol className="steps" aria-label="Étapes">{STEPS.map((s, i) => <li key={s} aria-current={i === step ? 'step' : undefined} className={i < step ? 'done' : ''}><button type="button" disabled={i > step} onClick={() => go(i)}>{s}</button></li>)}</ol>
      {step === 0 && <fieldset><legend>Comment voulez-vous combattre ?</legend><div className="choices">{styleIds.map((id) => { const s = STYLES[id]; return <label key={id} className="choice"><input type="radio" name="style" checked={style === id} onChange={() => setStyle(id)} /><span><b>{s.name}</b><i>{s.motto}</i><span className="pro">{s.strong}</span><span className="con">{s.weak}</span></span></label>; })}</div></fieldset>}
      {step === 1 && <fieldset><legend>D’où venez-vous ?</legend><div className="choices">{Object.entries(ORIGINS).map(([id, o]) => <label key={id} className="choice"><input type="radio" name="origine" checked={origin === id} onChange={() => setOrigin(id)} /><span><b>{o.name}</b><i>{o.text}</i><span className="bonus">{o.bonus}</span></span></label>)}</div></fieldset>}
      {step === 2 && <fieldset><legend>À quoi ressemblez-vous ?</legend>
        <button type="button" className="secondary" onClick={() => { sfx.tap(); setAppearance(randomAppearance(createRng(seed()))); }}><Icon name="dice" />Au hasard</button>
        {ROWS.map(([key, label]) => <div className="trait-row" key={key} role="radiogroup" aria-label={label}><span>{label}</span><div>{Array.from({ length: APPEARANCE_COUNTS[key] }, (_, i) => { const color = COLORS[key]?.[i]; const text = (COLOR_NAMES[key] ?? LABELS[key])[i]!; return <label key={i} className={color ? 'swatch' : 'pill'} title={text}><input type="radio" name={key} checked={appearance[key] === i} onChange={() => setAppearance({ ...appearance, [key]: i })} aria-label={text} />{color ? <span style={{ background: color }} /> : <span>{text}</span>}</label>; })}</div></div>)}
      </fieldset>}
      {step === 3 && <fieldset><legend>Quel nom la foule va-t-elle crier ?</legend>
        <div className="name-row"><label className="sr" htmlFor="nom">Nom du gladiateur</label><input id="nom" value={name} maxLength={20} autoComplete="off" onChange={(e) => setName(e.target.value)} placeholder="3 à 20 lettres" autoFocus /><button type="button" className="secondary" onClick={() => setName(NAMES[seed() % NAMES.length]!)}><Icon name="dice" />Au hasard</button></div>
        <p className="hint">{name && !valid ? 'Des lettres seulement, avec espaces, tirets ou apostrophes au milieu.' : `${STYLES[style].name}, ${ORIGINS[origin]!.name.toLowerCase()} : ${ORIGINS[origin]!.bonus}.`}</p>
      </fieldset>}
      {error}
      <div className="creator-nav"><button type="button" className="secondary" onClick={() => (step ? go(step - 1) : onBack())}><Icon name="back" />Retour</button><button className="primary" disabled={busy || (step === 3 && !valid)}>{step < 3 ? 'Continuer' : 'Entrer dans l’arène'}</button></div>
    </form>
  </main>;
}
