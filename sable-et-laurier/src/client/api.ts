import { createGame, summarize, type FightRecord, type FightSummary, type Store } from '../shared/game';
import { RuleError, type CreateInput, type Gladiator } from '../shared/rules';
import type { BehaviorId, Stats } from '../shared/types';

export interface State { account: { username: string | null } | null; gladiator: Gladiator | null; fights: FightSummary[] }
export interface Api {
  /** Vrai pour la version d'essai : tout reste dans ce navigateur, sans compte ni autres joueurs. */
  demo: boolean;
  me(): Promise<State>;
  start(): Promise<State>;
  create(input: CreateInput): Promise<State>;
  allocate(add: Stats): Promise<State>;
  behavior(b: BehaviorId): Promise<State>;
  skill(id: string): Promise<State>;
  respec(): Promise<State>;
  equip(item: string): Promise<State>;
  sell(item: string): Promise<State>;
  buy(weapon: string): Promise<State>;
  fight(offer: string): Promise<{ fight: FightRecord; state: State }>;
  replay(id: string): Promise<FightRecord>;
  protect(username: string, password: string): Promise<State>;
  login(username: string, password: string): Promise<State>;
  logout(): Promise<void>;
  remove(): Promise<void>;
}

async function call<T>(method: string, path: string, body?: object): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api${path}`, { method, credentials: 'same-origin', headers: method === 'POST' ? { 'content-type': 'application/json' } : {}, body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined, signal: AbortSignal.timeout(15_000) });
  } catch { throw new RuleError('reseau'); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new RuleError((data as { error?: string }).error ?? 'erreur_serveur');
  return data as T;
}

const remote: Api = {
  demo: false,
  me: () => call('GET', '/me'),
  start: () => call('POST', '/guest'),
  create: (input) => call('POST', '/gladiator', input),
  allocate: (add) => call('POST', '/gladiator/points', add),
  behavior: (behavior) => call('POST', '/gladiator/behavior', { behavior }),
  skill: (skill) => call('POST', '/gladiator/skill', { skill }),
  respec: () => call('POST', '/gladiator/respec'),
  equip: (item) => call('POST', '/items/equip', { item }),
  sell: (item) => call('POST', '/items/sell', { item }),
  buy: (weapon) => call('POST', '/items/buy', { weapon }),
  async fight(offer) { const { fight, ...state } = await call<State & { fight: FightRecord }>('POST', '/fights', { offer }); return { fight, state }; },
  replay: (id) => call('GET', `/fights/${id}`),
  protect: (username, password) => call('POST', '/account', { username, password }),
  login: (username, password) => call('POST', '/login', { username, password }),
  logout: () => call('POST', '/logout'),
  remove: () => call('DELETE', '/account'),
};

const KEY = 'laurier-partie-1';
/** Même jeu que le serveur, branché sur le stockage du navigateur. Sert à la page d'essai. */
function createLocal(): Api {
  let memory: { gladiator: Gladiator | null; fights: FightRecord[] } = { gladiator: null, fights: [] };
  try { memory = JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? memory; } catch { /* stockage indisponible : la partie dure le temps de la visite */ }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* idem */ } };
  const store: Store = {
    async tx(_player, run) {
      const draft = structuredClone(memory);
      const out = await run({
        load: async () => draft.gladiator && structuredClone(draft.gladiator),
        save: async (g) => { draft.gladiator = structuredClone(g); },
        addFight: async (f) => { draft.fights = [f, ...draft.fights].slice(0, 20); },
        lastFightAt: async () => (draft.fights[0] ? Date.parse(draft.fights[0].at) : 0),
        log: async () => {},
      });
      memory = draft; keep();
      return out;
    },
    rivals: async () => [],
    fights: async () => memory.fights.map(summarize),
    fight: async (_player, id) => memory.fights.find((f) => f.id === id) ?? null,
  };
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
  const game = createGame({ store, newId, newSeed: () => crypto.getRandomValues(new Uint32Array(1))[0]!, now: Date.now });
  const state = async (v: Promise<{ gladiator: Gladiator | null; fights: FightSummary[] }>): Promise<State> => ({ account: { username: null }, ...(await v) });
  const never = async () => { throw new RuleError('erreur_serveur'); };
  return {
    demo: true,
    me: () => state(game.view('local')), start: () => state(game.view('local')),
    create: (i) => state(game.create('local', i)), allocate: (a) => state(game.allocate('local', a)), behavior: (b) => state(game.behavior('local', b)),
    skill: (s) => state(game.skill('local', s)), respec: () => state(game.respec('local')), equip: (i) => state(game.equip('local', i)), sell: (i) => state(game.sell('local', i)), buy: (w) => state(game.buy('local', w)),
    async fight(offer) { const { fight, view } = await game.fight('local', offer); return { fight, state: await state(Promise.resolve(view)) }; },
    replay: (id) => game.replay('local', id),
    protect: never, login: never, logout: async () => {},
    remove: async () => { memory = { gladiator: null, fights: [] }; keep(); },
  };
}

declare const __DEMO__: boolean;
export const api: Api = __DEMO__ ? createLocal() : remote;
