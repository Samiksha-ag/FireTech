// In-memory repositories with the same interfaces as repos/mongo. Used for local
// development without a database and in tests. Data is lost on restart.
//
// interface UserRepo {
//   create({ uid, email, username, passwordHash }): Promise<User>   // throws DuplicateKeyError
//   findByEmail(email): Promise<User | null>
//   findProfile(uid): Promise<StoredProfile | null>
//   setCharacter(uid, characterId): Promise<void>
// }
// interface RefreshTokenRepo {
//   insert({ hash, uid, username, family, expiresAt }): Promise<void>
//   markUsed(hash, now): Promise<{ status: 'fresh' | 'reused' | 'missing', token? }>
//   revokeFamily(family): Promise<void>
// }
import { DEFAULT_CHARACTER_ID, START_RATING } from '@firetech/shared/constants';

export class DuplicateKeyError extends Error {
  constructor(field) {
    super(`duplicate ${field}`);
    this.field = field; // 'uid' | 'email' | 'username'
  }
}

/** Profile fields every account starts with. Level is derived from xp, never stored. */
export const NEW_PROFILE = Object.freeze({
  xp: 0,
  coins: 0,
  rating: START_RATING,
  rankedMatches: 0,
  matchesPlayed: 0,
  wins: 0,
  characterId: DEFAULT_CHARACTER_ID,
  blocked: Object.freeze([]),
});

export const PROFILE_FIELDS = Object.keys(NEW_PROFILE);
const pick = (doc) => Object.fromEntries(['uid', 'username', ...PROFILE_FIELDS].map((k) => [k, structuredClone(doc[k])]));

export class MemoryUserRepo {
  #byUid = new Map();

  async create({ uid, email, username, passwordHash }) {
    for (const u of this.#byUid.values()) {
      if (u.email === email) throw new DuplicateKeyError('email');
      if (u.usernameKey === username.toLowerCase()) throw new DuplicateKeyError('username');
    }
    if (this.#byUid.has(uid)) throw new DuplicateKeyError('uid');
    const user = { uid, email, username, usernameKey: username.toLowerCase(), passwordHash, createdAt: new Date(), ...structuredClone(NEW_PROFILE) };
    this.#byUid.set(uid, user);
    return { uid, email, username };
  }

  async findByEmail(email) {
    for (const u of this.#byUid.values()) if (u.email === email) return { uid: u.uid, username: u.username, passwordHash: u.passwordHash };
    return null;
  }

  async findProfile(uid) {
    const u = this.#byUid.get(uid);
    return u ? pick(u) : null;
  }

  async setCharacter(uid, characterId) {
    const u = this.#byUid.get(uid);
    if (u) u.characterId = characterId;
  }
}

export class MemoryRefreshTokenRepo {
  #tokens = new Map();

  async insert({ hash, uid, username, family, expiresAt }) {
    this.#tokens.set(hash, { hash, uid, username, family, expiresAt, usedAt: null });
  }

  async markUsed(hash, now) {
    const t = this.#tokens.get(hash);
    if (!t) return { status: 'missing' };
    if (t.usedAt === null) {
      t.usedAt = now;
      return { status: 'fresh', token: { ...t, usedAt: null } };
    }
    return { status: 'reused', token: { ...t } };
  }

  async revokeFamily(family) {
    for (const [hash, t] of this.#tokens) if (t.family === family) this.#tokens.delete(hash);
  }

  get size() {
    return this.#tokens.size;
  }
}
