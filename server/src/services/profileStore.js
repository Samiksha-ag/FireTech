// In-memory stand-in for the `profiles` collection, with the same shape the
// repository will have. Replaced by repos/profiles.js when Atlas is wired in.
import { START_RATING } from '@firetech/shared/constants';
import { levelForXp } from '../game/rating.js';

export class MemoryProfileStore {
  #profiles = new Map();

  ensure({ uid, username }) {
    if (!this.#profiles.has(uid)) {
      this.#profiles.set(uid, {
        uid,
        username,
        level: 1,
        xp: 0,
        coins: 0,
        rating: START_RATING,
        rankedMatches: 0,
        matchesPlayed: 0,
        wins: 0,
        blocked: [],
      });
    }
    return this.get(uid);
  }

  get(uid) {
    const p = this.#profiles.get(uid);
    return p ? structuredClone(p) : null;
  }

  /** One aggregated update per player per match — never per answer. */
  applyMatchSummary(summary) {
    if (summary.void) return;
    for (const r of summary.players) {
      if (r.isBot) continue;
      const p = this.#profiles.get(r.uid);
      if (!p) continue;
      p.xp += r.xp;
      p.level = levelForXp(p.xp);
      p.coins += r.coins;
      p.matchesPlayed += 1;
      if (r.placement === 1) p.wins += 1;
      if (summary.rated) {
        p.rating = r.ratingAfter;
        p.rankedMatches += 1;
      }
    }
  }
}
