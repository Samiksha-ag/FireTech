// REST surface: health, and /api/v1/auth when an AuthService is configured.
//
// The refresh token lives in an httpOnly cookie scoped to /api/v1/auth, so page
// scripts can never read it. The access token travels in JSON and only in
// memory on the client. Cookie-carrying requests are refused from any origin
// outside CORS_ORIGINS, which closes CSRF on top of SameSite.
import express from 'express';
import { ERROR_CODES as ERR, ERROR_MESSAGES } from '@firetech/shared/events';
import { createTokenBucket } from '../lib/rateLimit.js';
import { AuthError, REFRESH_TTL_MS } from '../auth/authService.js';

export const REFRESH_COOKIE = 'ft_refresh';
const COOKIE_PATH = '/api/v1/auth';
/** 10 attempts, then one more every 6 s, per IP: enough for people, too slow for guessing. */
export const AUTH_RATE_LIMIT = Object.freeze({ capacity: 10, refillPerSec: 1 / 6 });
/**
 * New accounts per IP: 20 at once, then one every 2 minutes. Loose on purpose,
 * because a whole college lab or hostel can share one IP; tight enough that a
 * script can't fill the database with throwaway accounts.
 */
export const REGISTER_RATE_LIMIT = Object.freeze({ capacity: 20, refillPerSec: 1 / 120 });
/** Page-view beacons per IP: plenty for a lab full of students, useless for inflating the numbers. */
export const HIT_RATE_LIMIT = Object.freeze({ capacity: 30, refillPerSec: 1 / 10 });
/** Public skill card reads per IP: a recruiter clicking around is fine, scraping every id is not. */
export const CARD_RATE_LIMIT = Object.freeze({ capacity: 30, refillPerSec: 1 / 2 });
const MAX_TRACKED_IPS = 10_000;

const fail = (res, status, code, fields, message) =>
  res.status(status).json({ error: { code, message: message ?? ERROR_MESSAGES[code] ?? code, ...(fields ? { fields } : {}) } });

export function readCookie(header, name) {
  for (const part of String(header ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

/** Without a game server (tests of the HTTP app alone), nothing else holds account data. */
const NO_ACCOUNTS = Object.freeze({ busy: () => false, remove: async () => {} });

/**
 * @param {object} a
 * @param {import('../auth/authService.js').AuthService | null} a.auth
 * @param {string[]} a.corsOrigins
 * @param {{ secure: boolean, sameSite: 'lax' | 'strict' | 'none' }} a.cookie
 * @param {() => object} a.health
 * @param {import('../services/siteStats.js').SiteStats | null} [a.stats] counts page views and sign-ups
 * @param {{ publicCard(id: string): Promise<object | null> } | null} [a.cards] public Proof-of-Skill cards
 */
export function createHttpApp({ auth, corsOrigins, cookie, clock, log, health, trustProxy = false, accounts = NO_ACCOUNTS, stats = null, cards = null }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', trustProxy); // behind Caddy, req.ip must come from X-Forwarded-For
  const allowed = new Set(corsOrigins);

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowed.has(origin)) {
      res.set({ 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true', Vary: 'Origin' });
      if (req.method === 'OPTIONS') {
        res.set({ 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '600' });
        return res.status(204).end();
      }
    }
    next();
  });

  /** 503 while the database is unreachable, so an uptime monitor (DEPLOY.md) raises the alarm. */
  app.get('/api/v1/health', (req, res) => {
    const h = health();
    const ok = h.db !== 'down';
    res.status(ok ? 200 : 503).json({ ok, ...h });
  });

  /**
   * One page view, sent by the client as a beacon on load. No body, no cookie,
   * nothing stored about the visitor (see SiteStats). Always 204, so a refused
   * hit tells a script nothing.
   */
  const hitBuckets = new Map();
  app.post('/api/v1/hit', (req, res) => {
    const origin = req.headers.origin;
    if (stats && (!origin || allowed.has(origin))) {
      if (hitBuckets.size > MAX_TRACKED_IPS) hitBuckets.clear();
      const now = clock.now();
      if (!hitBuckets.has(req.ip)) hitBuckets.set(req.ip, createTokenBucket(HIT_RATE_LIMIT, now));
      if (hitBuckets.get(req.ip).take(now)) stats.visit({ ip: req.ip, userAgent: req.headers['user-agent'] });
    }
    res.status(204).end();
  });

  /** A public Proof-of-Skill card: no sign-in, no cookie, a short cache. 404 for unknown and private ones alike. */
  if (cards) {
    const cardBuckets = new Map();
    app.get('/api/v1/card/:id', async (req, res, next) => {
      try {
        if (cardBuckets.size > MAX_TRACKED_IPS) cardBuckets.clear();
        const now = clock.now();
        if (!cardBuckets.has(req.ip)) cardBuckets.set(req.ip, createTokenBucket(CARD_RATE_LIMIT, now));
        if (!cardBuckets.get(req.ip).take(now)) return fail(res, 429, ERR.RATE_LIMITED);
        const card = await cards.publicCard(req.params.id);
        if (!card) return fail(res, 404, ERR.NOT_FOUND);
        res.set('Cache-Control', 'no-store').json({ card }); // never cached on the way: a card made private must stop showing at once
      } catch (err) {
        next(err);
      }
    });
  }

  if (auth) {
    const buckets = new Map();
    const registerBuckets = new Map();
    const router = express.Router();

    router.use((req, res, next) => {
      const origin = req.headers.origin;
      if (origin && !allowed.has(origin)) return fail(res, 403, ERR.FORBIDDEN_ORIGIN);
      if (buckets.size > MAX_TRACKED_IPS) buckets.clear();
      const now = clock.now();
      if (!buckets.has(req.ip)) buckets.set(req.ip, createTokenBucket(AUTH_RATE_LIMIT, now));
      if (!buckets.get(req.ip).take(now)) return fail(res, 429, ERR.RATE_LIMITED);
      next();
    });
    router.use(express.json({ limit: '4kb' }));

    const setSession = (res, session) => {
      res.cookie(REFRESH_COOKIE, session.refreshToken, {
        httpOnly: true,
        secure: cookie.secure,
        sameSite: cookie.sameSite,
        path: COOKIE_PATH,
        maxAge: REFRESH_TTL_MS,
      });
      return { user: session.user, accessToken: session.accessToken, accessExpiresIn: session.accessExpiresIn };
    };
    const clearSession = (res) => res.clearCookie(REFRESH_COOKIE, { httpOnly: true, secure: cookie.secure, sameSite: cookie.sameSite, path: COOKIE_PATH });
    const handle = (fn) => async (req, res, next) => {
      try {
        await fn(req, res);
      } catch (err) {
        if (err instanceof AuthError) {
          if (err.code === ERR.SESSION_EXPIRED) clearSession(res);
          return fail(res, err.status, err.code, err.fields, err.publicMessage);
        }
        next(err);
      }
    };

    const registerLimit = (req, res, next) => {
      if (registerBuckets.size > MAX_TRACKED_IPS) registerBuckets.clear();
      const now = clock.now();
      if (!registerBuckets.has(req.ip)) registerBuckets.set(req.ip, createTokenBucket(REGISTER_RATE_LIMIT, now));
      if (!registerBuckets.get(req.ip).take(now)) return fail(res, 429, ERR.RATE_LIMITED);
      next();
    };

    router.post('/register', registerLimit, handle(async (req, res) => {
      const session = await auth.register(req.body);
      stats?.signup();
      res.status(201).json(setSession(res, session));
    }));
    router.post('/login', handle(async (req, res) => res.json(setSession(res, await auth.login(req.body)))));
    router.post('/forgot', handle(async (req, res) => {
      await auth.requestPasswordReset(req.body);
      res.status(202).json({ ok: true });
    }));
    router.post('/reset', handle(async (req, res) => {
      await auth.resetPassword(req.body);
      res.status(204).end();
    }));
    /** Account settings: the caller is whoever the access token says, never a field in the body. */
    const signedIn = (fn) => handle(async (req, res) => {
      const [scheme, token] = (req.headers.authorization ?? '').split(' ');
      const who = scheme === 'Bearer' ? await auth.verifyAccessToken(token) : null;
      if (!who) return fail(res, 401, ERR.SESSION_EXPIRED);
      await fn(req, res, who);
    });
    router.post('/password', signedIn(async (req, res, who) => res.json(setSession(res, await auth.changePassword(who.uid, req.body)))));
    router.post('/delete', signedIn(async (req, res, who) => {
      await auth.confirmDelete(who.uid, req.body);
      if (accounts.busy(who.uid)) return fail(res, 409, ERR.FINISH_MATCH_FIRST);
      await accounts.remove(who.uid); // friends, reports, live tabs
      await auth.removeAccount(who.uid); // sessions and the account itself
      log.info('account deleted by its owner', { uid: who.uid });
      clearSession(res);
      res.status(204).end();
    }));
    router.post('/refresh', handle(async (req, res) => res.json(setSession(res, await auth.refresh(readCookie(req.headers.cookie, REFRESH_COOKIE))))));
    router.post('/logout', handle(async (req, res) => {
      await auth.logout(readCookie(req.headers.cookie, REFRESH_COOKIE));
      clearSession(res);
      res.status(204).end();
    }));
    app.use('/api/v1/auth', router);
  }

  app.use((req, res) => fail(res, 404, ERR.NOT_FOUND));
  // Express 5 forwards rejected promises here. Malformed JSON arrives as a 400.
  app.use((err, req, res, next) => {
    if (err?.type === 'entity.parse.failed' || err?.type === 'entity.too.large') return fail(res, 400, ERR.INVALID_INPUT);
    log.error('http handler failed', { path: req.path, err });
    if (res.headersSent) return next(err);
    return fail(res, 500, ERR.INTERNAL);
  });

  return app;
}
