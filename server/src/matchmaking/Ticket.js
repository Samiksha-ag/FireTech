// One player or party waiting in a queue. A party is indivisible.
import { PARTY_CARRY_FACTOR } from '@firetech/shared/constants';

/** Average plus a quarter of the gap to the strongest member. */
export function partyRating(ratings) {
  if (!ratings.length) throw new TypeError('partyRating needs at least one rating');
  const avg = ratings.reduce((a, b) => a + b, 0) / ratings.length;
  return avg + PARTY_CARRY_FACTOR * (Math.max(...ratings) - avg);
}

/**
 * @param {object} a
 * @param {string} a.id
 * @param {{uid: string, rating: number, blocked?: string[]}[]} a.members
 * @param {string|null} [a.region]
 * @param {number} [a.tier]        learning tier index (LEARNING_TIERS); a party's newest player sets it
 * @param {string|null} [a.language] the language picked, or null for language-free questions
 * @param {number} a.joinedAt
 */
export function createTicket({ id, members, region = null, tier = 0, language = null, joinedAt }) {
  if (!id) throw new TypeError('A ticket needs an id');
  if (!members?.length) throw new TypeError('A ticket needs at least one member');
  if (!Number.isFinite(joinedAt)) throw new TypeError('A ticket needs joinedAt');
  return {
    id,
    members: members.map(({ uid, rating }) => ({ uid, rating })),
    size: members.length,
    rating: partyRating(members.map((m) => m.rating)),
    region,
    tier,
    language,
    joinedAt,
    blocked: new Set(members.flatMap((m) => m.blocked ?? [])),
    width: 0,
  };
}

export function searchWidth(ticket, now, config) {
  const seconds = Math.max(0, (now - ticket.joinedAt) / 1000);
  return Math.min(config.WINDOW_MAX, config.WINDOW_BASE + config.WINDOW_GROWTH_PER_SEC * seconds);
}

/** Both players' windows must accept each other. */
export function mutuallyInWindow(a, b) {
  return Math.abs(a.rating - b.rating) <= Math.min(a.width, b.width);
}

export function blockedBetween(a, b) {
  return a.members.some((m) => b.blocked.has(m.uid)) || b.members.some((m) => a.blocked.has(m.uid));
}

/** How many learning tiers away this ticket will accept by now. */
export function tierReach(ticket, now, config) {
  const steps = Math.floor(Math.max(0, now - ticket.joinedAt) / config.TIER_REACH_STEP_MS);
  return Math.min(config.TIER_REACH_MAX, steps);
}

/** Both tickets must accept each other's tier, and each other's language (or have waited long enough to mix). */
export function compatible(a, b, now, config) {
  if (Math.abs(a.tier - b.tier) > Math.min(tierReach(a, now, config), tierReach(b, now, config))) return false;
  if (a.language === b.language) return true;
  return now - a.joinedAt >= config.LANGUAGE_MIX_AFTER_MS && now - b.joinedAt >= config.LANGUAGE_MIX_AFTER_MS;
}

/**
 * The match a group plays: the lowest tier present, and a shared language only
 * when everyone chose it. `mixedLanguages` means language-free questions only.
 */
export function groupFormat(tickets) {
  const mixedLanguages = new Set(tickets.map((t) => t.language)).size > 1;
  return { tier: Math.min(...tickets.map((t) => t.tier)), language: mixedLanguages ? null : tickets[0].language, mixedLanguages };
}
