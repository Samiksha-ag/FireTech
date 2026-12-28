import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { io as connectClient } from 'socket.io-client';
import { SERVER_EVENTS as S } from '@firetech/shared/events';
import { createApp } from '../../src/app.js';
import { HIT_RATE_LIMIT } from '../../src/http/createHttpApp.js';
import { FakeClock } from '../../src/lib/clock.js';
import { silentLogger } from '../../src/lib/logger.js';
import { mulberry32 } from '../../src/game/random.js';
import { loadQuestionBank } from '../../src/services/questionBank.js';
import { ProfileStore } from '../../src/services/profileStore.js';
import { MemoryPersistence } from '../../src/services/persistence.js';
import { AuthService } from '../../src/auth/authService.js';
import { createAccessTokens } from '../../src/auth/tokens.js';
import { MemoryFriendRepo, MemoryRefreshTokenRepo, MemoryUserRepo } from '../../src/repos/memory.js';
import { CONTENT_DIR } from './harness.js';

const ORIGIN = 'http://localhost:5173';
const apps = [];
after(async () => Promise.all(apps.map((a) => a.close())));

async function start(extra = {}) {
  const clock = new FakeClock(Date.UTC(2026, 11, 13));
  const users = new MemoryUserRepo();
  const friendRepo = new MemoryFriendRepo();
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
    friendRepo,
    corsOrigins: [ORIGIN],
    ...extra,
  });
  const port = await app.listen(0);
  apps.push(app);
  const base = `http://localhost:${port}`;

  let cookie = null; // a tiny cookie jar for ft_refresh
  async function call(path, { body, origin = ORIGIN, raw, method = 'POST', withCookie = true, token } = {}) {
    const res = await fetch(base + path, {
      method,
      headers: {
        ...(origin ? { origin } : {}),
        ...(body !== undefined || raw !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(withCookie && cookie ? { cookie } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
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
  return { app, base, clock, users, friendRepo, call, socket, getCookie: () => cookie, setCookie: (c) => (cookie = c) };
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
    assert.deepEqual(health.body, { ok: true, liveMatches: 0, online: 0 });
    const missing = await t.call('/api/v1/nope', { method: 'GET' });
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.code, 'NOT_FOUND');
  });

  test('health turns 503 while the database is down, so the uptime monitor sends an alert', async () => {
    let up = true;
    const t = await start({ dbUp: () => up });
    const fine = await t.call('/api/v1/health', { method: 'GET' });
    assert.equal(fine.status, 200);
    assert.deepEqual(fine.body, { ok: true, liveMatches: 0, online: 0, db: 'up' });
    up = false;
    const down = await t.call('/api/v1/health', { method: 'GET' });
    assert.equal(down.status, 503);
    assert.equal(down.body.ok, false);
    assert.equal(down.body.db, 'down');
  });
});

describe('account settings', () => {
  const connected = (s) =>
    new Promise((resolve, reject) => {
      s.once('connect', resolve);
      s.once('connect_error', reject);
    });

  test('change password: needs the current one; other sign-ins end, this one carries on', async () => {
    const t = await start();
    const first = await t.call('/api/v1/auth/register', { body: ana });
    const cookieA = t.getCookie();
    await t.call('/api/v1/auth/login', { body: { email: ana.email, password: ana.password } });
    const cookieB = t.getCookie(); // a second device
    t.setCookie(cookieA);
    const url = '/api/v1/auth/password';

    const anon = await t.call(url, { body: { currentPassword: ana.password, password: 'brand new pass' } });
    assert.equal(anon.status, 401, 'no access token, no settings');
    const wrong = await t.call(url, { token: first.body.accessToken, body: { currentPassword: 'not it at all', password: 'brand new pass' } });
    assert.deepEqual([wrong.status, wrong.body.error.code, wrong.body.error.fields], [403, 'WRONG_PASSWORD', ['currentPassword']]);
    const same = await t.call(url, { token: first.body.accessToken, body: { currentPassword: ana.password, password: ana.password } });
    assert.equal(same.body.error.code, 'SAME_PASSWORD');
    const short = await t.call(url, { token: first.body.accessToken, body: { currentPassword: ana.password, password: 'short' } });
    assert.deepEqual([short.status, short.body.error.fields], [400, ['password']]);

    t.clock.advance(60_000); // the per-IP auth limit refills: 10 calls so far
    const ok = await t.call(url, { token: first.body.accessToken, body: { currentPassword: ana.password, password: 'brand new pass' } });
    assert.equal(ok.status, 200);
    assert.ok(ok.body.accessToken);
    assert.notEqual(t.getCookie(), cookieA, 'a fresh session cookie');
    assert.equal((await t.call('/api/v1/auth/refresh')).status, 200, 'this device stays signed in');
    t.setCookie(cookieB);
    assert.equal((await t.call('/api/v1/auth/refresh')).status, 401, 'the other device is signed out');
    assert.equal((await t.call('/api/v1/auth/login', { body: { email: ana.email, password: ana.password } })).status, 401);
    assert.equal((await t.call('/api/v1/auth/login', { body: { email: ana.email, password: 'brand new pass' } })).status, 200);
  });

  test('wrong current passwords are throttled like sign-in', async () => {
    const t = await start();
    const { body } = await t.call('/api/v1/auth/register', { body: ana });
    // 6 s apart keeps the per-IP limit happy; the per-account one (10, then 1 a minute) is what stops this.
    const codes = [];
    for (let i = 0; i < 13; i++) {
      t.clock.advance(6_000);
      codes.push((await t.call('/api/v1/auth/delete', { token: body.accessToken, body: { password: `wrong guess ${i}` } })).body.error.code);
    }
    assert.deepEqual(codes.slice(0, 10), Array(10).fill('WRONG_PASSWORD'));
    assert.equal(codes.at(-1), 'LOGIN_THROTTLED');
    assert.ok(await t.users.findAuth(body.user.uid), 'still there');
  });

  test('delete account: password, not during a match; data, friends and open tabs go; the email is free again', async () => {
    const t = await start();
    const a = await t.call('/api/v1/auth/register', { body: ana });
    const b = await t.call('/api/v1/auth/register', { body: { email: 'ben@example.com', username: 'ben_dev', password: 'another horse' } });
    const [anaUid, benUid] = [a.body.user.uid, b.body.user.uid];
    await t.friendRepo.request(anaUid, benUid, 1);
    await t.friendRepo.accept(benUid, anaUid, 2);
    const tab = t.socket(a.body.accessToken);
    await connected(tab);
    const benTab = t.socket(b.body.accessToken);
    await connected(benTab);
    t.setCookie(null);
    await t.call('/api/v1/auth/login', { body: { email: ana.email, password: ana.password } }); // ana's cookie

    const url = '/api/v1/auth/delete';
    const wrong = await t.call(url, { token: a.body.accessToken, body: { password: 'not it at all' } });
    assert.equal(wrong.body.error.code, 'WRONG_PASSWORD');
    t.app.service.matchIdFor = () => 'm-live';
    const busy = await t.call(url, { token: a.body.accessToken, body: { password: ana.password } });
    assert.deepEqual([busy.status, busy.body.error.code], [409, 'FINISH_MATCH_FIRST']);
    delete t.app.service.matchIdFor;

    const cut = new Promise((resolve) => tab.once('disconnect', resolve));
    const benList = new Promise((resolve) => benTab.on(S.FRIENDS_UPDATE, (v) => v.friends.length === 0 && resolve(v)));
    const done = await t.call(url, { token: a.body.accessToken, body: { password: ana.password } });
    assert.equal(done.status, 204);
    assert.match(done.setCookie, /ft_refresh=;/, 'the cookie is cleared');
    assert.equal(await cut, 'io server disconnect', 'open tabs are cut off');
    await benList; // ben's list updates live

    const again = t.socket(a.body.accessToken); // the access token is still within its 15 minutes
    await assert.rejects(connected(again), /ACCOUNT_DELETED/);
    assert.equal(await t.users.findAuth(anaUid), null);
    assert.deepEqual(await t.friendRepo.list(benUid), []);
    assert.equal((await t.call('/api/v1/auth/login', { body: { email: ana.email, password: ana.password } })).status, 401);
    assert.equal((await t.call('/api/v1/auth/register', { body: ana })).status, 201, 'the email and name can be used again');
    for (const s of [tab, benTab, again]) s.disconnect();
  });
});

describe('page-view beacon', () => {
  test('/hit counts a view from our site; other sites and floods are ignored quietly; sign-ups count', async () => {
    const t = await start();
    const hit = (headers) => fetch(t.base + '/api/v1/hit', { method: 'POST', headers: { 'user-agent': 'Mozilla/5.0 Chrome/140', ...headers } });
    assert.equal((await hit({ origin: ORIGIN })).status, 204);
    assert.equal((await hit({ origin: 'https://evil.example' })).status, 204, 'refused, but it looks the same');
    assert.equal((await hit({ origin: ORIGIN, 'user-agent': 'Googlebot/2.1' })).status, 204);
    for (let i = 0; i < 40; i++) await hit({ origin: ORIGIN }); // over the per-IP budget
    await t.call('/api/v1/auth/register', { body: ana });
    await t.app.siteStats.flush();
    const [today] = await t.app.siteStats.repo.recent(1);
    assert.equal(today.visitors, 1);
    assert.equal(today.views, HIT_RATE_LIMIT.capacity - 1, 'capped by the per-IP budget (the crawler used one token, the other site none)');
    assert.equal(today.signups, 1);
  });
});

