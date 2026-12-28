// Likes: given only to the other players of your match, during it or for
// LIKE_WINDOW_MS after it ends; one per player you played with, per match.
// They add up on the profile. Not across a block, not in Custom Rooms (friends
// could farm them), never to yourself or a bot. The total is public, who liked is not.
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { LIKE_LIMIT, LIKE_WINDOW_MS } from '@firetech/shared/constants';
import { createTokenBucket } from '../lib/rateLimit.js';

export class LikeService {
  /** uid → token bucket for the likes they give */
  #buckets = new Map();
  /** matchId → { humans: Set<uid>, until }: finished matches whose players can still like each other */
  #finished = new Map();

  /**
   * @param {{ repo: import('../repos/memory.js').MemoryLikeRepo, profiles: import('./profileStore.js').ProfileStore, matches: { humansIn(matchId): { humans: string[], custom: boolean } | null }, out: object, clock: { now(): number }, log?: object }} a
   */
  constructor({ repo, profiles, matches, out, clock, log = null }) {
    Object.assign(this, { repo, profiles, matches, out, clock, log });
  }

  /** A profile's total likes. */
  count(uid) {
    return this.repo.count(uid);
  }

  /** A match ended: its players have LIKE_WINDOW_MS more to like each other. */
  matchFinished(summary) {
    const now = this.clock.now();
    for (const [id, m] of this.#finished) if (m.until <= now) this.#finished.delete(id);
    if (summary.void || summary.custom) return;
    const humans = summary.players.filter((p) => !p.isBot).map((p) => p.uid);
    if (humans.length > 1) this.#finished.set(summary.matchId, { humans: new Set(humans), until: now + LIKE_WINDOW_MS });
  }

  async like(uid, matchId, target) {
    if (uid === target) return ERR.LIKE_NOT_ALLOWED;
    const now = this.clock.now();
    if (!this.#buckets.has(uid)) this.#buckets.set(uid, createTokenBucket(LIKE_LIMIT, now));
    if (!this.#buckets.get(uid).take(now)) return ERR.RATE_LIMITED;
    const humans = this.#humansOf(matchId, now);
    if (!humans) return ERR.LIKE_TOO_LATE;
    if (!humans.has(uid) || !humans.has(target)) return ERR.LIKE_NOT_ALLOWED;
    if ((await this.profiles.hasBlocked(uid, target)) || (await this.profiles.hasBlocked(target, uid))) return ERR.LIKE_NOT_ALLOWED;
    const fresh = await this.repo.add(matchId, uid, target, new Date(now));
    this.out.toUser(uid, S.MATCH_LIKED, { matchId, uid: target, likes: await this.repo.count(target) });
    if (fresh) {
      const from = (await this.profiles.cards([uid])).get(uid);
      this.out.toUser(target, S.LIKE_RECEIVED, { matchId, from: { uid, username: from?.username ?? 'A player' } });
    }
    return null;
  }

  /** Who can like whom in a match: live (not a Custom Room) or finished a moment ago. Null when it's closed. */
  #humansOf(matchId, now) {
    const done = this.#finished.get(matchId);
    if (done) return done.until > now ? done.humans : null;
    const live = this.matches.humansIn(matchId);
    if (!live) return null;
    return live.custom ? new Set() : new Set(live.humans);
  }

  forget(uid) {
    this.#buckets.delete(uid);
  }
}
