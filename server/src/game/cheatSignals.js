// Looks at a finished match for answer patterns a person can't produce. A flag
// is only a pointer for a moderator (`npm run cheat-log`); nothing happens to
// the player automatically, because each signal also has innocent causes
// (a question you've seen before, a flaky mobile network, an old browser tab).
//
// All timings are the server's own: latencyMs runs from when the question was
// sent to when the answer arrived, so a client can't fake being slow or fast.
// The client's clientSentAt is only compared with itself (clientLagMs is
// arrival time minus clientSentAt, which is clock skew + one-way delay): a real
// tab's lag stays roughly steady, and the official client always sends it.

export const CHEAT_RULES = Object.freeze({
  /** A correct answer this soon after the question was sent is faster than reading it. */
  fastMs: 800,
  /** How many of those make a flag: one or two can be a lucky tap. */
  fastCorrectMin: 3,
  /** Every answer right, with a median time under perfectMedianMs, over at least this many answers. */
  perfectMinAnswers: 8,
  perfectMedianMs: 2_000,
  /** Answers without clientSentAt (a hand-made client) before it counts. */
  noClientTimeMin: 3,
  /** clientLagMs moving by more than this within one match means the client's clock jumped. */
  lagSpreadMs: 8_000,
  lagSpreadMinAnswers: 4,
});

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : null;
};

/**
 * @param {{ void?: boolean, players: { uid: string, isBot: boolean }[], rounds: { answers: object[] }[] }} summary
 * @returns {{ uid: string, signals: object[], stats: object }[]} only the players with at least one signal
 */
export function cheatSignals(summary, rules = CHEAT_RULES) {
  if (summary.void) return [];
  const flagged = [];
  for (const player of summary.players) {
    if (player.isBot) continue;
    const answered = summary.rounds.flatMap((r) => r.answers).filter((a) => a.uid === player.uid && a.optionId != null);
    if (!answered.length) continue;

    const correct = answered.filter((a) => a.correct);
    const fast = correct.filter((a) => a.latencyMs < rules.fastMs);
    const medianMs = median(answered.map((a) => a.latencyMs));
    const lags = answered.map((a) => a.clientLagMs).filter((x) => typeof x === 'number');
    const signals = [];

    if (fast.length >= rules.fastCorrectMin) {
      signals.push({ kind: 'fast-correct', count: fast.length, fastestMs: Math.min(...fast.map((a) => a.latencyMs)) });
    }
    if (answered.length >= rules.perfectMinAnswers && correct.length === answered.length && medianMs < rules.perfectMedianMs) {
      signals.push({ kind: 'perfect-fast', answers: answered.length, medianMs });
    }
    const noClientTime = answered.length - lags.length;
    if (noClientTime >= rules.noClientTimeMin) signals.push({ kind: 'no-client-time', answers: noClientTime });
    if (lags.length >= rules.lagSpreadMinAnswers) {
      const spreadMs = Math.max(...lags) - Math.min(...lags);
      if (spreadMs > rules.lagSpreadMs) signals.push({ kind: 'clock-jumps', spreadMs });
    }

    if (signals.length) {
      flagged.push({ uid: player.uid, signals, stats: { answers: answered.length, correct: correct.length, medianMs, fastCorrect: fast.length } });
    }
  }
  return flagged;
}

/** Moderator view: players by how many matches flagged them, most first. */
export function summarizeCheatFlags(flags, limit) {
  const byUid = new Map();
  for (const f of flags) {
    const s = byUid.get(f.uid) ?? { uid: f.uid, matches: 0, ranked: 0, signals: {}, matchIds: [], lastAt: f.at };
    s.matches += 1;
    if (f.ranked) s.ranked += 1;
    for (const sig of f.signals) s.signals[sig.kind] = (s.signals[sig.kind] ?? 0) + 1;
    s.matchIds.push(f.matchId);
    if (f.at >= s.lastAt) s.lastAt = f.at;
    byUid.set(f.uid, s);
  }
  return [...byUid.values()].sort((a, b) => b.matches - a.matches || b.lastAt - a.lastAt).slice(0, limit);
}
