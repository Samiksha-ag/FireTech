// Friends: limits and presence states, shared so the client shows the same rules.

/** Accepted friends per player. Keeps every friends:update small. */
export const MAX_FRIENDS = 100;
/** Requests a player can have waiting, sent and received each. */
export const MAX_PENDING_REQUESTS = 50;

export const PRESENCE = Object.freeze({
  ONLINE: 'online', // connected, in the lobby
  IN_MATCH: 'in-match', // playing (or spectating) a match
  OFFLINE: 'offline',
});

/** UID search: a few lookups, then one every few seconds, so UIDs can't be scraped. */
export const FRIEND_SEARCH_LIMIT = Object.freeze({ capacity: 6, refillPerSec: 1 / 3 });

/** Leaderboards: how many rows, and how long one computed list is reused (Atlas has ~100 ops/s). */
export const LEADERBOARD_SIZE = 50;
export const LEADERBOARD_CACHE_MS = 30_000;
/** level: total XP. rank: rating, among players with at least one ranked match. */
export const LEADERBOARDS = Object.freeze(['level', 'rank']);

/** Friends who queue together and land in the same match (still every player for themselves). */
export const MAX_PARTY_SIZE = 4;
/** An unanswered party invite lapses after this long. */
export const PARTY_INVITE_TTL_MS = 60_000;
