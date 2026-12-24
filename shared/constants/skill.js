// Proof-of-Skill card: a public page a student can put on a resume or LinkedIn.
// It is built from rated matches only (ranked, no bots), so it can't be farmed
// against bots. Against collusion (friends queueing together and throwing for
// one of them), a match doesn't count when the player already met one of its
// opponents in REPEAT_LIMIT rated matches in the day before. The card says how
// many matches didn't count and how many different opponents the rest were
// against, so a reader can judge it.
import { rankFor } from './progression.js';

export const SKILL_CARD = Object.freeze({
  REPEAT_LIMIT: 5,
  REPEAT_WINDOW_MS: 24 * 60 * 60_000,
  /** An arena shows its numbers after this many counted matches. */
  MIN_ARENA_MATCHES: 5,
  /** The newest rated matches read for a card. */
  HISTORY_LIMIT: 1000,
  /** A card is computed at most this often. */
  CACHE_MS: 5 * 60_000,
  /** Random card ids: 12 url-safe characters. */
  ID_PATTERN: /^[A-Za-z0-9_-]{12}$/,
});

/**
 * Which rated matches count: oldest first, a match is out when any opponent
 * was already in REPEAT_LIMIT of this player's rated matches in the window
 * before it (counted or not, so a farmed run can't reset itself).
 * @param {{ matchId: string, endedAt: number, opponents: string[] }[]} rows
 * @returns {Set<string>} matchIds that count
 */
export function countedMatches(rows, { limit = SKILL_CARD.REPEAT_LIMIT, windowMs = SKILL_CARD.REPEAT_WINDOW_MS } = {}) {
  const sorted = [...rows].sort((a, b) => a.endedAt - b.endedAt);
  const counted = new Set();
  /** opponent → endedAt of earlier matches with them, oldest first */
  const met = new Map();
  for (const row of sorted) {
    const since = row.endedAt - windowMs;
    let repeat = false;
    for (const o of row.opponents) {
      const times = (met.get(o) ?? []).filter((t) => t > since);
      met.set(o, times);
      if (times.length >= limit) repeat = true;
    }
    if (!repeat) counted.add(row.matchId);
    for (const o of row.opponents) met.get(o).push(row.endedAt);
  }
  return counted;
}

/**
 * The card's numbers from a player's rated matches.
 * @param {{ matchId, arena, endedAt, placement, opponents: string[], answered: number, correct: number }[]} rows
 * @param {number} rating
 */
export function skillCard(rows, rating) {
  const counted = countedMatches(rows);
  const arenas = new Map();
  const opponents = new Set();
  for (const r of rows) {
    if (!counted.has(r.matchId)) continue;
    for (const o of r.opponents) opponents.add(o);
    const a = arenas.get(r.arena) ?? { arena: r.arena, matches: 0, wins: 0, top3: 0, answered: 0, correct: 0 };
    a.matches += 1;
    if (r.placement === 1) a.wins += 1;
    if (r.placement != null && r.placement <= 3) a.top3 += 1;
    a.answered += r.answered;
    a.correct += r.correct;
    arenas.set(r.arena, a);
  }
  return {
    rank: rankFor(rating).label,
    rating,
    rated: rows.length,
    counted: counted.size,
    notCounted: rows.length - counted.size,
    opponents: opponents.size,
    arenas: [...arenas.values()]
      .sort((a, b) => b.matches - a.matches || (a.arena < b.arena ? -1 : 1))
      .map(({ answered, correct, ...a }) => ({
        ...a,
        answered,
        accuracy: answered ? Math.round((correct / answered) * 100) : null,
        enough: a.matches >= SKILL_CARD.MIN_ARENA_MATCHES,
      })),
  };
}
