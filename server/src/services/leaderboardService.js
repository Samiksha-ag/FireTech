// Leaderboards and public profiles. A computed board is reused for
// LEADERBOARD_CACHE_MS, so a crowd opening the screen costs one database query
// per board, not one each (Atlas Free allows ~100 ops/s). "Your" position is
// always fresh.
import { SERVER_EVENTS as S } from '@firetech/shared/events';
import { LEADERBOARD_SIZE, LEADERBOARD_CACHE_MS } from '@firetech/shared/constants';

export class LeaderboardService {
  /** board → { at, entries } */
  #cache = new Map();

  /**
   * @param {{ profiles: import('./profileStore.js').ProfileStore, out: object, clock: { now(): number }, authoredCount?: (uid: string) => Promise<number> }} a
   * authoredCount: accepted community questions, for the Author badge
   * likes: the LikeService, for the like and dislike counts on a profile
   */
  constructor({ profiles, out, clock, authoredCount = async () => 0, likes = null }) {
    Object.assign(this, { profiles, out, clock, authoredCount, likes });
  }

  async send(uid, board) {
    const now = this.clock.now();
    let cached = this.#cache.get(board);
    if (!cached || now - cached.at >= LEADERBOARD_CACHE_MS) {
      cached = { at: now, entries: await this.profiles.leaderboard(board, LEADERBOARD_SIZE) };
      this.#cache.set(board, cached);
    }
    const you = await this.profiles.standing(board, uid, cached.entries);
    this.out.toUser(uid, S.LEADERBOARD, { board, entries: cached.entries, you });
    return null;
  }

  async profile(uid, target) {
    const player = await this.profiles.publicProfile(target, this.clock.now());
    const extra = player && (await Promise.all([this.authoredCount(target), this.likes ? this.likes.summary(uid, target) : { likes: 0, dislikes: 0, mine: 0 }]));
    this.out.toUser(uid, S.PROFILE_VIEW, { uid: target, player: player && { ...player, authored: extra[0], likes: extra[1] } });
    return null;
  }

  /** A like (1), dislike (-1) or neither (0) on someone's profile. */
  like(uid, target, value) {
    return this.likes.vote(uid, target, value);
  }
}
