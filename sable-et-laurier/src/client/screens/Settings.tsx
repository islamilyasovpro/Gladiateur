import { useState, type FormEvent, type ReactNode } from 'react';
import { api, type State } from '../api';
import { setSound, soundOn } from '../audio';
import { Dialog } from '../ui';

export function Credentials({ mode, onSubmit, busy, error }: { mode: 'protect' | 'login'; onSubmit: (u: string, p: string) => void; busy: boolean; error?: ReactNode }) {
  const [u, setU] = useState(''), [p, setP] = useState('');
  const submit = (e: FormEvent) => { e.preventDefault(); onSubmit(u, p); };
  return <form className="credentials" onSubmit={submit}>
    <label htmlFor="compte">Nom de compte</label><input id="compte" value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" autoCapitalize="none" required minLength={3} maxLength={20} pattern="[A-Za-z0-9_\-]{3,20}" title="3 à 20 lettres sans accent, chiffres, tirets" />
    <label htmlFor="passe">Mot de passe</label><input id="passe" type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={8} maxLength={200} />
    {mode === 'protect' && <p className="hint">8 caractères au moins. Aucune adresse e-mail n’est demandée : un mot de passe perdu ne peut donc pas être récupéré.</p>}
    {error}<button className="primary" disabled={busy}>{mode === 'login' ? 'Se connecter' : 'Protéger mon gladiateur'}</button>
  </form>;
}

export function Settings({ state, busy, onProtect, onLogout, onRemove }: { state: State; busy: boolean; onProtect: (u: string, p: string) => void; onLogout: () => void; onRemove: () => void }) {
  const [sound, set] = useState(soundOn());
  const [confirm, setConfirm] = useState(false);
  const guest = !state.account?.username;
  return <main className="settings"><h1>Réglages</h1>
    <section className="card"><h2>Son</h2><label className="switch"><input type="checkbox" checked={sound} onChange={(e) => { set(e.target.checked); setSound(e.target.checked); }} /><span>Musique, foule et bruitages</span></label><p className="hint">Les animations suivent le réglage « réduire les animations » de votre appareil.</p></section>
    {api.demo ? <section className="card"><h2>Version d’essai</h2><p>La partie est enregistrée dans ce navigateur seulement. Les comptes et les adversaires humains demandent la version avec serveur.</p></section>
      : <section className="card"><h2>Compte</h2>{guest ? <><p>Vous jouez en invité : votre gladiateur n’est accessible que depuis ce navigateur. Un nom de compte et un mot de passe permettent de le retrouver ailleurs.</p><Credentials mode="protect" onSubmit={onProtect} busy={busy} /></> : <><p>Connecté sous le nom <b>{state.account!.username}</b>.</p><button className="secondary" onClick={onLogout}>Se déconnecter</button></>}</section>}
    <section className="card"><h2>Pendant un combat</h2><p>Espace met en pause, 1, 2 et 4 changent la vitesse, Échap passe au résultat.</p></section>
    <section className="card"><h2>Recommencer à zéro</h2><p>{api.demo ? 'Efface ce gladiateur et son histoire.' : 'Supprime le compte, le gladiateur et tous les combats. Son nom est aussi retiré de l’historique des autres joueurs.'}</p><button className="danger" onClick={() => setConfirm(true)}>{api.demo ? 'Effacer la partie' : 'Supprimer mon compte'}</button></section>
    {confirm && <Dialog title="Tout effacer ?" onClose={() => setConfirm(false)}><p>{state.gladiator?.name} disparaîtra pour de bon. Cette action est définitive.</p><div className="row"><button className="secondary" onClick={() => setConfirm(false)}>Garder</button><button className="danger" disabled={busy} onClick={() => { setConfirm(false); onRemove(); }}>Tout effacer</button></div></Dialog>}
  </main>;
}
