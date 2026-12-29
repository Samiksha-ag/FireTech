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
   * friendsOf: an online player's friends' uids, for the friends board
   * likes: the LikeService, for the likes on a profile
   */
  constructor({ profiles, out, clock, authoredCount = async () => 0, likes = null, friendsOf = () => [] }) {
    Object.assign(this, { profiles, out, clock, authoredCount, likes, friendsOf });
  }

  /** region: everyone (top LEADERBOARD_SIZE, cached) and where you stand. friends: you and your friends, ranked among yourselves. */
  async send(uid, board, scope = 'region') {
    if (scope === 'friends') {
      const entries = await this.profiles.boardAmong(board, [uid, ...this.friendsOf(uid)]);
      this.out.toUser(uid, S.LEADERBOARD, { board, scope, entries, you: entries.find((e) => e.uid === uid) ?? null });
      return null;
    }
    const now = this.clock.now();
    let cached = this.#cache.get(board);
    if (!cached || now - cached.at >= LEADERBOARD_CACHE_MS) {
      cached = { at: now, entries: await this.profiles.leaderboard(board, LEADERBOARD_SIZE) };
      this.#cache.set(board, cached);
    }
    const you = await this.profiles.standing(board, uid, cached.entries);
    this.out.toUser(uid, S.LEADERBOARD, { board, scope, entries: cached.entries, you });
    return null;
  }

  async profile(uid, target) {
    const player = await this.profiles.publicProfile(target, this.clock.now());
    const extra = player && (await Promise.all([this.authoredCount(target), this.likes ? this.likes.count(target) : 0]));
    this.out.toUser(uid, S.PROFILE_VIEW, { uid: target, player: player && { ...player, authored: extra[0], likes: extra[1] } });
    return null;
  }

}
