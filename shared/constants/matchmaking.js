export const MATCHMAKING = Object.freeze({
  TICK_MS: 2000,
  WINDOW_BASE: 100,
  WINDOW_GROWTH_PER_SEC: 25,
  WINDOW_MAX: 800,
  MIN_PLAYERS: 4,
  TARGET_PLAYERS: 8,
  BACKFILL_AFTER_MS: 20_000,
  HARD_START_MS: 45_000,
});

/** A party plays above its average: avg + 0.25 * (strongest - avg). */
export const PARTY_CARRY_FACTOR = 0.25;
