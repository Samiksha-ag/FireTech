export const MATCHMAKING = Object.freeze({
  TICK_MS: 2000,
  WINDOW_BASE: 100,
  WINDOW_GROWTH_PER_SEC: 25,
  WINDOW_MAX: 800,
  MIN_PLAYERS: 4,
  TARGET_PLAYERS: 8, // a lobby, unless LOBBY_SIZES says otherwise for its mode
  BACKFILL_AFTER_MS: 20_000,
  // Bots fill a Solo lobby up to TARGET_PLAYERS (not just MIN_PLAYERS), so a match always feels full.
  FILL_LOBBY: true,
  HARD_START_MS: 45_000,
  // Few players online worldwide: rather than wait for a perfect match, a
  // ticket widens step by step before bots are used. One learning tier more
  // either side every TIER_REACH_STEP_MS, up to TIER_REACH_MAX (ranked: 1).
  // The match then uses the lowest tier present and only questions open at
  // every player's level, so nobody meets topics beyond their path.
  TIER_REACH_STEP_MS: 8_000,
  TIER_REACH_MAX: 2,
  RANKED_TIER_REACH_MAX: 1,
  // After this long, players who chose different DSA languages may meet. Their
  // match uses language-free questions only, so nobody gets code they didn't pick.
  LANGUAGE_MIX_AFTER_MS: 10_000,
});

/** Players in one lobby: Solo is ten rivals; Duo is four teams of two; Squad is 4v4. */
export const LOBBY_SIZES = Object.freeze({ solo: 10, duo: 8, squad: 8 });
export const lobbySizeFor = (mode) => LOBBY_SIZES[mode] ?? MATCHMAKING.TARGET_PLAYERS;

/** A party plays above its average: avg + 0.25 * (strongest - avg). */
export const PARTY_CARRY_FACTOR = 0.25;
