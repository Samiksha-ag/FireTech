// Where match snapshots and summaries go. The interface is what matters:
// the Atlas implementation (matchSnapshots upsert, one `matches` insert) slots
// in behind it without the match service changing.
//
// interface MatchPersistence {
//   saveSnapshot(matchId, snapshot): Promise<void>     // on every phase change
//   deleteSnapshot(matchId): Promise<void>              // when the match ends
//   saveMatchSummary(summary): Promise<void>            // exactly once per match
//   loadLiveSnapshots(): Promise<object[]>              // on boot, to rehydrate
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
}
