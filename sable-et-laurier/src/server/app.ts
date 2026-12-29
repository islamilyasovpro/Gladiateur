import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import serveStatic from '@fastify/static';
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import { randomInt, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { createGame } from '../shared/game';
import { behaviorIds, styleIds } from '../shared/generate';
import { RuleError } from '../shared/rules';
import { createAccounts, type Player } from './accounts';
import type { Db } from './db';
import { createStore } from './store';

const COOKIE = 'laurier';
const points = z.number().int().min(0).max(200);
const variant = z.number().int().min(0).max(50);
const id = z.uuid();
const schemas = {
  create: z.strictObject({
    name: z.string().max(40), style: z.enum(styleIds as [string, ...string[]]), origin: z.string().max(30),
    appearance: z.strictObject({ build: variant, skin: variant, face: variant, hair: variant, hairColor: variant, eyes: variant, beard: variant, marking: variant, outfit: variant }),
  }),
  allocate: z.strictObject({ force: points, endurance: points, agilite: points }),
  behavior: z.strictObject({ behavior: z.enum(behaviorIds as [string, ...string[]]) }),
  skill: z.strictObject({ skill: z.string().max(40) }),
  item: z.strictObject({ item: id }),
  weapon: z.strictObject({ weapon: z.string().max(40) }),
  fight: z.strictObject({ offer: id }),
  credentials: z.strictObject({ username: z.string().trim().toLowerCase().regex(/^[a-z0-9_-]{3,20}$/), password: z.string().min(8).max(200) }),
};

export interface AppOptions { db: Db; staticDir?: string; secureCookies: boolean; trustProxy?: boolean; logger?: boolean; limits?: boolean; now?: () => number }

export async function buildApp({ db, staticDir, secureCookies, trustProxy = false, logger = false, limits = true, now = Date.now }: AppOptions) {
  const app = Fastify({ logger: logger && { redact: ['req.headers.cookie', 'req.headers.authorization'] }, trustProxy, bodyLimit: 8 * 1024 });
  const accounts = createAccounts(db);
  const game = createGame({ store: createStore(db), newId: randomUUID, newSeed: () => randomInt(0, 2 ** 32), now });

  // Seul le JSON est accepté : un formulaire posté depuis un autre site ne peut pas atteindre l'API.
  app.removeContentTypeParser('text/plain');
  await app.register(cookie);
  if (limits) await app.register(rateLimit, { max: 240, timeWindow: '1 minute', errorResponseBuilder: () => Object.assign(new Error('trop_vite'), { statusCode: 429 }) });

  app.addHook('onRequest', async (req, reply) => {
    reply.headers({
      'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'x-frame-options': 'DENY',
      'content-security-policy': "default-src 'self'; img-src 'self' data:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    });
    if (req.url.startsWith('/api/')) reply.header('cache-control', 'no-store');
    const origin = req.headers.origin;
    if (req.method !== 'GET' && origin) {
      const host = URL.canParse(origin) ? new URL(origin).host : '';
      if (host !== req.headers.host) return reply.code(403).send({ error: 'origine_refusee' });
    }
  });

  app.setErrorHandler((error: Error & { statusCode?: number }, req, reply) => {
    if (error instanceof RuleError) return reply.code(['identifiants_invalides', 'session_absente'].includes(error.code) ? 401 : error.code === 'trop_vite' ? 429 : 409).send({ error: error.code });
    if (error instanceof z.ZodError) return reply.code(400).send({ error: 'requete_invalide' });
    if (error.statusCode === 429) return reply.code(429).send({ error: 'trop_vite' });
    if (error.statusCode && error.statusCode < 500) return reply.code(error.statusCode).send({ error: 'requete_invalide' });
    req.log.error(error);
    return reply.code(500).send({ error: 'erreur_serveur' });
  });

  const setCookie = (reply: FastifyReply, token: string) =>
    reply.setCookie(COOKIE, token, { path: '/', httpOnly: true, sameSite: 'lax', secure: secureCookies, maxAge: accounts.sessionSeconds });
  async function player(req: FastifyRequest): Promise<Player> {
    const p = await accounts.fromToken(req.cookies[COOKIE]);
    if (!p) throw new RuleError('session_absente');
    if (p.status !== 'active') throw new RuleError('compte_suspendu');
    return p;
  }
  const account = (p: Player) => ({ username: p.username });
  const full = async (p: Player) => ({ account: account(p), ...(await game.view(p.id)) });
  const strict = limits ? { config: { rateLimit: { max: 10, timeWindow: '10 minutes' } } } : {};
  const guests = limits ? { config: { rateLimit: { max: 20, timeWindow: '1 hour' } } } : {};

  app.get('/api/health', async () => { await db.query('SELECT 1'); return { ok: true }; });

  app.get('/api/me', async (req) => {
    const p = await accounts.fromToken(req.cookies[COOKIE]);
    if (!p) return { account: null, gladiator: null, fights: [] };
    if (p.status !== 'active') throw new RuleError('compte_suspendu');
    return full(p);
  });
  app.post('/api/guest', guests, async (req, reply) => {
    const existing = await accounts.fromToken(req.cookies[COOKIE]);
    if (existing) return full(existing);
    const token = await accounts.guest();
    setCookie(reply, token);
    return full((await accounts.fromToken(token))!);
  });
  app.post('/api/account', strict, async (req, reply) => {
    const { username, password } = schemas.credentials.parse(req.body);
    const token = await accounts.protect((await player(req)).id, username, password);
    setCookie(reply, token);
    return full((await accounts.fromToken(token))!);
  });
  app.post('/api/login', strict, async (req, reply) => {
    const { username, password } = schemas.credentials.parse(req.body);
    const token = await accounts.login(username, password);
    const old = req.cookies[COOKIE];
    if (old) await accounts.logout(old);
    setCookie(reply, token);
    const p = (await accounts.fromToken(token))!;
    if (p.status !== 'active') throw new RuleError('compte_suspendu');
    return full(p);
  });
  app.post('/api/logout', async (req, reply) => {
    if (req.cookies[COOKIE]) await accounts.logout(req.cookies[COOKIE]);
    reply.clearCookie(COOKIE, { path: '/' });
    return { ok: true };
  });
  app.delete('/api/account', async (req, reply) => {
    await accounts.remove((await player(req)).id);
    reply.clearCookie(COOKIE, { path: '/' });
    return { ok: true };
  });

  /** Route de jeu : joueur authentifié, corps validé, puis règle appliquée dans une transaction. */
  function action<S extends z.ZodType>(url: string, schema: S, run: (playerId: string, body: z.infer<S>) => Promise<object>) {
    app.post(url, async (req) => {
      const p = await player(req);
      const out = await run(p.id, schema.parse(req.body ?? {}));
      return { account: account(p), ...out };
    });
  }
  action('/api/gladiator', schemas.create, (p, b) => game.create(p, b as never));
  action('/api/gladiator/points', schemas.allocate, (p, b) => game.allocate(p, b));
  action('/api/gladiator/behavior', schemas.behavior, (p, b) => game.behavior(p, b.behavior as never));
  action('/api/gladiator/skill', schemas.skill, (p, b) => game.skill(p, b.skill));
  action('/api/gladiator/respec', z.strictObject({}), (p) => game.respec(p));
  action('/api/items/equip', schemas.item, (p, b) => game.equip(p, b.item));
  action('/api/items/sell', schemas.item, (p, b) => game.sell(p, b.item));
  action('/api/items/buy', schemas.weapon, (p, b) => game.buy(p, b.weapon));
  action('/api/fights', schemas.fight, async (p, b) => { const { fight, view } = await game.fight(p, b.offer); return { fight, ...view }; });
  app.get<{ Params: { id: string } }>('/api/fights/:id', async (req) => game.replay((await player(req)).id, id.parse(req.params.id)));

  if (staticDir) {
    await app.register(serveStatic, { root: staticDir, setHeaders: (res, path) => { res.header('cache-control', /[\\/]assets[\\/]/.test(path) ? 'public, max-age=31536000, immutable' : 'no-cache'); } });
    app.setNotFoundHandler((req, reply) => req.url.startsWith('/api/') || req.method !== 'GET' ? reply.code(404).send({ error: 'introuvable' }) : reply.sendFile('index.html'));
  }
  return { app, accounts };
}
