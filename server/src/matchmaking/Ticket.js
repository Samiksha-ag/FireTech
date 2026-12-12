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
 * @param {number} a.joinedAt
 */
export function createTicket({ id, members, region = null, joinedAt }) {
  if (!id) throw new TypeError('A ticket needs an id');
  if (!members?.length) throw new TypeError('A ticket needs at least one member');
  if (!Number.isFinite(joinedAt)) throw new TypeError('A ticket needs joinedAt');
  return {
    id,
    members: members.map(({ uid, rating }) => ({ uid, rating })),
    size: members.length,
    rating: partyRating(members.map((m) => m.rating)),
    region,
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
