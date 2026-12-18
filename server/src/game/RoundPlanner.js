// Selects every question for a match up front, with answer keys, so no database
// query sits between rounds and a rejoin resumes a deterministic plan.
import { bandForRound } from '@firetech/shared/constants';
import { shuffle } from './random.js';

// Lower is better. Repeating within the match is worst, then a recently seen
// question, then sharing a question with another player in the same round.
const PENALTY_USED_IN_MATCH = 4;
// A topic the player's level hasn't opened yet: avoided, but better than repeating a question.
const PENALTY_LOCKED_TOPIC = 3;
const PENALTY_SEEN_RECENTLY = 2;
const PENALTY_SHARED_THIS_ROUND = 1;

function validateQuestion(q) {
  if (!q?.id) throw new TypeError('Question is missing an id');
  if (!Array.isArray(q.options) || q.options.length < 2) {
    throw new TypeError(`Question ${q.id} needs at least two options`);
  }
  if (!q.options.some((o) => o.id === q.correctOptionId)) {
    throw new TypeError(`Question ${q.id} has a correctOptionId that is not one of its options`);
  }
}

/**
 * @param {object} a
 * @param {object[]} a.pool         live questions for the arena: { id, difficulty, options[], correctOptionId, ... }
 * @param {string[]} a.playerIds    every participant, bots included
 * @param {object}   a.format       from matchFormatFor()
 * @param {Object<string, Iterable<string>>} [a.recentlySeen] question ids each player saw in the last 30 days
 * @param {Object<string, string>} [a.languages] uid → chosen language. That player gets code
 *   questions in that language plus language-free ones; no entry means the whole pool.
 * @param {Object<string, (q: object) => boolean>} [a.eligible] uid → whether a question suits the
 *   player's learning path (its topic is open at their level). Others are used only to avoid a repeat.
 * @param {() => number} a.rng
 * @returns {{ rounds: object[], questions: Object<string, object> }}
 */
export function buildRoundPlan({ pool, playerIds, format, recentlySeen = {}, languages = {}, eligible = {}, rng }) {
  if (!playerIds?.length) throw new TypeError('buildRoundPlan needs at least one player');
  pool.forEach(validateQuestion);

  const byDifficulty = new Map();
  for (const q of pool) {
    if (!byDifficulty.has(q.difficulty)) byDifficulty.set(q.difficulty, []);
    byDifficulty.get(q.difficulty).push(q);
  }

  const usedByPlayer = new Map(playerIds.map((uid) => [uid, new Set()]));
  const seenByPlayer = new Map(playerIds.map((uid) => [uid, new Set(recentlySeen[uid] ?? [])]));
  const questions = {};
  const rounds = [];

  for (let roundNumber = 1; roundNumber <= format.roundCap; roundNumber++) {
    const band = bandForRound(format, roundNumber);
    const candidates = byDifficulty.get(band.difficulty);
    if (!candidates?.length) {
      throw new Error(`Question pool has no "${band.difficulty}" questions`);
    }

    const sharedThisRound = new Set();
    const assignments = {};
    for (const uid of playerIds) {
      const used = usedByPlayer.get(uid);
      const seen = seenByPlayer.get(uid);
      const lang = languages[uid];
      const own = lang ? candidates.filter((q) => q.language == null || q.language === lang) : candidates;
      const suits = eligible[uid] ?? (() => true);
      let best = null;
      let bestPenalty = Infinity;
      let ties = 0;
      for (const q of own.length ? own : candidates) {
        const penalty =
          (used.has(q.id) ? PENALTY_USED_IN_MATCH : 0) +
          (suits(q) ? 0 : PENALTY_LOCKED_TOPIC) +
          (seen.has(q.id) ? PENALTY_SEEN_RECENTLY : 0) +
          (sharedThisRound.has(q.id) ? PENALTY_SHARED_THIS_ROUND : 0);
        if (penalty < bestPenalty) {
          best = q;
          bestPenalty = penalty;
          ties = 1;
        } else if (penalty === bestPenalty) {
          ties += 1;
          if (rng() < 1 / ties) best = q; // uniform choice among equally good candidates
        }
      }
      used.add(best.id);
      sharedThisRound.add(best.id);
      questions[best.id] = best;
      assignments[uid] = {
        questionId: best.id,
        optionOrder: shuffle(
          best.options.map((o) => o.id),
          rng,
        ),
      };
    }

    rounds.push({ roundNumber, difficulty: band.difficulty, windowMs: band.windowMs, assignments });
  }

  return { rounds, questions };
}
