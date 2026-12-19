// Sign-up, sign-in and sessions. Knows nothing about HTTP or sockets: routes
// call it and map AuthError codes to status codes.
//
// Sessions: a 15-minute access JWT (sent in the socket handshake) plus a
// 30-day refresh token in an httpOnly cookie. Every refresh rotates the token.
// Presenting an already-used token means it was copied, so the whole family
// (every token descended from that sign-in) is revoked — except within a short
// grace window, because two tabs reloading at once legitimately race.
import { randomInt } from 'node:crypto';
import { ERROR_CODES as ERR } from '@firetech/shared/events';
import { parseAuthBody } from '@firetech/shared/schemas';
import { usernameProblem } from '@firetech/shared/constants';
import { DUMMY_HASH, hashPassword, verifyPassword } from './passwords.js';
import { hashRefreshToken, newRefreshToken, newTokenFamily } from './tokens.js';
import { DuplicateKeyError } from '../repos/memory.js';
import { createTokenBucket } from '../lib/rateLimit.js';

export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const REUSE_GRACE_MS = 30_000;
const UID_ATTEMPTS = 5;
/**
 * Wrong passwords allowed per account: 10, then one more a minute. Per email,
 * not per IP, so guessing from many machines is just as slow. Only failures
 * count, and a correct sign-in clears the slate.
 */
export const LOGIN_FAILURE_LIMIT = Object.freeze({ capacity: 10, refillPerSec: 1 / 60 });
const MAX_TRACKED_EMAILS = 10_000;

export class AuthError extends Error {
  constructor(code, status, fields) {
    super(code);
    this.code = code;
    this.status = status;
    this.fields = fields;
  }
}

/** The permanent 9-digit gaming UID from the PRD. Never starts with 0. */
export const newGamingUid = () => String(randomInt(100_000_000, 1_000_000_000));

export class AuthService {
  /**
   * @param {object} a
   * @param {import('../repos/memory.js').MemoryUserRepo} a.users
   * @param {import('../repos/memory.js').MemoryRefreshTokenRepo} a.refreshTokens
   * @param {ReturnType<import('./tokens.js').createAccessTokens>} a.accessTokens
   * @param {{ now(): number }} a.clock
   */
  #loginFailures = new Map();

  constructor({ users, refreshTokens, accessTokens, clock, makeUid = newGamingUid }) {
    this.users = users;
    this.refreshTokens = refreshTokens;
    this.accessTokens = accessTokens;
    this.clock = clock;
    this.makeUid = makeUid;
  }

  async register(body) {
    const parsed = parseAuthBody('register', body);
    if (!parsed.ok) throw new AuthError(ERR.INVALID_INPUT, 400, parsed.fields);
    const { email, username, password } = parsed.data;
    if (usernameProblem(username)) throw new AuthError(ERR.USERNAME_NOT_ALLOWED, 400, ['username']);
    const passwordHash = await hashPassword(password);

    for (let attempt = 0; attempt < UID_ATTEMPTS; attempt++) {
      try {
        const user = await this.users.create({ uid: this.makeUid(), email, username, passwordHash });
        return this.#startSession(user);
      } catch (err) {
        if (!(err instanceof DuplicateKeyError)) throw err;
        if (err.field === 'email') throw new AuthError(ERR.EMAIL_TAKEN, 409, ['email']);
        if (err.field === 'username') throw new AuthError(ERR.USERNAME_TAKEN, 409, ['username']);
        // uid collision: 1 in 900 million per existing user. Draw again.
      }
    }
    throw new Error('could not allocate a unique gaming UID');
  }

  async login(body) {
    const parsed = parseAuthBody('login', body);
    if (!parsed.ok) throw new AuthError(ERR.INVALID_INPUT, 400, parsed.fields);
    const { email, password } = parsed.data;
    const now = this.clock.now();
    if (this.#loginFailures.size > MAX_TRACKED_EMAILS) this.#loginFailures.clear();
    const failures = this.#loginFailures.get(email);
    if (failures && !failures.peek(now)) throw new AuthError(ERR.LOGIN_THROTTLED, 429);
    const user = await this.users.findByEmail(email);
    const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) {
      if (!failures) this.#loginFailures.set(email, createTokenBucket(LOGIN_FAILURE_LIMIT, now));
      this.#loginFailures.get(email).take(now);
      throw new AuthError(ERR.INVALID_CREDENTIALS, 401);
    }
    this.#loginFailures.delete(email);
    return this.#startSession(user);
  }

  /** Exchanges a refresh token for a new access token and a new refresh token. */
  async refresh(rawToken) {
    if (typeof rawToken !== 'string' || !rawToken) throw new AuthError(ERR.SESSION_EXPIRED, 401);
    const now = this.clock.now();
    const { status, token } = await this.refreshTokens.markUsed(hashRefreshToken(rawToken), new Date(now));
    if (status === 'missing') throw new AuthError(ERR.SESSION_EXPIRED, 401);
    if (status === 'reused' && now - token.usedAt.getTime() > REUSE_GRACE_MS) {
      await this.refreshTokens.revokeFamily(token.family);
      throw new AuthError(ERR.SESSION_EXPIRED, 401);
    }
    if (token.expiresAt.getTime() <= now) throw new AuthError(ERR.SESSION_EXPIRED, 401);
    return this.#issue({ uid: token.uid, username: token.username }, token.family);
  }

  /** Ends the sign-in that this refresh token belongs to, on every tab. */
  async logout(rawToken) {
    if (typeof rawToken !== 'string' || !rawToken) return;
    const { status, token } = await this.refreshTokens.markUsed(hashRefreshToken(rawToken), new Date(this.clock.now()));
    if (status !== 'missing') await this.refreshTokens.revokeFamily(token.family);
  }

  /** For the socket handshake. */
  verifyAccessToken(token) {
    return this.accessTokens.verify(token, this.clock.now());
  }

  #startSession(user) {
    return this.#issue({ uid: user.uid, username: user.username }, newTokenFamily());
  }

  async #issue(who, family) {
    const now = this.clock.now();
    const refreshToken = newRefreshToken();
    await this.refreshTokens.insert({
      hash: hashRefreshToken(refreshToken),
      uid: who.uid,
      username: who.username,
      family,
      expiresAt: new Date(now + REFRESH_TTL_MS),
    });
    return {
      user: { uid: who.uid, username: who.username },
      accessToken: await this.accessTokens.sign(who, now),
      accessExpiresIn: this.accessTokens.ttlSec * 1000, // relative, so client clock skew doesn't matter
      refreshToken,
    };
  }
}
