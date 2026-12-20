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

  async recentOpponents(uid, matches) {
    const mine = this.summaries.filter((s) => !s.void && s.players.some((p) => p.uid === uid));
    return opponentsFrom(mine.sort((a, b) => b.endedAt - a.endedAt).slice(0, matches), uid);
  }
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
