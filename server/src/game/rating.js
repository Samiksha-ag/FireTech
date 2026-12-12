// Pure functions: pairwise Elo, rank tiers, XP, levels, coins, season reset.
import {
  K_FACTORS,
  PLACEMENT_MATCHES,
  RANK_TIERS,
  DIVISION_WIDTH,
  XP_BASE,
  XP_PER_CORRECT,
  XP_PER_PLACE,
  XP_PLACE_PIVOT,
  XP_WIN_BONUS,
  XP_BOT_MATCH_FACTOR,
  XP_MATCH_WINDOW_FACTOR,
  LEVEL_XP_SCALE,
  LEVEL_XP_EXPONENT,
  COINS_PER_XP,
  COINS_WIN_BONUS,
  START_RATING,
  SEASON_SOFT_RESET_FACTOR,
} from '@firetech/shared/constants';

export function kFactor({ rating, rankedMatches }) {
  if (rankedMatches < PLACEMENT_MATCHES) return K_FACTORS.PLACEMENT;
  if (rating < 1400) return K_FACTORS.BELOW_1400;
  if (rating <= 1800) return K_FACTORS.FROM_1400_TO_1800;
  return K_FACTORS.ABOVE_1800;
}

export function expectedScore(rating, opponentRating) {
  return 1 / (1 + 10 ** ((opponentRating - rating) / 400));
}

/**
 * A match of n players is n-1 simultaneous duels; placing above someone wins that duel.
 * @param {{uid: string, rating: number, placement: number, rankedMatches: number}[]} players
 * @returns {Map<string, number>} rounded rating change per uid
 */
export function ratingDeltas(players) {
  const deltas = new Map();
  const n = players.length;
  for (const me of players) {
    if (n < 2) {
      deltas.set(me.uid, 0);
      continue;
    }
    let sum = 0;
    for (const other of players) {
      if (other === me) continue;
      const actual = me.placement < other.placement ? 1 : me.placement > other.placement ? 0 : 0.5;
      sum += actual - expectedScore(me.rating, other.rating);
    }
    deltas.set(me.uid, Math.round((kFactor(me) / (n - 1)) * sum));
  }
  return deltas;
}

export function rankFor(rating) {
  let index = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) if (rating >= RANK_TIERS[i].min) index = i;
  const tier = RANK_TIERS[index];
  if (index === RANK_TIERS.length - 1) return { tier: tier.name, division: null, label: tier.name };
  const lower = Number.isFinite(tier.min) ? tier.min : RANK_TIERS[1].min - 3 * DIVISION_WIDTH;
  const step = Math.min(2, Math.max(0, Math.floor((rating - lower) / DIVISION_WIDTH)));
  const division = ['III', 'II', 'I'][step];
  return { tier: tier.name, division, label: `${tier.name} ${division}` };
}

/** Lowest rating of the tier that `rating` sits in. Bronze has no floor. */
export function tierFloor(rating) {
  let floor = -Infinity;
  for (const tier of RANK_TIERS) if (rating >= tier.min) floor = tier.min;
  return floor;
}

/** A player never drops below the floor of the highest tier reached this season. */
export function applyTierFloor(newRating, seasonPeakRating) {
  return Math.max(newRating, tierFloor(seasonPeakRating));
}

export function seasonReset(rating) {
  return Math.round(START_RATING + SEASON_SOFT_RESET_FACTOR * (rating - START_RATING));
}

export function xpForMatch({ correct, placement, vsBots = false, inMatchWindow = false }) {
  let xp =
    XP_BASE +
    XP_PER_CORRECT * correct +
    XP_PER_PLACE * Math.max(0, XP_PLACE_PIVOT - placement) +
    (placement === 1 ? XP_WIN_BONUS : 0);
  if (vsBots) xp *= XP_BOT_MATCH_FACTOR;
  if (inMatchWindow) xp *= XP_MATCH_WINDOW_FACTOR;
  return Math.round(xp);
}

export function coinsForMatch({ xp, placement }) {
  return Math.floor(xp * COINS_PER_XP) + (placement === 1 ? COINS_WIN_BONUS : 0);
}

/** Cumulative XP needed to reach `level`. */
export function xpForLevel(level) {
  return Math.ceil(LEVEL_XP_SCALE * level ** LEVEL_XP_EXPONENT);
}

export function levelForXp(xp) {
  let level = Math.max(1, Math.floor((Math.max(0, xp) / LEVEL_XP_SCALE) ** (1 / LEVEL_XP_EXPONENT)));
  while (xpForLevel(level + 1) <= xp) level++;
  while (level > 1 && xpForLevel(level) > xp) level--;
  return level;
}
