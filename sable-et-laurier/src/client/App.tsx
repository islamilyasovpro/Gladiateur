import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FightRecord } from '../shared/game';
import { RuleError, type CreateInput } from '../shared/rules';
import type { BehaviorId, Stats } from '../shared/types';
import { api, type State } from './api';
import { Scenery } from './art/Backdrop';
import { GladiatorFigure } from './art/Gladiator';
import { unlock } from './audio';
import { FightScene } from './fight/FightScene';
import { T } from './fr';
import { Arena } from './screens/Arena';
import { Armory } from './screens/Armory';
import { Creator } from './screens/Creator';
import { Ludus } from './screens/Ludus';
import { Result } from './screens/Result';
import { Credentials, Settings } from './screens/Settings';
import { Dialog, Gold, Icon, Laurel, type IconName } from './ui';

export interface Actions {
  allocate(a: Stats): Promise<unknown>; behavior(b: BehaviorId): Promise<unknown>; skill(id: string): Promise<unknown>; respec(): Promise<unknown>;
  equip(i: string): Promise<unknown>; sell(i: string): Promise<unknown>; buy(w: string): Promise<unknown>;
}
type Tab = 'ludus' | 'arene' | 'armes' | 'reglages';
const TABS: [Tab, string, IconName][] = [['ludus', 'Ludus', 'ludus'], ['arene', 'Arène', 'arene'], ['armes', 'Armurerie', 'armes'], ['reglages', 'Réglages', 'reglages']];
type Show = { fight: FightRecord; phase: 'scene' | 'result'; replay: boolean };

export function App() {
  const [state, setState] = useState<State | null>(null);
  const [tab, setTab] = useState<Tab>('ludus');
  const [creating, setCreating] = useState(false);
  const [login, setLogin] = useState(false);
  const [show, setShow] = useState<Show | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Exécute une action serveur : une seule à la fois, erreurs traduites, état remplacé par la réponse. */
  const run = useCallback(async <R,>(job: () => Promise<R>): Promise<R | undefined> => {
    setBusy(true); setError(null);
    try { return await job(); } catch (e) {
      const code = e instanceof RuleError ? e.code : 'erreur_serveur';
      if (!(e instanceof RuleError)) console.error(e);
      setError(T.errors[code] ?? T.errors.erreur_serveur!);
      if (code === 'adversaire_introuvable') void api.me().then(setState, () => {});
      return undefined;
    } finally { setBusy(false); }
  }, []);
  const sync = useCallback((job: () => Promise<State>) => run(async () => setState(await job())), [run]);
  const load = useCallback(() => sync(api.me), [sync]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { addEventListener('pointerdown', unlock); addEventListener('keydown', unlock); return () => { removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock); }; }, []);
  useEffect(() => { if (!error) return; const t = setTimeout(() => setError(null), 6000); return () => clearTimeout(t); }, [error]);

  const act = useMemo<Actions>(() => ({
    allocate: (a) => sync(() => api.allocate(a)), behavior: (b) => sync(() => api.behavior(b)), skill: (s) => sync(() => api.skill(s)), respec: () => sync(api.respec),
    equip: (i) => sync(() => api.equip(i)), sell: (i) => sync(() => api.sell(i)), buy: (w) => sync(() => api.buy(w)),
  }), [sync]);
  const go = (t: Tab) => { setTab(t); setShow(null); scrollTo({ top: 0 }); };
  const fight = (offer: string) => run(async () => { const r = await api.fight(offer); setState(r.state); setShow({ fight: r.fight, phase: 'scene', replay: false }); scrollTo({ top: 0 }); });
  const replay = (id: string) => run(async () => { const f = await api.replay(id); setShow({ fight: f, phase: 'scene', replay: true }); });
  const create = (input: CreateInput) => sync(async () => { if (!state?.account) await api.start(); const s = await api.create(input); setCreating(false); setTab('ludus'); scrollTo({ top: 0 }); return s; });
  const leave = (job: () => Promise<void>) => sync(async () => { await job(); setTab('ludus'); setCreating(false); return api.me(); });

  const toast = error && <p className="toast" role="alert">{error}</p>;
  if (!state) return <div className="loading"><Laurel /><p>{error ?? 'On ratisse le sable…'}</p>{error && <button className="primary" onClick={() => void load()}>Réessayer</button>}</div>;

  const g = state.gladiator;
  if (!g) {
    if (creating) return <Creator onCreate={(i) => void create(i)} onBack={() => setCreating(false)} busy={busy} error={toast} />;
    return <main className="landing"><Scenery arena="amphitheatre" view="-20 -520 880 640" />
      <div className="landing-duel"><GladiatorFigure style="muraille" weapon="glaive_3" helmet mood="pret" appearance={{ build: 2, skin: 2, face: 0, hair: 1, hairColor: 0, eyes: 0, beard: 2, marking: 0, outfit: 0 }} /><GladiatorFigure style="retiaire" weapon="trident_4" mood="pret" flip helmet appearance={{ build: 0, skin: 4, face: 2, hair: 6, hairColor: 0, eyes: 3, beard: 0, marking: 5, outfit: 1 }} /></div>
      <div className="landing-text"><h1>Sable <span>&amp;</span> Laurier</h1><p>{T.tagline}</p><div className="row"><button className="primary big" disabled={busy} onClick={() => setCreating(true)}>Créer mon gladiateur</button>{!api.demo && <button className="secondary" onClick={() => setLogin(true)}>J’ai déjà un compte</button>}</div></div>
      {login && <Dialog title="Retrouver mon gladiateur" onClose={() => { setLogin(false); setError(null); }}><Credentials mode="login" busy={busy} error={toast} onSubmit={(u, p) => void sync(async () => { const s = await api.login(u, p); setLogin(false); return s; })} /><button className="link" onClick={() => setLogin(false)}>Fermer</button></Dialog>}
      {!login && toast}</main>;
  }

  if (show?.phase === 'scene') return <FightScene key={show.fight.id + String(show.replay)} input={show.fight.input} onDone={() => { setShow((s) => s && { ...s, phase: 'result' }); scrollTo({ top: 0 }); }} />;
  const due = g.points > 0 || g.pendingSkills.length > 0;
  return <div className="shell">
    <header><button className="brand" onClick={() => go('ludus')}><Laurel /><span>Sable &amp; Laurier</span></button>
      <nav aria-label="Principal">{TABS.map(([id, label, icon]) => <button key={id} aria-current={!show && tab === id ? 'page' : undefined} onClick={() => go(id)}><Icon name={icon} /><span>{label}</span>{id === 'ludus' && due && <i className="dot"><span className="sr">Choix à faire</span></i>}</button>)}</nav>
      <Gold n={g.gold} /></header>
    {show ? <Result fight={show.fight} replay={show.replay} onAgain={() => setShow({ ...show, phase: 'scene' })} onLudus={() => go('ludus')} onNext={() => go(due && !show.replay ? 'ludus' : 'arene')} />
      : tab === 'ludus' ? <Ludus g={g} act={act} busy={busy} goArena={() => go('arene')} />
      : tab === 'arene' ? <Arena g={g} fights={state.fights} act={act} busy={busy} onFight={(o) => void fight(o)} onReplay={(id) => void replay(id)} />
      : tab === 'armes' ? <Armory g={g} act={act} busy={busy} />
      : <Settings state={state} busy={busy} onProtect={(u, p) => void sync(() => api.protect(u, p))} onLogout={() => void leave(api.logout)} onRemove={() => void leave(api.remove)} />}
    {toast}
  </div>;
}
