// Leaderboards and public profiles. A computed board is reused for
// LEADERBOARD_CACHE_MS, so a crowd opening the screen costs one database query
// per board, not one each (Atlas Free allows ~100 ops/s). "Your" position is
// always fresh.
import { SERVER_EVENTS as S } from '@firetech/shared/events';
import { LEADERBOARD_SIZE, LEADERBOARD_CACHE_MS } from '@firetech/shared/constants';

export class LeaderboardService {
  /** board → { at, entries } */
  #cache = new Map();

  /** @param {{ profiles: import('./profileStore.js').ProfileStore, out: object, clock: { now(): number } }} a */
  constructor({ profiles, out, clock }) {
    Object.assign(this, { profiles, out, clock });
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
    this.out.toUser(uid, S.PROFILE_VIEW, { uid: target, player: await this.profiles.publicProfile(target) });
    return null;
  }
}
