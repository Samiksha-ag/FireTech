// Selects every question for a match up front, with answer keys, so no database
// query sits between rounds and a rejoin resumes a deterministic plan.
import { bandForRound, answerTimeMs } from '@firetech/shared/constants';
import { shuffle } from './random.js';

// Everyone in a match answers the same question each round (one shared plan,
// like a real battle). Only the option order is shuffled per player, so
// "it's B" can't be shouted across a room.
//
// Lower is better. Repeating within the match is worst, then a topic someone's
// level hasn't opened yet, then a question the players saw recently.
const PENALTY_USED_IN_MATCH = 4;
// A topic not open for every human yet: avoided, but better than repeating a question.
const PENALTY_LOCKED_TOPIC = 3;
// Scaled by the share of players who saw it recently: 2 when everyone did.
const PENALTY_SEEN_RECENTLY = 2;
// Topic matches (loose): one chapter rarely has every difficulty or language, so
// those become costs instead of filters. A step away from the round's difficulty
// costs this much (easy for a hard round: twice), still less than a repeat.
const PENALTY_PER_DIFFICULTY_STEP = 1.5;
// Code in another language than the match's: better than a repeat, worse than a step off.
const PENALTY_OTHER_LANGUAGE = 3.5;
const DIFFICULTY_ORDER = ['easy', 'medium', 'hard'];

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
 * @param {string|null} [a.language] the match's language: code questions in it plus language-free
 *   ones. null means the whole pool. Falls back to the whole pool if a difficulty has none.
 * @param {Object<string, (q: object) => boolean>} [a.eligible] uid → whether a question suits the
 *   player's learning path (its topic is open at their level). A question must suit everyone;
 *   others are used only to avoid a repeat.
 * @param {boolean} [a.loose] a topic match: any difficulty and language may stand in, at a cost,
 *   so a small pool still fills every round (repeats only once it runs out)
 * @param {() => number} a.rng
 * @returns {{ rounds: object[], questions: Object<string, object> }}
 */
export function buildRoundPlan({ pool, playerIds, format, recentlySeen = {}, language = null, eligible = {}, loose = false, rng }) {
  if (loose && !pool?.length) throw new Error('Question pool is empty');
  if (!playerIds?.length) throw new TypeError('buildRoundPlan needs at least one player');
  pool.forEach(validateQuestion);

  const byDifficulty = new Map();
  for (const q of pool) {
    if (!byDifficulty.has(q.difficulty)) byDifficulty.set(q.difficulty, []);
    byDifficulty.get(q.difficulty).push(q);
  }

  const used = new Set();
  const seenSets = playerIds.map((uid) => new Set(recentlySeen[uid] ?? []));
  const rules = Object.values(eligible);
  const questions = {};
  const rounds = [];

  for (let roundNumber = 1; roundNumber <= format.roundCap; roundNumber++) {
    const band = bandForRound(format, roundNumber);
    const candidates = loose ? pool : byDifficulty.get(band.difficulty);
    if (!candidates?.length) {
      throw new Error(`Question pool has no "${band.difficulty}" questions`);
    }
    const inLanguage = language && !loose ? candidates.filter((q) => q.language == null || q.language === language) : candidates;
    const want = DIFFICULTY_ORDER.indexOf(band.difficulty);
    const looseCost = (q) =>
      loose
        ? PENALTY_PER_DIFFICULTY_STEP * Math.abs(DIFFICULTY_ORDER.indexOf(q.difficulty) - want) + (language && q.language != null && q.language !== language ? PENALTY_OTHER_LANGUAGE : 0)
        : 0;

    let best = null;
    let bestPenalty = Infinity;
    let ties = 0;
    for (const q of inLanguage.length ? inLanguage : candidates) {
      const seenBy = seenSets.reduce((n, seen) => n + (seen.has(q.id) ? 1 : 0), 0);
      const penalty =
        (used.has(q.id) ? PENALTY_USED_IN_MATCH : 0) +
        (rules.every((suits) => suits(q)) ? 0 : PENALTY_LOCKED_TOPIC) +
        (PENALTY_SEEN_RECENTLY * seenBy) / playerIds.length +
        looseCost(q);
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
    questions[best.id] = best;

    const optionIds = best.options.map((o) => o.id);
    const assignments = {};
    for (const uid of playerIds) {
      assignments[uid] = { questionId: best.id, optionOrder: shuffle(optionIds, rng) };
    }
    // The answer time fits the question (its difficulty and reading length), not the round number.
    // A topic match shows the question's own difficulty.
    rounds.push({ roundNumber, difficulty: loose ? best.difficulty : band.difficulty, windowMs: answerTimeMs(best), assignments });
  }

  return { rounds, questions };
}

/**
 * The same questions, round by round, for another group of players (Daily
 * Showdown: every lobby plays one plan). Option order is shuffled afresh per player.
 * @param {{ rounds: object[], questions: Object<string, object> }} plan from buildRoundPlan()
 * @param {string[]} playerIds
 * @param {() => number} rng
 */
export function planForPlayers(plan, playerIds, rng) {
  const rounds = plan.rounds.map((r) => {
    const { questionId } = Object.values(r.assignments)[0];
    const optionIds = plan.questions[questionId].options.map((o) => o.id);
    const assignments = {};
    for (const uid of playerIds) assignments[uid] = { questionId, optionOrder: shuffle(optionIds, rng) };
    return { roundNumber: r.roundNumber, difficulty: r.difficulty, windowMs: r.windowMs, assignments };
  });
  return { rounds, questions: structuredClone(plan.questions) };
}
