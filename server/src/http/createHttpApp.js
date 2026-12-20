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

/**
 * @param {object} a
 * @param {import('../auth/authService.js').AuthService | null} a.auth
 * @param {string[]} a.corsOrigins
 * @param {{ secure: boolean, sameSite: 'lax' | 'strict' | 'none' }} a.cookie
 * @param {() => object} a.health
 */
export function createHttpApp({ auth, corsOrigins, cookie, clock, log, health, trustProxy = false }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', trustProxy); // behind Caddy, req.ip must come from X-Forwarded-For
  const allowed = new Set(corsOrigins);

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowed.has(origin)) {
      res.set({ 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true', Vary: 'Origin' });
      if (req.method === 'OPTIONS') {
        res.set({ 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600' });
        return res.status(204).end();
      }
    }
    next();
  });

  app.get('/api/v1/health', (req, res) => res.json({ ok: true, ...health() }));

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

    router.post('/register', registerLimit, handle(async (req, res) => res.status(201).json(setSession(res, await auth.register(req.body)))));
    router.post('/login', handle(async (req, res) => res.json(setSession(res, await auth.login(req.body)))));
    router.post('/forgot', handle(async (req, res) => {
      await auth.requestPasswordReset(req.body);
      res.status(202).json({ ok: true });
    }));
    router.post('/reset', handle(async (req, res) => {
      await auth.resetPassword(req.body);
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
