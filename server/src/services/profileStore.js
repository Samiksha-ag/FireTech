// Profiles of connected players, cached in memory so the match service can read
// them synchronously. load() fills the cache from the user repository at the
// socket handshake. Writes go two ways:
//   - character choice: written through to the repository right away;
//   - match results: applied here for the live view, and persisted by
//     MatchPersistence.saveMatchSummary in the same transaction as the match.
// One process owns all live state (PRD), so the cache can't go stale.
import { DEFAULT_CHARACTER_ID, START_RATING, rankProgress, levelProgress, seasonOf, nextSeason, cleanOutfit, passSeasonAt, passTierOf, showcaseOf, winMonthOf, victoryBadges } from '@firetech/shared/constants';
import { levelForXp } from '../game/rating.js';
import { NEW_PROFILE, BOARD_FIELD, onBoard, byBoard, DuplicateKeyError } from '../repos/memory.js';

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
  /** Resolves to false for an account that no longer exists (deleted while a token was still valid). */
  async load(identity) {
    if (this.#profiles.has(identity.uid)) return true;
    const stored = this.#repo && !identity.dev ? await this.#repo.findProfile(identity.uid) : null;
    if (this.#repo && !identity.dev && !stored) return false;
    if (!this.#profiles.has(identity.uid)) this.#profiles.set(identity.uid, fromStored(identity, stored)); // another tab may have loaded it meanwhile
    return true;
  }

  /** Drops a deleted account from the cache, so the next handshake asks the repository. */
  forget(uid) {
    this.#profiles.delete(uid);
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

  /** Questions got right in practice join the fixed list (newest last, capped), written through. */
  addFixed(uid, ids, keep) {
    const p = this.#profiles.get(uid);
    if (!p || !ids.length) return;
    const fresh = new Set(ids);
    p.fixed = [...(p.fixed ?? []).filter((id) => !fresh.has(id)), ...fresh].slice(-keep);
    if (this.#repo && !p.dev) this.#repo.setFixed(uid, p.fixed).catch((err) => this.#log?.error('could not save practice progress', { uid, err }));
  }

  /** A chapter passed in practice (learning tracks). Written through. @returns {boolean} true when it is new */
  addChapter(uid, key) {
    const p = this.#profiles.get(uid);
    if (!p || p.chapters?.includes(key)) return false;
    p.chapters = [...(p.chapters ?? []), key];
    if (this.#repo && !p.dev) this.#repo.addChapter(uid, key).catch((err) => this.#log?.error('could not save chapter', { uid, key, err }));
    return true;
  }

  /** The learning track the player follows, or null. Written through. */
  setTrack(uid, track) {
    const p = this.#profiles.get(uid);
    if (!p || p.track === track) return;
    p.track = track;
    if (this.#repo && !p.dev) this.#repo.setTrack(uid, track).catch((err) => this.#log?.error('could not save track', { uid, err }));
  }

  /** The abilities brought to casual matches. Written through. */
  setLoadout(uid, abilities) {
    const p = this.#profiles.get(uid);
    if (!p) return;
    p.loadout = [...abilities];
    if (this.#repo && !p.dev) this.#repo.setLoadout(uid, p.loadout).catch((err) => this.#log?.error('could not save loadout', { uid, err }));
  }

  /**
   * Spends coins on a Wardrobe item. The cache changes first, so a second tap
   * can't spend the same coins; the repository repeats the check atomically and,
   * if it refuses, the cache is put back. @returns {Promise<boolean>}
   */
  async buyItem(uid, it) {
    const p = this.#profiles.get(uid);
    if (!p || typeof it.price !== 'number' || it.pass || p.coins < it.price || p.owned?.includes(it.id)) return false;
    p.coins -= it.price;
    p.owned = [...(p.owned ?? []), it.id];
    if (!this.#repo || p.dev) return true;
    let ok = false;
    try {
      ok = await this.#repo.buyItem(uid, it.id, it.price);
    } catch (err) {
      this.#log?.error('could not save a purchase', { uid, item: it.id, err });
    }
    if (!ok) {
      p.coins += it.price;
      p.owned = p.owned.filter((id) => id !== it.id);
    }
    return ok;
  }

  /** Room Cards: bought with coins like an item (the same atomic check), as many as `count`. @returns {Promise<boolean>} */
  async buyRoomCards(uid, count, cost) {
    const p = this.#profiles.get(uid);
    if (!p || p.coins < cost) return false;
    p.coins -= cost;
    p.roomCards = (p.roomCards ?? 0) + count;
    if (!this.#repo || p.dev) return true;
    let ok = false;
    try {
      ok = await this.#repo.buyRoomCards(uid, count, cost);
    } catch (err) {
      this.#log?.error('could not save a Room Card purchase', { uid, err });
    }
    if (!ok) {
      p.coins += cost;
      p.roomCards -= count;
    }
    return ok;
  }

  roomCardsOf(uid) {
    return this.#profiles.get(uid)?.roomCards ?? 0;
  }

  /** A custom match started: one Room Card used. The cache first (so it can't start two on one card), then the repository. */
  useRoomCard(uid) {
    const p = this.#profiles.get(uid);
    if (!p || !(p.roomCards > 0)) return false;
    p.roomCards -= 1;
    if (this.#repo && !p.dev) this.#repo.useRoomCard(uid).catch((err) => this.#log?.error('could not save a used Room Card', { uid, err }));
    return true;
  }

  /** What the character wears (already checked by the Wardrobe). Written through. */
  setOutfit(uid, outfit) {
    const p = this.#profiles.get(uid);
    if (!p) return;
    p.outfit = { ...outfit };
    if (this.#repo && !p.dev) this.#repo.setOutfit(uid, p.outfit).catch((err) => this.#log?.error('could not save outfit', { uid, err }));
  }

  /** Today's missions and their progress. Written through. */
  setDaily(uid, daily) {
    const p = this.#profiles.get(uid);
    if (!p) return;
    p.daily = structuredClone(daily);
    if (this.#repo && !p.dev) this.#repo.setDaily(uid, p.daily).catch((err) => this.#log?.error('could not save missions', { uid, err }));
  }

  /** The Mail inbox and the keys already delivered, written through. */
  setMail(uid, mail, mailGot) {
    const p = this.#profiles.get(uid);
    if (!p) return;
    p.mail = structuredClone(mail);
    p.mailGot = [...mailGot];
    if (this.#repo && !p.dev) this.#repo.setMail(uid, p.mail, p.mailGot).catch((err) => this.#log?.error('could not save mail', { uid, err }));
  }

  /**
   * A reward: coins (and Wardrobe items) in and the claim mark set ({ daily },
   * { login }, { passClaimed }...). The cache changes first, so the same reward can't be claimed twice; if the repository
   * fails, the cache is put back. @returns {Promise<boolean>}
   */
  async grant(uid, coins, set, items = [], roomCards = 0) {
    const p = this.#profiles.get(uid);
    if (!p) return false;
    const before = Object.fromEntries(Object.keys(set).map((k) => [k, p[k]]));
    const added = items.filter((id) => !(p.owned ?? []).includes(id));
    p.coins += coins;
    p.roomCards = (p.roomCards ?? 0) + roomCards;
    Object.assign(p, structuredClone(set));
    if (added.length) p.owned = [...(p.owned ?? []), ...added];
    if (!this.#repo || p.dev) return true;
    let ok = false;
    try {
      ok = await this.#repo.grant(uid, coins, set, added, roomCards);
    } catch (err) {
      this.#log?.error('could not save a reward', { uid, err });
    }
    if (!ok) {
      p.coins -= coins; // not a restore: a match may have paid coins meanwhile
      p.roomCards -= roomCards;
      Object.assign(p, before);
      if (added.length) p.owned = p.owned.filter((id) => !added.includes(id));
    }
    return ok;
  }

  /** Tech Pass progress ({ season, xp }), written through. */
  setPass(uid, pass) {
    const p = this.#profiles.get(uid);
    if (!p) return;
    p.pass = { ...pass };
    if (this.#repo && !p.dev) this.#repo.setPass(uid, p.pass).catch((err) => this.#log?.error('could not save the Tech Pass', { uid, err }));
  }

  /** A placement test result, written through like the character. Placements only ever rise. */
  setPlacement(uid, arena, placement) {
    const p = this.#profiles.get(uid);
    if (!p) return;
    p.placements = { ...p.placements, [arena]: { ...placement } };
    if (this.#repo && !p.dev) {
      this.#repo.setPlacement(uid, arena, placement).catch((err) => this.#log?.error('could not save placement', { uid, arena, err }));
    }
  }

  /**
   * A verified college, written through. One college email verifies one
   * account: DuplicateKeyError('campusEmail') when another account has it.
   */
  async setCampus(uid, campus) {
    const p = this.#profiles.get(uid);
    if (!p) return;
    for (const q of this.#profiles.values()) if (q.uid !== uid && q.campus?.emailHash === campus.emailHash) throw new DuplicateKeyError('campusEmail');
    if (this.#repo && !p.dev) await this.#repo.setCampus(uid, campus);
    p.campus = { ...campus };
  }

  /** Makes the Proof-of-Skill card public ({ id, since }) or private (null), written through. */
  async setCard(uid, card) {
    const p = this.#profiles.get(uid);
    if (!p) return;
    if (this.#repo && !p.dev) await this.#repo.setCard(uid, card);
    p.card = card ? { ...card } : null;
  }

  /** Whose public card `id` is: players loaded now first, then the repository. */
  async uidForCard(id) {
    for (const p of this.#profiles.values()) if (p.card?.id === id) return p.uid;
    return (await this.#repo?.uidForCard?.(id)) ?? null;
  }

  /** Every verified player for the campus boards: the repository, with fresher numbers for players online now. */
  async campusPlayers() {
    const byUid = new Map();
    if (this.#repo?.campusPlayers) for (const p of await this.#repo.campusPlayers()) byUid.set(p.uid, p);
    for (const p of this.#profiles.values()) if (p.campus?.college) byUid.set(p.uid, p);
    return [...byUid.values()];
  }

  /** College display names (domain → name); a college without one shows its domain. */
  async collegeNames() {
    return (await this.#repo?.collegeNames?.()) ?? new Map();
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

  /**
   * Top players on a board. The repository has everyone with an account; the
   * cache has fresher numbers for players online now, and dev players who exist
   * only here. Both are merged, cache winning.
   */
  async leaderboard(board, limit) {
    const byUid = new Map();
    if (this.#repo?.top) for (const p of await this.#repo.top(board, limit)) byUid.set(p.uid, p);
    for (const p of this.#profiles.values()) byUid.set(p.uid, p);
    return [...byUid.values()]
      .filter(onBoard(board))
      .sort(byBoard(board))
      .slice(0, limit)
      .map((p, i) => ({ position: i + 1, ...publicCard(p), xp: p.xp }));
  }

  /**
   * A board among a few players only (you and your friends): fresh numbers from
   * the cache for those online, the repository for the rest.
   */
  async boardAmong(board, uids) {
    const found = new Map();
    const missing = [];
    for (const uid of new Set(uids)) {
      const p = this.#profiles.get(uid);
      if (p) found.set(uid, p);
      else missing.push(uid);
    }
    if (missing.length && this.#repo) for (const p of await this.#repo.findProfiles(missing)) found.set(p.uid, p);
    return [...found.values()]
      .filter(onBoard(board))
      .sort(byBoard(board))
      .map((p, i) => ({ position: i + 1, ...publicCard(p), xp: p.xp }));
  }

  /** Where an online player stands on a board: their row if listed, else a count. Null if not on that board. */
  async standing(board, uid, listed) {
    const row = listed.find((e) => e.uid === uid);
    if (row) return row;
    const p = this.#profiles.get(uid);
    if (!p || !onBoard(board)(p)) return null;
    const value = p[BOARD_FIELD[board]];
    const ahead = this.#repo?.countAbove
      ? await this.#repo.countAbove(board, value)
      : [...this.#profiles.values()].filter((q) => onBoard(board)(q) && q[BOARD_FIELD[board]] > value).length;
    return { position: ahead + 1, ...publicCard(p), xp: p.xp };
  }

  /**
   * Another player's public profile: their card, match stats, badges and the
   * rarest pieces they own. Null if there is no such player.
   */
  async publicProfile(uid, now = Date.now()) {
    const p = this.#profiles.get(uid) ?? (this.#repo ? await this.#repo.findProfile(uid) : null);
    if (!p) return null;
    const season = passSeasonAt(now);
    const owned = p.owned ?? [];
    return {
      ...publicCard(p),
      xp: p.xp,
      matchesPlayed: p.matchesPlayed ?? 0,
      wins: p.wins ?? 0,
      mvps: p.mvps ?? 0,
      rankedMatches: p.rankedMatches ?? 0,
      college: p.campus?.college ?? null,
      showdownBest: p.showdown?.best ?? 0,
      pass: season && p.pass?.season === season.id ? { season: season.number, tier: passTierOf(p.pass.xp) } : null,
      collection: owned.length,
      showcase: showcaseOf(owned),
      victories: victoryBadges(p.winMonths),
    };
  }

  /** What a Proof-of-Skill card shows about its owner, online or not. Null if there is no such player. */
  async cardOwner(uid) {
    const p = this.#profiles.get(uid) ?? (this.#repo ? await this.#repo.findProfile(uid) : null);
    if (!p) return null;
    return { ...publicCard(p), college: p.campus?.college ?? null, card: p.card ?? null };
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
      placements: structuredClone(p.placements ?? {}),
      chapters: [...(p.chapters ?? [])],
      track: p.track ?? null,
      loadout: [...(p.loadout ?? [])],
      owned: [...(p.owned ?? [])],
      outfit: cleanOutfit(p.outfit, p.owned ?? []),
      roomCards: p.roomCards ?? 0,
      showdown: p.showdown ? { ...p.showdown } : null,
      // Never the email hash: only what the player chose to show.
      campus: p.campus ? { college: p.campus.college, graduationYear: p.campus.graduationYear, verifiedAt: p.campus.verifiedAt } : null,
      rankedMatches: p.rankedMatches ?? 0,
      card: p.card ? { id: p.card.id, since: p.card.since } : null,
    };
  }

  // ------------------------------------------------------------ blocking

  /** Who `uid` has blocked: from the cache when online, else from the repository. */
  async blockedBy(uid) {
    const p = this.#profiles.get(uid);
    if (p) return [...(p.blocked ?? [])];
    const stored = this.#repo ? await this.#repo.findProfile(uid) : null;
    return [...(stored?.blocked ?? [])];
  }

  async hasBlocked(uid, target) {
    return (await this.blockedBy(uid)).includes(target);
  }

  /** Online players only (the one doing it is). Written through to the repository. */
  async block(uid, target) {
    const p = this.#profiles.get(uid);
    if (!p || p.blocked.includes(target)) return;
    p.blocked = [...p.blocked, target];
    if (this.#repo && !p.dev) await this.#repo.addBlocked(uid, target);
  }

  async unblock(uid, target) {
    const p = this.#profiles.get(uid);
    if (!p || !p.blocked.includes(target)) return;
    p.blocked = p.blocked.filter((b) => b !== target);
    if (this.#repo && !p.dev) await this.#repo.removeBlocked(uid, target);
  }

  // ---------------------------------------------------------- moderation

  isSuspended(uid, now) {
    const until = this.#profiles.get(uid)?.suspendedUntil;
    return Boolean(until && new Date(until).getTime() > now);
  }

  /**
   * A moderator's change, already in the database (scripts/moderate.js), applied
   * to the cached profile of a player who is online. Returns whether they were.
   */
  applyModeration({ uid, action, detail }) {
    const p = this.#profiles.get(uid);
    if (!p) return false;
    if (action === 'rename') p.username = detail.username;
    else if (action === 'suspend') p.suspendedUntil = new Date(detail.until);
    else if (action === 'unsuspend') p.suspendedUntil = null;
    else if (action === 'reset-rank') Object.assign(p, { rating: START_RATING, rankedMatches: 0 });
    return true;
  }

  /** One aggregated update per player per match — never per answer. */
  applyMatchSummary(summary) {
    if (summary.void || summary.custom) return; // a Custom Room match changes nobody's profile
    for (const r of summary.players) {
      if (r.isBot) continue;
      const p = this.#profiles.get(r.uid);
      if (!p) continue;
      p.xp = Math.max(0, p.xp + r.xp); // a leave penalty never takes XP below zero
      p.level = levelForXp(p.xp);
      p.coins += r.coins;
      p.matchesPlayed += 1;
      if (r.placement === 1) {
        p.wins += 1;
        const month = winMonthOf(summary.endedAt ?? Date.now());
        p.winMonths = { ...p.winMonths, [month]: (p.winMonths?.[month] ?? 0) + 1 };
      }
      if (summary.mvp === r.uid) p.mvps = (p.mvps ?? 0) + 1;
      if (r.showdownStreak) p.showdown = { ...r.showdownStreak };
      p.season = nextSeason(p.season, { season: seasonOf(summary.endedAt), ratingBefore: r.ratingBefore ?? p.rating });
      if (summary.rated) p.lastRankedAt = summary.endedAt;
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
    outfit: cleanOutfit(p.outfit, p.owned ?? []),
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
