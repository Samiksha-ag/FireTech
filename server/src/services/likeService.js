// Likes and dislikes on profiles. One vote per player per profile: voting again
// changes it, 0 takes it back. Never on yourself, and not between players where
// either one blocked the other. The counts are public, who voted is not.
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { LIKE_LIMIT } from '@firetech/shared/constants';
import { createTokenBucket } from '../lib/rateLimit.js';

export class LikeService {
  /** uid → token bucket for the votes they cast */
  #buckets = new Map();

  /** @param {{ repo: import('../repos/memory.js').MemoryLikeRepo, profiles: import('./profileStore.js').ProfileStore, out: object, clock: { now(): number }, log?: object }} a */
  constructor({ repo, profiles, out, clock, log = null }) {
    Object.assign(this, { repo, profiles, out, clock, log });
  }

  /** What a profile shows: { likes, dislikes, mine } where mine is the viewer's own vote (1, -1 or 0). */
  async summary(viewer, target) {
    const [counts, mine] = await Promise.all([this.repo.counts(target), viewer === target ? 0 : this.repo.mine(viewer, target)]);
    return { likes: counts.likes, dislikes: counts.dislikes, mine };
  }

  async vote(uid, target, value) {
    if (uid === target) return ERR.LIKE_NOT_ALLOWED;
    const now = this.clock.now();
    if (!this.#buckets.has(uid)) this.#buckets.set(uid, createTokenBucket(LIKE_LIMIT, now));
    if (!this.#buckets.get(uid).take(now)) return ERR.RATE_LIMITED;
    if (!(await this.profiles.cards([target])).has(target)) return ERR.PLAYER_NOT_FOUND;
    if ((await this.profiles.hasBlocked(uid, target)) || (await this.profiles.hasBlocked(target, uid))) return ERR.LIKE_NOT_ALLOWED;
    await this.repo.set(uid, target, value, new Date(now));
    this.out.toUser(uid, S.PROFILE_LIKES, { uid: target, ...(await this.summary(uid, target)) });
    return null;
  }

  forget(uid) {
    this.#buckets.delete(uid);
  }
}
