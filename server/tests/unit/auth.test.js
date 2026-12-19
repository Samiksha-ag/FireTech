import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { SignJWT } from 'jose';
import { FakeClock } from '../../src/lib/clock.js';
import { AuthService, AuthError, REFRESH_TTL_MS, REUSE_GRACE_MS } from '../../src/auth/authService.js';
import { createAccessTokens } from '../../src/auth/tokens.js';
import { hashPassword, verifyPassword } from '../../src/auth/passwords.js';
import { MemoryRefreshTokenRepo, MemoryUserRepo } from '../../src/repos/memory.js';
import { ProfileStore } from '../../src/services/profileStore.js';
import { usernameProblem } from '@firetech/shared/constants';

const SECRET = 'x'.repeat(40);
const ana = { email: 'Ana@Example.com', username: 'ana_dev', password: 'correct horse' };

function setup({ makeUid } = {}) {
  const clock = new FakeClock(Date.UTC(2026, 11, 13));
  const users = new MemoryUserRepo();
  const refreshTokens = new MemoryRefreshTokenRepo();
  const auth = new AuthService({ users, refreshTokens, accessTokens: createAccessTokens({ secret: SECRET }), clock, ...(makeUid ? { makeUid } : {}) });
  return { clock, users, refreshTokens, auth };
}

async function rejects(promise, code) {
  await assert.rejects(promise, (err) => err instanceof AuthError && err.code === code);
}

describe('passwords', () => {
  test('scrypt hashes verify, and nothing else does', async () => {
    const h = await hashPassword('hunter22');
    assert.match(h, /^scrypt\$16384\$8\$1\$/);
    assert.notEqual(h, await hashPassword('hunter22'), 'salted');
    assert.equal(await verifyPassword('hunter22', h), true);
    assert.equal(await verifyPassword('hunter23', h), false);
    assert.equal(await verifyPassword('hunter22', 'garbage'), false);
  });
});

describe('auth service', () => {
  test('sign-up gives a 9-digit gaming UID and a working access token', async () => {
    const { auth } = setup();
    const s = await auth.register(ana);
    assert.match(s.user.uid, /^[1-9]\d{8}$/);
    assert.equal(s.user.username, 'ana_dev');
    assert.ok(s.refreshToken.length >= 40);
    assert.deepEqual(await auth.verifyAccessToken(s.accessToken), { uid: s.user.uid, username: 'ana_dev' });
  });

  test('emails and usernames are unique ignoring case; bad input names its fields', async () => {
    const { auth } = setup();
    await auth.register(ana);
    await rejects(auth.register({ ...ana, username: 'other' }), 'EMAIL_TAKEN');
    await rejects(auth.register({ ...ana, email: 'b@example.com', username: 'ANA_DEV' }), 'USERNAME_TAKEN');
    await assert.rejects(auth.register({ email: 'nope', username: 'a', password: 'short' }), (err) => {
      assert.equal(err.code, 'INVALID_INPUT');
      assert.deepEqual(err.fields.sort(), ['email', 'password', 'username']);
      return true;
    });
    await rejects(auth.register({ ...ana, email: 'c@example.com', username: 'c_user', isAdmin: true }), 'INVALID_INPUT');
  });

  test('offensive and reserved usernames are refused, and nothing is stored', async () => {
    const { auth } = setup();
    for (const [i, username] of ['FireTech_Official', 'admin_raj', 'Bot_42', 'sh1t_head', 'chuuutiya'].entries()) {
      await assert.rejects(auth.register({ ...ana, email: `x${i}@example.com`, username }), (err) => {
        assert.equal(err.code, 'USERNAME_NOT_ALLOWED');
        assert.equal(err.status, 400);
        assert.deepEqual(err.fields, ['username']);
        return true;
      });
    }
    assert.equal((await auth.register({ ...ana, email: 'ok@example.com', username: 'Kshitij_99' })).user.username, 'Kshitij_99');
  });

  test('wrong passwords are throttled per account; a correct sign-in clears the count', async () => {
    const { auth, clock } = setup();
    await auth.register(ana);
    for (let i = 0; i < 10; i++) await rejects(auth.login({ email: ana.email, password: 'wrong guess' }), 'INVALID_CREDENTIALS');
    await rejects(auth.login({ email: ana.email, password: ana.password }), 'LOGIN_THROTTLED');
    clock.advance(60_000);
    assert.equal((await auth.login({ email: ana.email, password: ana.password })).user.username, 'ana_dev');
    for (let i = 0; i < 10; i++) await rejects(auth.login({ email: ana.email, password: 'wrong guess' }), 'INVALID_CREDENTIALS');
    await rejects(auth.login({ email: 'someone@else.com', password: 'wrong guess' }), 'INVALID_CREDENTIALS');
  });

  test('a UID collision just draws another UID', async () => {
    const uids = ['111111111', '111111111', '222222222'];
    const { auth } = setup({ makeUid: () => uids.shift() });
    assert.equal((await auth.register(ana)).user.uid, '111111111');
    assert.equal((await auth.register({ ...ana, email: 'b@example.com', username: 'ben' })).user.uid, '222222222');
  });

  test('sign-in: right password works (email case-insensitive); wrong password and unknown email look the same', async () => {
    const { auth } = setup();
    const { user } = await auth.register(ana);
    assert.equal((await auth.login({ email: 'ana@example.COM', password: ana.password })).user.uid, user.uid);
    await rejects(auth.login({ email: ana.email, password: 'wrong password' }), 'INVALID_CREDENTIALS');
    await rejects(auth.login({ email: 'ghost@example.com', password: ana.password }), 'INVALID_CREDENTIALS');
  });

  test('refresh rotates the token; replaying an old one after the grace window kills the whole session', async () => {
    const { auth, clock } = setup();
    const first = await auth.register(ana);
    const second = await auth.refresh(first.refreshToken);
    assert.notEqual(second.refreshToken, first.refreshToken);

    // Two tabs reloading together both present the same token: allowed briefly.
    const raced = await auth.refresh(first.refreshToken);
    assert.equal(raced.user.uid, first.user.uid);

    clock.advance(REUSE_GRACE_MS + 1);
    await rejects(auth.refresh(first.refreshToken), 'SESSION_EXPIRED');
    await rejects(auth.refresh(second.refreshToken), 'SESSION_EXPIRED'); // revoked with its family
    await rejects(auth.refresh(raced.refreshToken), 'SESSION_EXPIRED');
  });

  test('refresh tokens expire after 30 days; unknown or missing tokens are refused', async () => {
    const { auth, clock } = setup();
    const s = await auth.register(ana);
    clock.advance(REFRESH_TTL_MS);
    await rejects(auth.refresh(s.refreshToken), 'SESSION_EXPIRED');
    await rejects(auth.refresh('made-up'), 'SESSION_EXPIRED');
    await rejects(auth.refresh(undefined), 'SESSION_EXPIRED');
  });

  test('logout ends the session everywhere', async () => {
    const { auth, refreshTokens } = setup();
    const s = await auth.register(ana);
    const next = await auth.refresh(s.refreshToken);
    await auth.logout(next.refreshToken);
    assert.equal(refreshTokens.size, 0);
    await rejects(auth.refresh(next.refreshToken), 'SESSION_EXPIRED');
    await auth.logout('already-gone'); // harmless
  });

  test('access tokens: expire after 15 minutes; forged, unsigned or foreign tokens are refused', async () => {
    const { auth, clock } = setup();
    const s = await auth.register(ana);
    clock.advance(15 * 60 * 1000 - 1000);
    assert.ok(await auth.verifyAccessToken(s.accessToken));
    clock.advance(2000);
    assert.equal(await auth.verifyAccessToken(s.accessToken), null, 'expired');

    const now = Math.floor(clock.now() / 1000);
    const forged = await new SignJWT({ name: 'ana_dev' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(s.user.uid)
      .setIssuer('firetech')
      .setAudience('firetech-play')
      .setIssuedAt(now)
      .setExpirationTime(now + 60)
      .sign(new TextEncoder().encode('y'.repeat(40)));
    assert.equal(await auth.verifyAccessToken(forged), null, 'wrong key');

    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const unsigned = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: s.user.uid, name: 'x', iss: 'firetech', aud: 'firetech-play', exp: now + 60 })}.`;
    assert.equal(await auth.verifyAccessToken(unsigned), null, 'alg none');
    assert.equal(await auth.verifyAccessToken(42), null);
    assert.throws(() => createAccessTokens({ secret: 'short' }), /at least 32/);
  });
});

describe('profile store with a repository', () => {
  test('a stored profile is loaded at connect; character choice is written through; dev players never touch the repo', async () => {
    const users = new MemoryUserRepo();
    await users.create({ uid: '123456789', email: 'a@b.co', username: 'ana_dev', passwordHash: 'x' });
    await users.setCharacter('123456789', 'pixel');

    const store = new ProfileStore({ repo: users });
    await store.load({ uid: '123456789', username: 'ana_dev' });
    assert.equal(store.get('123456789').characterId, 'pixel');
    assert.equal(store.get('123456789').level, 0);

    store.setCharacter('123456789', 'cipher');
    await new Promise((r) => setImmediate(r));
    assert.equal((await users.findProfile('123456789')).characterId, 'cipher', 'survives a restart');

    await store.load({ uid: '123456789', username: 'claimed', dev: true });
    const fresh = new ProfileStore({ repo: users });
    await fresh.load({ uid: '123456789', username: 'claimed', dev: true });
    assert.equal(fresh.get('123456789').characterId, 'kernel', 'a dev identity gets a blank profile, not the account');
    assert.equal(fresh.view('123456789').dev, undefined, 'internal flag stays internal');
  });
});

describe('username filter', () => {
  test('catches slurs through case, digit swaps, repeats and underscores', () => {
    for (const n of ['FuUuCk', 'f_u_c_k', 'Sh1t_Head', 'bitch99', 'madarchod', 'chuuutiya', 'bsdk', 'big_ass', 'nigga', 'randi_x', 'tatti']) {
      assert.equal(usernameProblem(n), 'offensive', n);
    }
  });

  test('refuses names that pass for staff, the game or a bot', () => {
    for (const n of ['admin', 'the_admin', 'Moderator1', 'FireTech', 'fire_tech', 'support_team', 'staff', 'mod', 'r00t', 'Bot_42', 'bot7', 'null', 'guest']) {
      assert.equal(usernameProblem(n), 'reserved', n);
    }
  });

  test('leaves real names and words that only contain a bad word alone', () => {
    for (const n of ['samiksha', 'Kshitij_99', 'class_topper', 'badminton', 'therapist', 'Nigam_dev', 'Gandhi', 'uganda', 'station', 'crisis', 'Nazir', 'Suarez', 'Dickens', 'peacock', 'Assam', 'grandiose', 'Muthu', 'mc_stan', 'supportive', 'botanist', 'robot_x', 'Sexton', 'teamwork']) {
      assert.equal(usernameProblem(n), null, n);
    }
  });
});
