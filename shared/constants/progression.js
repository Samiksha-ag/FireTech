// Rating, rank tiers, XP, levels, coins, seasons.

export const START_RATING = 1200;
export const RANKED_MIN_LEVEL = 5;
export const PLACEMENT_MATCHES = 10;

export const K_FACTORS = Object.freeze({
  PLACEMENT: 60,
  BELOW_1400: 40,
  FROM_1400_TO_1800: 28,
  ABOVE_1800: 20,
});

/** Display layer over rating. Each tier except Legend has divisions III, II, I. */
export const RANK_TIERS = Object.freeze([
  { name: 'Bronze', min: -Infinity },
  { name: 'Silver', min: 1100 },
  { name: 'Gold', min: 1250 },
  { name: 'Platinum', min: 1400 },
  { name: 'Diamond', min: 1550 },
  { name: 'Master', min: 1700 },
  { name: 'Grandmaster', min: 1850 },
  { name: 'Legend', min: 2000 },
]);
export const DIVISION_WIDTH = 50;

// XP = 50 + 10*C + 25*max(0, 9 - p) + 100*[p = 1]
export const XP_BASE = 50;
export const XP_PER_CORRECT = 10;
export const XP_PER_PLACE = 25;
export const XP_PLACE_PIVOT = 9;
export const XP_WIN_BONUS = 100;
export const XP_BOT_MATCH_FACTOR = 0.4;
export const XP_MATCH_WINDOW_FACTOR = 1.5;

// Level L needs 250 * L^1.5 cumulative XP
export const LEVEL_XP_SCALE = 250;
export const LEVEL_XP_EXPONENT = 1.5;

export const COINS_PER_XP = 1 / 5;
export const COINS_WIN_BONUS = 50;
export const COINS_TOURNAMENT_WIN = 200;

export const SEASON_LENGTH_DAYS = 56;
export const SEASON_SOFT_RESET_FACTOR = 0.6;
