// Profiles of connected players, cached in memory so the match service can read
// them synchronously. load() fills the cache from the user repository at the
// socket handshake. Writes go two ways:
//   - character choice: written through to the repository right away;
//   - match results: applied here for the live view, and persisted by
//     MatchPersistence.saveMatchSummary in the same transaction as the match.
// One process owns all live state (PRD), so the cache can't go stale.
import { DEFAULT_CHARACTER_ID, rankProgress, levelProgress } from '@firetech/shared/constants';
import { levelForXp } from '../game/rating.js';
import { NEW_PROFILE } from '../repos/memory.js';

export class ProfileStore {
  #profiles = new Map();
  #repo;
  #log;

  /** @param {{ repo?: import('../repos/memory.js').MemoryUserRepo | null, log?: object }} a */
  constructor({ repo = null, log = null } = {}) {
    this.#repo = repo;
    this.#log = log;
  }

  /**
   * Loads a player's stored profile into the cache. Registered players come from
   * the repository; dev players (and anyone the repo doesn't know) start fresh.
   */
  async load(identity) {
    if (this.#profiles.has(identity.uid)) return;
    const stored = this.#repo && !identity.dev ? await this.#repo.findProfile(identity.uid) : null;
    if (this.#profiles.has(identity.uid)) return; // another tab loaded it meanwhile
    this.#profiles.set(identity.uid, fromStored(identity, stored));
  }

  ensure(identity) {
    if (!this.#profiles.has(identity.uid)) this.#profiles.set(identity.uid, fromStored(identity, null));
    return this.get(identity.uid);
  }

  get(uid) {
    const p = this.#profiles.get(uid);
    return p ? structuredClone(p) : null;
  }

  setCharacter(uid, characterId) {
    const p = this.#profiles.get(uid);
    if (!p || p.characterId === characterId) return;
    p.characterId = characterId;
    if (this.#repo && !p.dev) {
      this.#repo.setCharacter(uid, characterId).catch((err) => this.#log?.error('could not save character', { uid, err }));
    }
  }

  /**
   * Public cards for other players (friends lists, UID search): name, look, level
   * and rating only. Cached players answer from memory; the rest come from the
   * repository in one query. Unknown uids are left out.
   * @returns {Promise<Map<string, { uid, username, characterId, level, rating }>>}
   */
  async cards(uids) {
    const out = new Map();
    const missing = [];
    for (const uid of new Set(uids)) {
      const p = this.#profiles.get(uid);
      if (p) out.set(uid, publicCard(p));
      else missing.push(uid);
    }
    if (missing.length && this.#repo) {
      for (const stored of await this.#repo.findProfiles(missing)) out.set(stored.uid, publicCard(stored));
    }
    return out;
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
      p.xp = Math.max(0, p.xp + r.xp); // a leave penalty never takes XP below zero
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

function publicCard(p) {
  return {
    uid: p.uid,
    username: p.username,
    characterId: p.characterId ?? DEFAULT_CHARACTER_ID,
    level: levelForXp(p.xp ?? 0),
    rating: p.rating,
  };
}

function fromStored(identity, stored) {
  const base = { ...structuredClone(NEW_PROFILE), ...(stored ?? {}) };
  return {
    ...base,
    uid: identity.uid,
    username: stored?.username ?? identity.username,
    characterId: base.characterId ?? DEFAULT_CHARACTER_ID,
    level: levelForXp(base.xp),
    dev: Boolean(identity.dev),
  };
}
