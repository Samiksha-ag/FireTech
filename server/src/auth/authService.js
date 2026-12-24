// Sign-up, sign-in and sessions. Knows nothing about HTTP or sockets: routes
// call it and map AuthError codes to status codes.
//
// Sessions: a 15-minute access JWT (sent in the socket handshake) plus a
// 30-day refresh token in an httpOnly cookie. Every refresh rotates the token.
// Presenting an already-used token means it was copied, so the whole family
// (every token descended from that sign-in) is revoked — except within a short
// grace window, because two tabs reloading at once legitimately race.
import { randomInt } from 'node:crypto';
import { ERROR_CODES as ERR, ERROR_MESSAGES } from '@firetech/shared/events';
import { parseAuthBody } from '@firetech/shared/schemas';
import { usernameProblem } from '@firetech/shared/constants';
import { DUMMY_HASH, hashPassword, verifyPassword } from './passwords.js';
import { hashRefreshToken, newRefreshToken, newTokenFamily } from './tokens.js';
import { DuplicateKeyError } from '../repos/memory.js';
import { createTokenBucket } from '../lib/rateLimit.js';
import { NO_MAILER } from './mailer.js';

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
/** A reset link works once, for 30 minutes. */
export const RESET_TTL_MS = 30 * 60 * 1000;
/**
 * Reset emails per address: at most one every 2 minutes and 5 a day, so the
 * form can't be used to flood someone's inbox. Extra requests are dropped
 * quietly: the answer is the same, so it reveals nothing.
 */
export const RESET_MAIL_LIMIT = Object.freeze({ capacity: 5, refillPerSec: 5 / 86_400 });
export const RESET_MAIL_GAP_MS = 2 * 60 * 1000;

export class AuthError extends Error {
  constructor(code, status, fields, publicMessage) {
    super(code);
    this.code = code;
    this.status = status;
    this.fields = fields;
    this.publicMessage = publicMessage; // overrides the standard message for this code
  }
}

/** Shown at sign-in: when a suspension ends, or that it doesn't. */
export function suspendedMessage(until) {
  const end = new Date(until);
  return end.getUTCFullYear() >= 2100
    ? `${ERROR_MESSAGES.ACCOUNT_SUSPENDED} The suspension is permanent.`
    : `${ERROR_MESSAGES.ACCOUNT_SUSPENDED} It ends on ${end.toISOString().slice(0, 10)}.`;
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
  /** email → { bucket, lastAt } */
  #resetMails = new Map();

  constructor({ users, refreshTokens, accessTokens, clock, makeUid = newGamingUid, resetTokens = null, mailer = NO_MAILER, appUrl = 'http://localhost:5173', log = null }) {
    this.users = users;
    this.refreshTokens = refreshTokens;
    this.resetTokens = resetTokens;
    this.mailer = mailer;
    this.appUrl = appUrl;
    this.log = log;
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
    // Only after the right password, so a suspension isn't revealed to someone guessing.
    if (user.suspendedUntil && new Date(user.suspendedUntil).getTime() > now) {
      throw new AuthError(ERR.ACCOUNT_SUSPENDED, 403, undefined, suspendedMessage(user.suspendedUntil));
    }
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

  /**
   * "Forgot password": emails a one-time link if the address has an account.
   * Always resolves the same way, so it never tells whether an email is registered,
   * and the email is sent in the background so the timing doesn't tell either.
   */
  async requestPasswordReset(body) {
    if (!this.mailer.enabled || !this.resetTokens) throw new AuthError(ERR.MAIL_UNAVAILABLE, 503);
    const parsed = parseAuthBody('forgot', body);
    if (!parsed.ok) throw new AuthError(ERR.INVALID_INPUT, 400, parsed.fields);
    const { email } = parsed.data;
    const now = this.clock.now();

    if (this.#resetMails.size > MAX_TRACKED_EMAILS) this.#resetMails.clear();
    const sent = this.#resetMails.get(email) ?? { bucket: createTokenBucket(RESET_MAIL_LIMIT, now), lastAt: -Infinity };
    this.#resetMails.set(email, sent);
    // The reply never says why no email went out, so the server log does (without the address).
    if (now - sent.lastAt < RESET_MAIL_GAP_MS || !sent.bucket.take(now)) {
      this.log?.info('password reset email skipped: asked again too soon (2 minutes apart, 5 a day)');
      return;
    }
    sent.lastAt = now;

    const user = await this.users.findByEmail(email);
    if (!user) {
      this.log?.info('password reset email skipped: no account uses that email');
      return;
    }
    const token = newRefreshToken();
    await this.resetTokens.insert({ hash: hashRefreshToken(token), uid: user.uid, email, expiresAt: new Date(now + RESET_TTL_MS) });
    this.mailer.send(resetEmail({ to: email, username: user.username, link: `${this.appUrl}/reset?token=${token}` })).then(
      () => this.log?.info('password reset email sent'),
      (err) => this.log?.error('password reset email failed', { err }),
    );
  }

  /** Sets a new password from a reset link, then signs the account out everywhere. */
  async resetPassword(body) {
    if (!this.resetTokens) throw new AuthError(ERR.RESET_LINK_INVALID, 400);
    const parsed = parseAuthBody('reset', body);
    if (!parsed.ok) {
      if (parsed.fields.includes('token')) throw new AuthError(ERR.RESET_LINK_INVALID, 400);
      throw new AuthError(ERR.INVALID_INPUT, 400, parsed.fields);
    }
    const { token, password } = parsed.data;
    const passwordHash = await hashPassword(password); // before using up the link, so a slow hash can't strand it
    const owner = await this.resetTokens.consume(hashRefreshToken(token), new Date(this.clock.now()));
    if (!owner) throw new AuthError(ERR.RESET_LINK_INVALID, 400);
    await this.users.setPasswordHash(owner.uid, passwordHash);
    await this.resetTokens.removeUser(owner.uid); // any other link still in an inbox stops working
    await this.refreshTokens.revokeUser(owner.uid); // whoever knew the old password is signed out
    this.#loginFailures.delete(owner.email);
  }

  // ------------------------------------------------------ account settings
  // Both need a signed-in caller (the uid comes from the access token) and the
  // current password, checked with the same per-account throttle as sign-in.

  async #checkPassword(uid, password) {
    const now = this.clock.now();
    const user = await this.users.findAuth(uid);
    if (!user) throw new AuthError(ERR.SESSION_EXPIRED, 401);
    if (this.#loginFailures.size > MAX_TRACKED_EMAILS) this.#loginFailures.clear();
    const failures = this.#loginFailures.get(user.email);
    if (failures && !failures.peek(now)) throw new AuthError(ERR.LOGIN_THROTTLED, 429);
    if (!(await verifyPassword(password, user.passwordHash))) {
      if (!failures) this.#loginFailures.set(user.email, createTokenBucket(LOGIN_FAILURE_LIMIT, now));
      this.#loginFailures.get(user.email).take(now);
      throw new AuthError(ERR.WRONG_PASSWORD, 403, ['currentPassword']);
    }
    this.#loginFailures.delete(user.email);
    return user;
  }

  /** New password; every other sign-in ends, and this one gets a fresh session. */
  async changePassword(uid, body) {
    const parsed = parseAuthBody('changePassword', body);
    if (!parsed.ok) throw new AuthError(ERR.INVALID_INPUT, 400, parsed.fields);
    const { currentPassword, password } = parsed.data;
    if (currentPassword === password) throw new AuthError(ERR.SAME_PASSWORD, 400, ['password']);
    const user = await this.#checkPassword(uid, currentPassword);
    await this.users.setPasswordHash(uid, await hashPassword(password));
    await this.refreshTokens.revokeUser(uid);
    await this.resetTokens?.removeUser(uid);
    return this.#startSession(user);
  }

  /** Checks the password for "delete my account". The caller then removes the data (see removeAccount). */
  async confirmDelete(uid, body) {
    const parsed = parseAuthBody('deleteAccount', body);
    if (!parsed.ok) throw new AuthError(ERR.INVALID_INPUT, 400, parsed.fields);
    return this.#checkPassword(uid, parsed.data.password);
  }

  /** Last step of a deletion: sessions, reset links and the account itself. */
  async removeAccount(uid) {
    await this.refreshTokens.revokeUser(uid);
    await this.resetTokens?.removeUser(uid);
    await this.users.remove(uid);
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

/** The reset email. Usernames are letters, digits and _, so they need no escaping. */
export function resetEmail({ to, username, link }) {
  const minutes = RESET_TTL_MS / 60_000;
  return {
    to,
    subject: 'Reset your FireTech password',
    text: [
      `Hi ${username},`,
      '',
      `Someone (hopefully you) asked to reset your FireTech password. Open this link within ${minutes} minutes to choose a new one:`,
      '',
      link,
      '',
      "If you didn't ask, ignore this email. Your password stays the same.",
      '',
      '— FireTech',
    ].join('\n'),
    html: `<p>Hi ${username},</p>
<p>Someone (hopefully you) asked to reset your FireTech password. Open this link within ${minutes} minutes to choose a new one:</p>
<p><a href="${link}">Choose a new password</a></p>
<p>If you didn't ask, ignore this email. Your password stays the same.</p>
<p>— FireTech</p>`,
  };
}
