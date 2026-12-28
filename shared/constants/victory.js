// Victory Badges and likes: what other players see on a profile.
//
// A Victory Badge belongs to a calendar month (India time, like missions). The
// first match a player wins that month earns it, and more wins that month raise
// its tier. Custom Room matches don't count (they change nobody's profile).

const IST_OFFSET_MS = 330 * 60_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 'YYYY-MM' of the India-time month a moment falls in. */
export function winMonthOf(at) {
  return new Date(Number(at) + IST_OFFSET_MS).toISOString().slice(0, 7);
}

/** 'Dec 2026' for '2026-12'. */
export function monthLabel(month) {
  const [y, m] = month.split('-');
  return `${MONTHS[Number(m) - 1] ?? '?'} ${y}`;
}

/** Wins in one month → badge tier, lowest first. */
export const VICTORY_TIERS = Object.freeze([
  Object.freeze({ id: 'bronze', name: 'Bronze', min: 1, hue: '#d08a4e' }),
  Object.freeze({ id: 'silver', name: 'Silver', min: 5, hue: '#cfd8e3' }),
  Object.freeze({ id: 'gold', name: 'Gold', min: 15, hue: '#ffb400' }),
  Object.freeze({ id: 'blaze', name: 'Blaze', min: 30, hue: '#ff5a1f' }),
]);

/** The tier a month's wins reach, or null below one win. */
export function victoryTier(wins) {
  let tier = null;
  for (const t of VICTORY_TIERS) if (wins >= t.min) tier = t;
  return tier;
}

/** How many months of badges a profile shows, newest first. */
export const VICTORY_BADGES_SHOWN = 12;

/** A profile's badges from its month → wins record: [{ month, wins }], newest first. */
export function victoryBadges(winMonths, limit = VICTORY_BADGES_SHOWN) {
  return Object.entries(winMonths ?? {})
    .filter(([month, wins]) => /^\d{4}-\d{2}$/.test(month) && wins > 0)
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .slice(0, limit)
    .map(([month, wins]) => ({ month, wins }));
}

/**
 * Likes come only from matches: one per player you played with, per match,
 * during it or this long after it ends. They add up on the profile.
 * Custom Room matches give none (friends could farm them).
 */
export const LIKE_WINDOW_MS = 10 * 60_000;
/** Likes a player can give: a squad's worth at once, then one every few seconds. */
export const LIKE_LIMIT = Object.freeze({ capacity: 10, refillPerSec: 1 / 3 });
