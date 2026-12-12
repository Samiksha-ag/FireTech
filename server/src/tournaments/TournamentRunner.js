// One tournament's bracket and round state. Every transition is guarded by the
// current round index, so running the same scheduled job twice does nothing.
// Rounds are ordinary matches: the runner opens pairings and is told results.
import { pairUp } from './bracket.js';

export const TOURNAMENT_STATUS = Object.freeze({
  LOCKED: 'LOCKED',
  RUNNING: 'RUNNING',
  COMPLETE: 'COMPLETE',
});

export const DEFAULT_INTER_ROUND_GAP_MS = 120_000;

export class TournamentRunner {
  constructor({ id, bracket, interRoundGapMs = DEFAULT_INTER_ROUND_GAP_MS }) {
    if (!id) throw new TypeError('A tournament needs an id');
    this.id = id;
    this.bracket = bracket;
    this.interRoundGapMs = interRoundGapMs;
    this.status = TOURNAMENT_STATUS.LOCKED;
    this.currentRound = 0;
    this.startedRounds = [];
    this.championId = null;
  }

  /** Idempotent: only the current, not-yet-started round can start. */
  startRound(roundIndex, now) {
    if (
      this.status === TOURNAMENT_STATUS.COMPLETE ||
      roundIndex !== this.currentRound ||
      this.startedRounds.includes(roundIndex)
    ) {
      return [];
    }
    this.startedRounds.push(roundIndex);
    this.status = TOURNAMENT_STATUS.RUNNING;

    const events = this.bracket.rounds[roundIndex].pairings
      .filter((p) => !p.winner)
      .map((p) => ({
        type: 'tournament:pairing-open',
        payload: { tournamentId: this.id, roundIndex, pairingId: p.id, participants: [p.a, p.b], openedAt: now },
      }));
    events.push(...this.#maybeAdvance(now));
    return events;
  }

  /** Idempotent: a pairing that already has a winner ignores later results. */
  recordResult(pairingId, winnerId, now) {
    const round = this.bracket.rounds[this.currentRound];
    const pairing = round?.pairings.find((p) => p.id === pairingId);
    if (!pairing || pairing.winner) return [];
    if (winnerId !== pairing.a && winnerId !== pairing.b) {
      throw new Error(`${winnerId} is not in pairing ${pairingId}`);
    }
    pairing.winner = winnerId;
    return this.#maybeAdvance(now);
  }

  /** Entry point for the dueAt sweeper. */
  handleJob(job, now) {
    if (job.action === 'START_ROUND') return this.startRound(job.roundIndex, now);
    return [];
  }

  #maybeAdvance(now) {
    const round = this.bracket.rounds[this.currentRound];
    if (round.pairings.some((p) => !p.winner)) return [];

    const winners = round.pairings.map((p) => p.winner);
    if (winners.length === 1) {
      this.status = TOURNAMENT_STATUS.COMPLETE;
      this.championId = winners[0];
      return [{ type: 'tournament:complete', payload: { tournamentId: this.id, championId: winners[0] } }];
    }

    const index = this.currentRound + 1;
    this.bracket.rounds.push({ index, pairings: pairUp(index, winners) });
    this.currentRound = index;
    return [
      {
        type: 'tournament:schedule',
        payload: {
          job: {
            id: `${this.id}:start-round:${index}`,
            tournamentId: this.id,
            action: 'START_ROUND',
            roundIndex: index,
            dueAt: now + this.interRoundGapMs,
          },
        },
      },
    ];
  }
}
