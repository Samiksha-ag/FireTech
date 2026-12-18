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

// Everyone starts at level 0. Level L needs 100 * L^1.7 XP in total, so each
// level costs more than the one before: about one good match for level 1,
// ~10 for level 5 (ranked), ~35 for level 10, ~110 for level 20.
export const LEVEL_XP_SCALE = 100;
export const LEVEL_XP_EXPONENT = 1.7;

// Leaving a match while still alive: placed last among the players still in,
// no XP or coins for the match, and these are taken off. Rating loss applies
// only where rating moves at all (ranked, no bots), on top of the last place.
export const LEAVE_XP_PENALTY = 50;
export const LEAVE_RATING_PENALTY = 20;

export const COINS_PER_XP = 1 / 5;
export const COINS_WIN_BONUS = 50;
export const COINS_TOURNAMENT_WIN = 200;

export const SEASON_LENGTH_DAYS = 56;
export const SEASON_SOFT_RESET_FACTOR = 0.6;

// ---------------------------------------------------------------------------
// Display helpers shared by server and client, so a badge never disagrees
// with the server's maths.

/** { tier, division, label } — tiers are a display layer over rating. */
export function rankFor(rating) {
  let index = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) if (rating >= RANK_TIERS[i].min) index = i;
  const tier = RANK_TIERS[index];
  if (index === RANK_TIERS.length - 1) return { tier: tier.name, tierIndex: index, division: null, label: tier.name };
  const lower = Number.isFinite(tier.min) ? tier.min : RANK_TIERS[1].min - 3 * DIVISION_WIDTH;
  const step = Math.min(2, Math.max(0, Math.floor((rating - lower) / DIVISION_WIDTH)));
  const division = ['III', 'II', 'I'][step];
  return { tier: tier.name, tierIndex: index, division, label: `${tier.name} ${division}` };
}

/** Progress through the current division toward the next one. `to` is null at Legend. */
export function rankProgress(rating) {
  const rank = rankFor(rating);
  if (rank.division === null) return { ...rank, from: RANK_TIERS[rank.tierIndex].min, to: null, fraction: 1 };
  const tier = RANK_TIERS[rank.tierIndex];
  const lower = Number.isFinite(tier.min) ? tier.min : RANK_TIERS[1].min - 3 * DIVISION_WIDTH;
  const step = ['III', 'II', 'I'].indexOf(rank.division);
  const from = lower + step * DIVISION_WIDTH;
  const to = step < 2 ? from + DIVISION_WIDTH : RANK_TIERS[rank.tierIndex + 1].min;
  return { ...rank, from, to, fraction: Math.min(1, Math.max(0, (rating - from) / (to - from))) };
}

/** Cumulative XP needed to reach `level`. */
export function xpForLevel(level) {
  return Math.ceil(LEVEL_XP_SCALE * level ** LEVEL_XP_EXPONENT);
}

export function levelForXp(xp) {
  let level = Math.max(0, Math.floor((Math.max(0, xp) / LEVEL_XP_SCALE) ** (1 / LEVEL_XP_EXPONENT)));
  while (xpForLevel(level + 1) <= xp) level++;
  while (level > 0 && xpForLevel(level) > xp) level--;
  return level;
}

/** XP progress inside the current level. Level 0 starts at 0 XP. */
export function levelProgress(xp) {
  const level = levelForXp(xp);
  const from = xpForLevel(level);
  const to = xpForLevel(level + 1);
  return { level, from, to, into: xp - from, needed: to - from, fraction: Math.min(1, (xp - from) / (to - from)) };
}
