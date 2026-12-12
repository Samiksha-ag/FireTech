// Replay bots: a bot answers each question the way a real player at its rating
// did, using that player's recorded correctness and latency. Until enough
// recordings exist, it falls back to the question's aggregate stats.
import { gaussian } from '../random.js';

const FALLBACK_ACCURACY = Object.freeze({ easy: 0.75, medium: 0.55, hard: 0.4 });
const MIN_STATS_SAMPLE = 20;
const MIN_LATENCY_MS = 1200;
const LATENCY_SPREAD = 0.25;

/**
 * @param {object} a
 * @param {object} a.plan        from buildRoundPlan()
 * @param {string} a.botUid
 * @param {() => number} a.rng
 * @param {Object<string, {correct: boolean, latencyMs: number}[]>} [a.recordings]
 *        real per-answer records by question id, already filtered to the bot's rating band
 * @returns {({correct: boolean, latencyMs: number, source: string} | null)[]} one entry per round
 */
export function planBotPerformances({ plan, botUid, rng, recordings = {} }) {
  return plan.rounds.map((round) => {
    const assignment = round.assignments[botUid];
    if (!assignment) return null;
    const q = plan.questions[assignment.questionId];

    const recorded = recordings[q.id];
    if (recorded?.length) {
      const r = recorded[Math.floor(rng() * recorded.length)];
      return { correct: r.correct, latencyMs: r.latencyMs, source: 'replay' };
    }

    const stats = q.stats ?? {};
    const accuracy =
      stats.served >= MIN_STATS_SAMPLE ? stats.correct / stats.served : FALLBACK_ACCURACY[q.difficulty] ?? 0.5;
    const meanLatency = stats.avgLatencyMs ?? round.windowMs * 0.45;
    const latencyMs = Math.round(
      Math.min(round.windowMs, Math.max(MIN_LATENCY_MS, meanLatency * (1 + LATENCY_SPREAD * gaussian(rng)))),
    );
    return { correct: rng() < accuracy, latencyMs, source: 'stats' };
  });
}

/** A bot participant, honestly labelled. The uid must already be in the plan's assignments. */
export function createBotPlayer({ uid, plan, rng, rating, recordings }) {
  if (!uid) throw new TypeError('A bot needs a uid');
  return {
    uid,
    username: `Bot ${uid}`,
    rating,
    isBot: true,
    bot: { performances: planBotPerformances({ plan, botUid: uid, rng, recordings }) },
  };
}
