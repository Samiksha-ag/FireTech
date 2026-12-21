// Holds every live match and drives them all from one loop. Per-match timers
// do not scale and leak on crash; one loop is trivially inspectable.

export class MatchRegistry {
  #matches = new Map();
  #matchByPlayer = new Map();

  get size() {
    return this.#matches.size;
  }

  /** Humans still playing in a live match (bots are never counted). */
  get players() {
    return this.#matchByPlayer.size;
  }

  add(match) {
    if (this.#matches.has(match.id)) throw new Error(`Match ${match.id} is already registered`);
    for (const p of match.players.values()) {
      if (p.isBot) continue;
      const current = this.#matchByPlayer.get(p.uid);
      if (current && current !== match.id) throw new Error(`Player ${p.uid} is already in match ${current}`);
    }
    this.#matches.set(match.id, match);
    for (const p of match.players.values()) if (!p.isBot) this.#matchByPlayer.set(p.uid, match.id);
    return match;
  }

  get(matchId) {
    return this.#matches.get(matchId) ?? null;
  }

  matchIdForPlayer(uid) {
    return this.#matchByPlayer.get(uid) ?? null;
  }

  /** The player left the match early: they may queue for another while it plays on. */
  release(uid, matchId) {
    if (this.#matchByPlayer.get(uid) === matchId) this.#matchByPlayer.delete(uid);
  }

  remove(matchId) {
    const match = this.#matches.get(matchId);
    if (!match) return;
    this.#matches.delete(matchId);
    for (const [uid, id] of this.#matchByPlayer) if (id === matchId) this.#matchByPlayer.delete(uid);
  }

  /** @returns {{ matchId: string, events: object[] }[]} finished matches are disposed after their events are returned */
  tick(now) {
    const out = [];
    for (const match of [...this.#matches.values()]) {
      const events = match.tick(now);
      if (events.length) out.push({ matchId: match.id, events });
      if (!match.isLive() && match.phase !== 'CREATED') this.remove(match.id);
    }
    return out;
  }
}
