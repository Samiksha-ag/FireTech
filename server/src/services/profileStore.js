// In-memory stand-in for the `profiles` collection, with the same shape the
// repository will have. Replaced by repos/profiles.js when Atlas is wired in.
import { START_RATING, DEFAULT_CHARACTER_ID, rankProgress, levelProgress } from '@firetech/shared/constants';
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
        characterId: DEFAULT_CHARACTER_ID,
        blocked: [],
      });
    }
    return this.get(uid);
  }

  get(uid) {
    const p = this.#profiles.get(uid);
    return p ? structuredClone(p) : null;
  }

  setCharacter(uid, characterId) {
    const p = this.#profiles.get(uid);
    if (p) p.characterId = characterId;
  }

  /** What the player sees about themselves. Never includes block lists or internal fields. */
  view(uid) {
    const p = this.#profiles.get(uid);
    if (!p) return null;
    return {
      uid: p.uid,
      username: p.username,
      characterId: p.characterId,
      level: levelProgress(p.xp),
      xp: p.xp,
      coins: p.coins,
      rating: p.rating,
      rank: rankProgress(p.rating),
      matchesPlayed: p.matchesPlayed,
      wins: p.wins,
    };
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
