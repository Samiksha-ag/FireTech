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
export const LEADERBOARD_SIZE = 100;
export const LEADERBOARD_CACHE_MS = 30_000;
/** level: total XP. rank: rating, among players with at least one ranked match. */
export const LEADERBOARDS = Object.freeze(['level', 'rank']);
/** region: every registered player (top LEADERBOARD_SIZE, plus your own position). friends: you and your friends only. */
export const LEADERBOARD_SCOPES = Object.freeze(['region', 'friends']);

/** Friends who queue together and land in the same match (still every player for themselves). */
export const MAX_PARTY_SIZE = 4;
/** An unanswered party invite lapses after this long. */
export const PARTY_INVITE_TTL_MS = 60_000;
/** A party invite link works this long after the leader last shared it. */
export const PARTY_LINK_TTL_MS = 30 * 60_000;
/** Invite link codes: 8 URL-safe characters (48 random bits). */
export const PARTY_CODE_RULE = /^[A-Za-z0-9_-]{8}$/;

/** Why a player can be reported. A chat report carries their last few lines (see shared/constants/chat.js). */
export const REPORT_REASONS = Object.freeze(['offensive-name', 'chat', 'cheating', 'other']);
export const REPORT_REASON_LABELS = Object.freeze({ 'offensive-name': 'Offensive name', chat: 'Bad chat or voice', cheating: 'Cheating', other: 'Something else' });
/** Reports a player can file: 10 at once, then 10 a day, so the queue stays readable. */
export const REPORT_LIMIT = Object.freeze({ capacity: 10, refillPerSec: 10 / 86_400 });

/** Players one account can block. Blocked players can't add each other and never share a match. */
export const MAX_BLOCKED = 200;

/** Recent players: humans from your last RECENT_MATCHES finished matches, at most RECENT_PLAYERS of them. */
export const RECENT_MATCHES = 10;
export const RECENT_PLAYERS = 20;
/** Asking for the list: a few times, then once every few seconds (each ask reads match history). */
export const RECENT_LIMIT = Object.freeze({ capacity: 4, refillPerSec: 1 / 5 });

/**
 * Friends Cup: a 1v1 knockout the host starts among friends (2 to 8 players,
 * byes for the top seeds). Duels are casual, with normal XP and coins and no
 * extra prize, so a cup can't be used to farm. Cups live in memory, like parties.
 */
export const CUP_MAX_PLAYERS = 8;
export const CUP_INVITE_TTL_MS = 60_000;
/** Between rounds, so everyone sees the bracket before the next duel. */
export const CUP_ROUND_GAP_MS = 20_000;
/** A finished cup stays up this long for the bracket, then closes. */
export const CUP_KEEP_MS = 10 * 60_000;
/** A cup nobody started is closed after this long. */
export const CUP_OPEN_MAX_MS = 60 * 60_000;

/** Saved Battle Notes: matches per page, and how often a page can be asked for. */
export const NOTES_PAGE_MATCHES = 5;
export const NOTES_LIMIT = Object.freeze({ capacity: 6, refillPerSec: 1 / 3 });

/** Skill map: accuracy per topic over this many recent matches. */
export const SKILLS_MATCHES = 40;
/** A topic needs this many answers before it is called weak or strong. */
export const SKILLS_MIN_ANSWERS = 3;

/**
 * Practice: a chapter's questions, or your own past mistakes, with no timer,
 * no XP and no rank. A question you get right in practice leaves your mistakes
 * list; the last FIXED_KEEP of those are remembered. Finishing a chapter
 * session with at least PASS_RATIO right passes the chapter (learning tracks).
 */
export const PRACTICE = Object.freeze({ SIZE: 10, FIXED_KEEP: 300, IDLE_MS: 30 * 60_000, PASS_RATIO: 0.7 });
/** How often everyone is told how many players are online (only when it changed). */
export const ONLINE_BROADCAST_MS = 15_000;

/** Starting a session reads match history: a few, then one every few seconds. */
export const PRACTICE_LIMIT = Object.freeze({ capacity: 4, refillPerSec: 1 / 5 });
