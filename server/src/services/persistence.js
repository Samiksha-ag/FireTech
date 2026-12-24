// Where match snapshots and summaries go. The interface is what matters:
// the Atlas implementation (matchSnapshots upsert, one `matches` insert) slots
// in behind it without the match service changing.
//
// interface MatchPersistence {
//   saveSnapshot(matchId, snapshot): Promise<void>     // on every phase change
//   deleteSnapshot(matchId): Promise<void>              // when the match ends
//   saveMatchSummary(summary): Promise<void>            // exactly once per match
//   loadLiveSnapshots(): Promise<object[]>              // on boot, to rehydrate
//   recentOpponents(uid, matches): Promise<{ uid, lastPlayedAt, arena }[]>  // humans from uid's last finished matches, newest first
//   answersOf(uid, { before, limit }): Promise<{ matchId, arena, mode, endedAt, answers }[]>  // uid's own answers per finished match, newest first, ended before `before`
//   showdownResults(day): Promise<{ uid, score, correct, avgLatencyMs, endedAt }[]>  // every human's Daily Showdown result that day
//   warResults(season): Promise<{ matchId, day, college, won }[]>  // one row per team in every College War of the season
//   ratedHistory(uid, limit): Promise<{ matchId, arena, endedAt, placement, opponents, answered, correct }[]>  // uid's newest rated matches (Proof-of-Skill card)
// }

export class MemoryPersistence {
  snapshots = new Map();
  summaries = [];

  async saveSnapshot(matchId, snapshot) {
    this.snapshots.set(matchId, snapshot);
  }

  async deleteSnapshot(matchId) {
    this.snapshots.delete(matchId);
  }

  async saveMatchSummary(summary) {
    this.summaries.push(summary);
  }

  async loadLiveSnapshots() {
    return [...this.snapshots.values()];
  }

  async answersOf(uid, { before = Infinity, limit = 5 } = {}) {
    const mine = this.summaries.filter((s) => !s.void && s.endedAt < before && s.players.some((p) => p.uid === uid));
    return answersFrom(mine.sort((a, b) => b.endedAt - a.endedAt).slice(0, limit), uid);
  }

  async showdownResults(day) {
    return showdownRowsFrom(this.summaries.filter((s) => s.showdown === day && !s.void));
  }

  async warResults(season) {
    return warRowsFrom(this.summaries.filter((s) => s.war?.season === season && !s.void));
  }

  async ratedHistory(uid, limit) {
    const mine = this.summaries.filter((s) => s.rated && !s.void && s.players.some((p) => p.uid === uid));
    return ratedRowsFrom(mine.sort((a, b) => b.endedAt - a.endedAt).slice(0, limit), uid);
  }

  async recentOpponents(uid, matches) {
    const mine = this.summaries.filter((s) => !s.void && s.players.some((p) => p.uid === uid));
    return opponentsFrom(mine.sort((a, b) => b.endedAt - a.endedAt).slice(0, matches), uid);
  }
}

/** Daily Showdown rows: every human in these matches, with the numbers the board sorts by. */
export function showdownRowsFrom(matches) {
  return matches.flatMap((m) =>
    m.players.filter((p) => !p.isBot).map((p) => ({ uid: p.uid, score: p.score, correct: p.correct, avgLatencyMs: p.avgLatencyMs ?? null, endedAt: Number(m.endedAt) })),
  );
}

/** Proof-of-Skill rows: one per rated match, with uid's human opponents and answers (revive rounds aside). */
export function ratedRowsFrom(matches, uid) {
  return matches.map((m) => {
    const me = m.players.find((p) => p.uid === uid);
    const mine = (m.rounds ?? []).flatMap((r) => r.answers ?? []).filter((a) => a.uid === uid && !a.revive);
    return {
      matchId: m.matchId ?? m._id,
      arena: m.arena,
      endedAt: m.endedAt,
      placement: me?.placement ?? null,
      opponents: m.players.filter((p) => !p.isBot && p.uid !== uid).map((p) => p.uid),
      answered: mine.length,
      correct: mine.filter((a) => a.correct).length,
    };
  });
}

/** College War rows: one per team, won by the team of the first-placed player. */
export function warRowsFrom(matches) {
  return matches.flatMap((m) => {
    const winner = m.players.find((p) => p.placement === 1)?.team ?? null;
    return Object.entries(m.war.colleges).map(([team, college]) => ({ matchId: m.matchId ?? m._id, day: m.war.day, college, won: team === winner }));
  });
}

/** One player's answers in each match, round by round (see answersOf). */
export function answersFrom(matches, uid) {
  return matches.map((m) => ({
    matchId: m.matchId ?? m._id,
    arena: m.arena,
    mode: m.mode ?? 'solo',
    endedAt: Number(m.endedAt),
    answers: (m.rounds ?? []).flatMap((r) => {
      const a = r.answers.find((x) => x.uid === uid);
      return a ? [{ roundIndex: r.roundIndex, difficulty: r.difficulty, questionId: a.questionId, optionId: a.optionId, correct: a.correct }] : [];
    }),
  }));
}

/**
 * Your open mistakes: questions whose latest answer in these matches (newest
 * first, from answersFrom) was wrong, minus those you have since got right in
 * practice (`fixed`). Newest first, once each.
 */
export function pendingMistakes(rows, fixed = []) {
  const done = new Set(fixed);
  const seen = new Set();
  const out = [];
  for (const m of rows) {
    for (const a of m.answers) {
      if (seen.has(a.questionId)) continue; // a newer answer already decided it
      seen.add(a.questionId);
      if (!a.correct && !done.has(a.questionId)) out.push({ questionId: a.questionId, arena: m.arena });
    }
  }
  return out;
}

/** The other human players in these matches (newest first), once each, with when you last met. */
export function opponentsFrom(matches, uid) {
  const seen = new Map();
  for (const m of matches) {
    for (const p of m.players) {
      if (p.isBot || p.uid === uid || seen.has(p.uid)) continue;
      seen.set(p.uid, { uid: p.uid, lastPlayedAt: Number(m.endedAt), arena: m.arena });
    }
  }
  return [...seen.values()];
}
