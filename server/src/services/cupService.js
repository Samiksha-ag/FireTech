// Friends Cup: a host invites online friends (2 to 8 players) and starts a 1v1
// knockout. The bracket and its round logic are the pure tournament engine
// (tournaments/); this service turns its events into real matches, feeds match
// results back in, and keeps every entrant's screen up to date.
//
// Duels are ordinary casual matches between the two players (no bots), so a
// no-show simply loses: the lobby starts without them and the reconnect grace
// runs out. A void duel (both gone) goes to the higher seed. Like parties, cups
// live in memory and are lost on a restart.
import { randomUUID } from 'node:crypto';
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import {
  CUP_MAX_PLAYERS,
  CUP_INVITE_TTL_MS,
  CUP_ROUND_GAP_MS,
  CUP_KEEP_MS,
  CUP_OPEN_MAX_MS,
  PRESENCE,
  tierForLevel,
  learningLevel,
} from '@firetech/shared/constants';
import { buildKnockout } from '../tournaments/bracket.js';
import { TournamentRunner, TOURNAMENT_STATUS } from '../tournaments/TournamentRunner.js';
import { InMemoryJobStore, sweep } from '../tournaments/scheduler.js';

export const CUP_STATUS = Object.freeze({ OPEN: 'open', RUNNING: 'running', COMPLETE: 'complete' });

export class CupService {
  /** cupId → cup */
  #cups = new Map();
  /** uid → cupId, for everyone who sees a cup (entrants until they close it) */
  #cupOf = new Map();
  /** matchId → { cupId, pairingId } for duels being played */
  #byMatch = new Map();
  #jobs = new InMemoryJobStore();

  /**
   * @param {object} a
   * @param {object} a.out
   * @param {{ now(): number }} a.clock
   * @param {import('./profileStore.js').ProfileStore} a.profiles
   * @param {import('./friendService.js').FriendService} a.friends
   * @param {import('./matchService.js').MatchService} a.matches
   * @param {{ supports(arena, tier): boolean }} a.questionBank
   * @param {object} a.log
   */
  constructor({ out, clock, profiles, friends, matches, questionBank, log }) {
    Object.assign(this, { out, clock, profiles, friends, matches, questionBank, log });
  }

  /** Still has duels to play: an entrant of an open cup, or one not yet knocked out. The queue is closed to them. */
  inCup(uid) {
    const cup = this.#cups.get(this.#cupOf.get(uid));
    if (!cup || cup.status === CUP_STATUS.COMPLETE || !cup.entrants.includes(uid)) return false;
    return cup.status === CUP_STATUS.OPEN || !this.#knockedOut(cup, uid);
  }

  connected(uid) {
    const cup = this.#cups.get(this.#cupOf.get(uid));
    if (cup) this.out.toUser(uid, S.CUP_UPDATE, { cup: this.#view(cup) });
  }

  // ------------------------------------------------------------ commands

  create(uid, { arena, language = null }) {
    const current = this.#cups.get(this.#cupOf.get(uid));
    if (current && current.status !== CUP_STATUS.COMPLETE) return ERR.IN_CUP;
    if (this.matches.matchIdFor(uid)) return ERR.ALREADY_IN_MATCH;
    if (this.matches.isQueued(uid)) return ERR.ALREADY_QUEUED;
    const p = this.profiles.get(uid);
    const level = learningLevel(p?.level ?? 0, p?.placements, arena);
    if (!this.questionBank.supports(arena, tierForLevel(level).id)) return ERR.ARENA_UNAVAILABLE;
    if (current) this.#close(current, uid); // a finished cup makes way for the new one

    const cup = {
      id: randomUUID(),
      host: uid,
      arena,
      language,
      status: CUP_STATUS.OPEN,
      entrants: [uid],
      cards: new Map([[uid, this.#card(uid)]]),
      invites: new Map(),
      watchers: new Set([uid]),
      forfeited: new Set(),
      runner: null,
      matchOf: new Map(), // pairingId → matchId
      createdAt: this.clock.now(),
      nextRoundAt: null,
      completedAt: null,
    };
    this.#cups.set(cup.id, cup);
    this.#cupOf.set(uid, cup.id);
    this.#broadcast(cup);
    return null;
  }

  invite(uid, target) {
    const cup = this.#cups.get(this.#cupOf.get(uid));
    if (!cup) return ERR.NOT_IN_CUP;
    if (cup.host !== uid) return ERR.CUP_HOST_ONLY;
    if (cup.status !== CUP_STATUS.OPEN) return ERR.CUP_STARTED;
    if (target === uid) return ERR.FRIEND_SELF;
    if (!this.friends.areFriends(uid, target)) return ERR.NOT_FRIENDS;
    if (this.friends.presenceOf(target) === PRESENCE.OFFLINE) return ERR.PLAYER_OFFLINE;
    if (cup.entrants.includes(target)) return null;
    if (cup.entrants.length >= CUP_MAX_PLAYERS) return ERR.CUP_FULL;

    cup.invites.set(target, this.clock.now() + CUP_INVITE_TTL_MS);
    this.out.toUser(target, S.CUP_INVITED, {
      cupId: cup.id,
      from: this.#card(uid),
      arena: cup.arena,
      size: cup.entrants.length,
      expiresInMs: CUP_INVITE_TTL_MS, // a duration: the client's clock may not agree with ours
    });
    this.#broadcast(cup);
    return null;
  }

  respond(uid, { cupId, accept }) {
    const cup = this.#cups.get(cupId);
    const expiresAt = cup?.invites.get(uid);
    if (!cup || expiresAt === undefined || expiresAt < this.clock.now()) {
      cup?.invites.delete(uid);
      return ERR.INVITE_EXPIRED;
    }
    cup.invites.delete(uid);
    if (!accept) {
      this.#broadcast(cup);
      return null;
    }
    if (cup.status !== CUP_STATUS.OPEN) return ERR.CUP_STARTED;
    if (cup.entrants.length >= CUP_MAX_PLAYERS) return ERR.CUP_FULL;
    const current = this.#cups.get(this.#cupOf.get(uid));
    if (current && current !== cup) {
      if (current.status !== CUP_STATUS.COMPLETE) return ERR.IN_CUP;
      this.#close(current, uid);
    }
    if (this.matches.isQueued(uid)) this.matches.cancelSearch(uid); // the cup plays their matches now

    cup.entrants.push(uid);
    cup.cards.set(uid, this.#card(uid));
    cup.watchers.add(uid);
    this.#cupOf.set(uid, cup.id);
    this.#broadcast(cup);
    return null;
  }

  start(uid) {
    const cup = this.#cups.get(this.#cupOf.get(uid));
    if (!cup) return ERR.NOT_IN_CUP;
    if (cup.host !== uid) return ERR.CUP_HOST_ONLY;
    if (cup.status !== CUP_STATUS.OPEN) return ERR.CUP_STARTED;
    if (cup.entrants.length < 2) return ERR.CUP_TOO_SMALL;
    if (cup.entrants.some((e) => this.matches.matchIdFor(e))) return ERR.PLAYER_BUSY;
    for (const e of cup.entrants) if (this.matches.isQueued(e)) this.matches.cancelSearch(e);

    const bracket = buildKnockout(cup.entrants.map((e) => ({ id: e, rating: this.profiles.get(e)?.rating ?? cup.cards.get(e).rating ?? 0 })));
    cup.runner = new TournamentRunner({ id: cup.id, bracket, interRoundGapMs: CUP_ROUND_GAP_MS });
    cup.status = CUP_STATUS.RUNNING;
    cup.invites.clear();
    this.log.info('cup started', { cupId: cup.id, players: cup.entrants.length });
    this.#apply(cup, cup.runner.startRound(0, this.clock.now()));
    return null;
  }

  /** Open cup: drop out (the host closes it). Running: forfeit what's left. Finished: close your view of it. */
  leave(uid) {
    const cup = this.#cups.get(this.#cupOf.get(uid));
    if (!cup) return ERR.NOT_IN_CUP;
    if (cup.status === CUP_STATUS.OPEN) {
      if (cup.host === uid) return this.#disband(cup);
      cup.entrants = cup.entrants.filter((e) => e !== uid);
      cup.cards.delete(uid);
      this.#close(cup, uid);
      return null;
    }
    if (cup.status === CUP_STATUS.RUNNING && !this.#knockedOut(cup, uid)) this.#forfeit(cup, uid);
    this.#close(cup, uid);
    return null;
  }

  // ---------------------------------------------------------- game hooks

  /** Every finished match passes by; a cup duel's winner moves on. */
  matchFinished(summary) {
    const entry = this.#byMatch.get(summary.matchId);
    if (!entry) return;
    this.#byMatch.delete(summary.matchId);
    const cup = this.#cups.get(entry.cupId);
    if (!cup?.runner) return;
    const pairing = cup.runner.bracket.rounds[cup.runner.currentRound]?.pairings.find((p) => p.id === entry.pairingId);
    if (!pairing || pairing.winner) return; // decided already (a forfeit)
    const first = summary.void ? null : summary.players.find((p) => !p.isBot && p.placement === 1)?.uid;
    const winner = first === pairing.a || first === pairing.b ? first : this.#higherSeed(cup, pairing.a, pairing.b);
    this.#apply(cup, cup.runner.recordResult(pairing.id, winner, this.clock.now()));
  }

  /** Called on the matchmaking tick: starts rounds that are due and closes old cups. */
  tick() {
    const now = this.clock.now();
    const ran = sweep({
      store: this.#jobs,
      now,
      handle: (job, at) => this.#cups.get(job.tournamentId)?.runner?.handleJob(job, at) ?? [],
    });
    for (const { job, events } of ran) {
      const cup = this.#cups.get(job.tournamentId);
      if (cup) this.#apply(cup, events);
    }
    for (const cup of [...this.#cups.values()]) {
      const finishedLongAgo = cup.status === CUP_STATUS.COMPLETE && now - cup.completedAt >= CUP_KEEP_MS;
      const neverStarted = cup.status === CUP_STATUS.OPEN && now - cup.createdAt >= CUP_OPEN_MAX_MS;
      if (finishedLongAgo || neverStarted) this.#disband(cup);
    }
  }

  // ------------------------------------------------------------- private

  /** Turns engine events into matches, results and screen updates. */
  #apply(cup, events) {
    const now = this.clock.now();
    for (const e of events) {
      if (e.type === 'tournament:pairing-open') this.#openDuel(cup, e.payload);
      else if (e.type === 'tournament:schedule') {
        this.#jobs.upsert(e.payload.job);
        cup.nextRoundAt = e.payload.job.dueAt;
      } else if (e.type === 'tournament:complete') {
        cup.status = CUP_STATUS.COMPLETE;
        cup.completedAt = now;
        cup.nextRoundAt = null;
        this.log.info('cup complete', { cupId: cup.id, champion: e.payload.championId });
      }
    }
    if (cup.runner?.status === TOURNAMENT_STATUS.RUNNING && events.some((e) => e.type === 'tournament:pairing-open')) cup.nextRoundAt = null;
    this.#broadcast(cup);
  }

  #openDuel(cup, { roundIndex, pairingId, participants: [a, b] }) {
    // Someone who forfeited (or a duel that can't start) hands the win over without playing.
    const out = [a, b].filter((u) => cup.forfeited.has(u));
    let walkover = null;
    if (out.length === 1) walkover = out[0] === a ? b : a;
    else if (out.length === 2) walkover = this.#higherSeed(cup, a, b);
    if (!walkover) {
      const matchId = this.matches.startCupMatch({ uids: [a, b], arena: cup.arena, language: cup.language, cup: { id: cup.id, roundIndex } });
      if (matchId) {
        cup.matchOf.set(pairingId, matchId);
        this.#byMatch.set(matchId, { cupId: cup.id, pairingId });
        return;
      }
      walkover = this.matches.matchIdFor(a) ? b : a; // the one stuck elsewhere can't play
    }
    this.#apply(cup, cup.runner.recordResult(pairingId, walkover, this.clock.now()));
  }

  #forfeit(cup, uid) {
    cup.forfeited.add(uid);
    const round = cup.runner.bracket.rounds[cup.runner.currentRound];
    const pairing = round.pairings.find((p) => !p.winner && (p.a === uid || p.b === uid));
    if (!pairing) return; // between rounds: the walkover happens when their next duel opens
    const matchId = cup.matchOf.get(pairing.id);
    if (matchId && this.matches.matchIdFor(uid) === matchId) this.matches.leave(uid, { matchId });
    if (matchId) this.#byMatch.delete(matchId);
    this.#apply(cup, cup.runner.recordResult(pairing.id, pairing.a === uid ? pairing.b : pairing.a, this.clock.now()));
  }

  #knockedOut(cup, uid) {
    if (!cup.runner) return false;
    if (cup.forfeited.has(uid)) return true;
    return cup.runner.bracket.rounds.some((r) => r.pairings.some((p) => p.winner && p.winner !== uid && (p.a === uid || p.b === uid)));
  }

  #higherSeed(cup, a, b) {
    const seed = (u) => cup.runner.bracket.seeds.find((s) => s.id === u)?.seed ?? Infinity;
    if (!b) return a;
    if (!a) return b;
    return seed(a) <= seed(b) ? a : b;
  }

  /** One player stops seeing the cup. A cup nobody sees any more is gone. */
  #close(cup, uid) {
    cup.watchers.delete(uid);
    if (this.#cupOf.get(uid) === cup.id) this.#cupOf.delete(uid);
    this.out.toUser(uid, S.CUP_UPDATE, { cup: null });
    if (cup.watchers.size === 0 && cup.status !== CUP_STATUS.RUNNING) this.#cups.delete(cup.id);
    else this.#broadcast(cup);
  }

  #disband(cup) {
    this.#cups.delete(cup.id);
    for (const m of cup.matchOf.values()) this.#byMatch.delete(m);
    for (const w of cup.watchers) {
      if (this.#cupOf.get(w) === cup.id) this.#cupOf.delete(w);
      this.out.toUser(w, S.CUP_UPDATE, { cup: null });
    }
    return null;
  }

  #broadcast(cup) {
    const now = this.clock.now();
    for (const [u, at] of cup.invites) if (at < now) cup.invites.delete(u);
    const view = this.#view(cup);
    for (const w of cup.watchers) this.out.toUser(w, S.CUP_UPDATE, { cup: view });
  }

  #view(cup) {
    const runner = cup.runner;
    return {
      id: cup.id,
      host: cup.host,
      arena: cup.arena,
      language: cup.language,
      status: cup.status,
      entrants: cup.entrants.map((e) => ({ ...cup.cards.get(e), seed: runner?.bracket.seeds.find((s) => s.id === e)?.seed ?? null })),
      invited: [...cup.invites.keys()],
      forfeited: [...cup.forfeited],
      rounds: runner
        ? runner.bracket.rounds.map((r) => ({
            index: r.index,
            pairings: r.pairings.map((p) => ({ id: p.id, a: p.a, b: p.b, bye: p.bye, winner: p.winner, live: Boolean(cup.matchOf.get(p.id) && !p.winner) })),
          }))
        : [],
      totalRounds: runner ? Math.log2(runner.bracket.size) : null,
      championId: runner?.championId ?? null,
      nextRoundInMs: cup.nextRoundAt === null ? null : Math.max(0, cup.nextRoundAt - this.clock.now()),
    };
  }

  #card(uid) {
    const p = this.profiles.get(uid);
    return { uid, username: p?.username ?? uid, characterId: p?.characterId ?? null, level: p?.level ?? 0, rating: p?.rating ?? null };
  }
}
