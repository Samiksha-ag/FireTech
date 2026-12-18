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
