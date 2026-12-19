import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { io as connectClient } from 'socket.io-client';
import { SERVER_EVENTS as S } from '@firetech/shared/events';
import { createApp } from '../../src/app.js';
import { FakeClock } from '../../src/lib/clock.js';
import { silentLogger } from '../../src/lib/logger.js';
import { mulberry32 } from '../../src/game/random.js';
import { loadQuestionBank } from '../../src/services/questionBank.js';
import { ProfileStore } from '../../src/services/profileStore.js';
import { MemoryPersistence } from '../../src/services/persistence.js';
import { AuthService } from '../../src/auth/authService.js';
import { createAccessTokens } from '../../src/auth/tokens.js';
import { MemoryRefreshTokenRepo, MemoryUserRepo } from '../../src/repos/memory.js';
import { CONTENT_DIR } from './harness.js';

const ORIGIN = 'http://localhost:5173';
const apps = [];
after(async () => Promise.all(apps.map((a) => a.close())));

async function start() {
  const clock = new FakeClock(Date.UTC(2026, 11, 13));
  const users = new MemoryUserRepo();
  const auth = new AuthService({ users, refreshTokens: new MemoryRefreshTokenRepo(), accessTokens: createAccessTokens({ secret: 's'.repeat(40) }), clock });
  const app = createApp({
    clock,
    rng: mulberry32(1),
    log: silentLogger,
    questionBank: await loadQuestionBank(CONTENT_DIR),
    profiles: new ProfileStore({ repo: users }),
    persistence: new MemoryPersistence(),
    authenticate: async (h) => (typeof h?.auth?.token === 'string' ? auth.verifyAccessToken(h.auth.token) : null),
    auth,
    corsOrigins: [ORIGIN],
  });
  const port = await app.listen(0);
  apps.push(app);
  const base = `http://localhost:${port}`;

  let cookie = null; // a tiny cookie jar for ft_refresh
  async function call(path, { body, origin = ORIGIN, raw, method = 'POST', withCookie = true } = {}) {
    const res = await fetch(base + path, {
      method,
      headers: {
        ...(origin ? { origin } : {}),
        ...(body !== undefined || raw !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(withCookie && cookie ? { cookie } : {}),
      },
      body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
    });
    const set = res.headers.getSetCookie().find((c) => c.startsWith('ft_refresh='));
    if (set) cookie = set.split(';')[0].endsWith('=') ? null : set.split(';')[0];
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null, setCookie: set, headers: res.headers };
  }

  function socket(token) {
    const s = connectClient(base, { auth: token === undefined ? {} : { token }, transports: ['websocket'], forceNew: true, reconnection: false });
    return s;
  }
  return { app, clock, users, call, socket, getCookie: () => cookie, setCookie: (c) => (cookie = c) };
}

const ana = { email: 'ana@example.com', username: 'ana_dev', password: 'correct horse' };

describe('REST auth + socket handshake', () => {
  test('sign up → httpOnly refresh cookie + access token → the socket knows who you are', async () => {
    const t = await start();
    const res = await t.call('/api/v1/auth/register', { body: ana });
    assert.equal(res.status, 201);
    assert.match(res.body.user.uid, /^\d{9}$/);
    assert.ok(res.body.accessToken);
    assert.equal(res.body.refreshToken, undefined, 'the refresh token never appears in JSON');
    assert.match(res.setCookie, /HttpOnly/i);
    assert.match(res.setCookie, /Path=\/api\/v1\/auth/);
    assert.match(res.setCookie, /SameSite=Lax/i);
    assert.equal(res.headers.get('access-control-allow-origin'), ORIGIN);
    assert.equal(res.headers.get('access-control-allow-credentials'), 'true');

    const s = t.socket(res.body.accessToken);
    const profile = await new Promise((resolve, reject) => {
      s.once(S.PROFILE_UPDATE, resolve);
      s.once('connect_error', reject);
    });
    s.disconnect();
    assert.equal(profile.uid, res.body.user.uid);
    assert.equal(profile.username, 'ana_dev');
  });

  test('sockets without a token, or with a bad one, are refused', async () => {
    const t = await start();
    for (const token of [undefined, 'not-a-jwt']) {
      const s = t.socket(token);
      const err = await new Promise((resolve) => s.once('connect_error', resolve));
      s.disconnect();
      assert.equal(err.message, 'UNAUTHENTICATED');
    }
  });

  test('refresh uses the cookie and rotates it; logout clears it', async () => {
    const t = await start();
    await t.call('/api/v1/auth/register', { body: ana });
    const before = t.getCookie();
    const r = await t.call('/api/v1/auth/refresh');
    assert.equal(r.status, 200);
    assert.equal(r.body.user.username, 'ana_dev');
    assert.notEqual(t.getCookie(), before, 'rotated');

    assert.equal((await t.call('/api/v1/auth/logout')).status, 204);
    assert.equal(t.getCookie(), null, 'cookie cleared');
    const after = await t.call('/api/v1/auth/refresh');
    assert.equal(after.status, 401);
    assert.equal(after.body.error.code, 'SESSION_EXPIRED');
  });

  test('sign in; wrong password is a 401; malformed or oversized bodies are a 400', async () => {
    const t = await start();
    await t.call('/api/v1/auth/register', { body: ana });
    t.setCookie(null);
    assert.equal((await t.call('/api/v1/auth/login', { body: { email: ana.email, password: ana.password } })).status, 200);
    const wrong = await t.call('/api/v1/auth/login', { body: { email: ana.email, password: 'nope nope' } });
    assert.equal(wrong.status, 401);
    assert.equal(wrong.body.error.code, 'INVALID_CREDENTIALS');
    assert.equal((await t.call('/api/v1/auth/login', { raw: '{not json' })).status, 400);
    assert.equal((await t.call('/api/v1/auth/login', { raw: JSON.stringify({ email: 'a@b.co', password: 'x'.repeat(5000) }) })).status, 400);
    const dup = await t.call('/api/v1/auth/register', { body: ana });
    assert.equal(dup.status, 409);
    assert.deepEqual(dup.body.error.fields, ['email']);
  });

  test('other websites are refused, and login attempts are rate-limited per IP', async () => {
    const t = await start();
    const evil = await t.call('/api/v1/auth/refresh', { origin: 'https://evil.example' });
    assert.equal(evil.status, 403);
    assert.equal(evil.headers.get('access-control-allow-origin'), null);

    const statuses = [];
    for (let i = 0; i < 12; i++) statuses.push((await t.call('/api/v1/auth/login', { body: { email: 'x@y.co', password: 'whatever1' } })).status);
    assert.deepEqual(statuses.slice(0, 10), Array(10).fill(401), 'ten tries (the refused origin never reached the limiter)');
    assert.deepEqual(statuses.slice(10), [429, 429], 'then throttled');
    t.clock.advance(60_000);
    assert.equal((await t.call('/api/v1/auth/login', { body: { email: 'x@y.co', password: 'whatever1' } })).status, 401, 'refilled');
  });

  test('a reserved or offensive username is a 400 naming the field', async () => {
    const t = await start();
    const res = await t.call('/api/v1/auth/register', { body: { ...ana, username: 'FireTech_admin' } });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'USERNAME_NOT_ALLOWED');
    assert.deepEqual(res.body.error.fields, ['username']);
  });

  test('sign-ups are rate-limited per IP on top of the auth limit', async () => {
    const t = await start();
    const statuses = [];
    for (let i = 0; i < 24; i++) {
      t.setCookie(null);
      const res = await t.call('/api/v1/auth/register', { body: { email: `p${i}@example.com`, username: `player_${i}`, password: 'correct horse' } });
      statuses.push(res.body?.error?.code ?? res.status);
      t.clock.advance(6_000); // keeps the general auth bucket topped up
    }
    assert.deepEqual(statuses.slice(0, 20), Array(20).fill(201), 'twenty accounts at once');
    assert.deepEqual(statuses.slice(-2), ['RATE_LIMITED', 'RATE_LIMITED'], 'then throttled');
    t.clock.advance(120_000);
    assert.equal((await t.call('/api/v1/auth/register', { body: { email: 'late@example.com', username: 'late_one', password: 'correct horse' } })).status, 201, 'refilled');
  });

  test('one player can hold at most five sockets', async () => {
    const t = await start();
    const { body } = await t.call('/api/v1/auth/register', { body: ana });
    const open = [];
    for (let i = 0; i < 5; i++) {
      const s = t.socket(body.accessToken);
      await new Promise((resolve, reject) => {
        s.once('connect', resolve);
        s.once('connect_error', reject);
      });
      open.push(s);
    }
    const sixth = t.socket(body.accessToken);
    const err = await new Promise((resolve) => sixth.once('connect_error', resolve));
    assert.equal(err.message, 'TOO_MANY_TABS');
    sixth.disconnect();
    open.pop().disconnect();
    await new Promise((r) => setTimeout(r, 50));
    const again = t.socket(body.accessToken);
    await new Promise((resolve, reject) => {
      again.once('connect', resolve);
      again.once('connect_error', reject);
    });
    for (const s of [...open, again]) s.disconnect();
  });

  test('forgot-password is a 503 when the server has no mailer', async () => {
    const t = await start();
    const res = await t.call('/api/v1/auth/forgot', { body: { email: ana.email } });
    assert.equal(res.status, 503);
    assert.equal(res.body.error.code, 'MAIL_UNAVAILABLE');
    const reset = await t.call('/api/v1/auth/reset', { body: { token: 'x'.repeat(43), password: 'brand new pass' } });
    assert.equal(reset.status, 400);
    assert.equal(reset.body.error.code, 'RESET_LINK_INVALID');
  });

  test('CORS preflight from the client origin; health and 404 stay JSON', async () => {
    const t = await start();
    const pre = await t.call('/api/v1/auth/login', { method: 'OPTIONS' });
    assert.equal(pre.status, 204);
    assert.match(pre.headers.get('access-control-allow-headers'), /content-type/i);
    const health = await t.call('/api/v1/health', { method: 'GET' });
    assert.deepEqual(health.body, { ok: true, liveMatches: 0 });
    const missing = await t.call('/api/v1/nope', { method: 'GET' });
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.code, 'NOT_FOUND');
  });
});
