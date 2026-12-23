// Daily Showdown: one match a day for everyone, at a fixed time
// (shared/constants/showdown.js). Players join in the ten minutes before the
// start; at the start everyone who joined and is free is split into lobbies of
// eight (bots fill the empty seats), and every lobby plays the same questions,
// chosen once for the day. All lobbies feed one daily leaderboard, and playing
// keeps your streak going.
//
// Who joined lives in memory, like parties: a restart before the start means
// joining again. Results don't: they are read back from the saved matches.
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { SHOWDOWN, SHOWDOWN_PHASES as P, showdownAt, matchFormatFor, topicOf, topicUnlocked } from '@firetech/shared/constants';
import { buildRoundPlan } from '../game/RoundPlanner.js';
import { shuffle } from '../game/random.js';

/** Best first: score, then right answers, then speed, then who finished first. */
export function byStanding(a, b) {
  return (
    b.score - a.score ||
    b.correct - a.correct ||
    (a.avgLatencyMs ?? Number.MAX_SAFE_INTEGER) - (b.avgLatencyMs ?? Number.MAX_SAFE_INTEGER) ||
    a.endedAt - b.endedAt ||
    (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0)
  );
}

/** `uids` in `ceil(n / size)` lobbies whose sizes differ by at most one (9 players: 5 and 4, not 8 and 1). */
export function splitIntoLobbies(uids, size) {
  const n = Math.ceil(uids.length / size);
  const lobbies = Array.from({ length: n }, () => []);
  uids.forEach((uid, i) => lobbies[i % n].push(uid));
  return lobbies;
}

export class ShowdownService {
  /** The day `#joined` and `#missed` belong to. */
  #day = null;
  #joined = new Set();
  /** Joined, but busy or offline at the start. */
  #missed = new Set();
  /** Got a lobby at the start of `#day`. */
  #playing = new Set();
  /** The last day whose lobbies were started: one start a day. */
  #startedDay = null;
  /** day → Map(uid → row); `sorted` is cached until a row changes. Today's and the last one only. */
  #boards = new Map();
  #loading = new Set();
  /** Players whose own entry changed since the last tick. */
  #dirty = new Set();
  #lastStatusKey = '';

  /**
   * @param {object} a
   * @param {import('./matchService.js').MatchService} a.matches
   * @param {import('./profileStore.js').ProfileStore} a.profiles
   * @param {{ showdownResults?(day: string): Promise<object[]> }} a.persistence
   * @param {import('./questionBank.js').QuestionBank} a.questionBank
   * @param {object} a.out
   * @param {{ now(): number }} a.clock
   * @param {() => number} a.rng
   * @param {(uid: string) => boolean} [a.online] has an open tab
   * @param {(uid: string) => boolean} [a.busy] in a cup, placement test or practice
   * @param {number} [a.startUtcMinutes] moves the start (local testing)
   * @param {object} a.log
   */
  constructor({ matches, profiles, persistence, questionBank, out, clock, rng, online = () => true, busy = () => false, startUtcMinutes, log }) {
    Object.assign(this, { matches, profiles, persistence, questionBank, out, clock, rng, online, busy, log });
    this.startUtcMinutes = startUtcMinutes ?? SHOWDOWN.START_UTC_MINUTES;
  }

  // ------------------------------------------------------------ commands

  connected(uid) {
    const s = this.#schedule();
    this.out.toUser(uid, S.SHOWDOWN_STATUS, this.#status(s));
    this.out.toUser(uid, S.SHOWDOWN_ENTRY, this.#entry(uid, s));
    this.#ensureBoard(this.#boardDay(s));
  }

  join(uid) {
    const s = this.#schedule();
    if (s.phase === P.UPCOMING) return ERR.SHOWDOWN_NOT_OPEN;
    if (s.phase === P.LIVE) return ERR.SHOWDOWN_STARTED;
    if (!this.questionBank.supports(SHOWDOWN.ARENA, SHOWDOWN.TIER)) return ERR.ARENA_UNAVAILABLE;
    this.#joined.add(uid);
    this.out.toUser(uid, S.SHOWDOWN_ENTRY, this.#entry(uid, s));
    return null;
  }

  leave(uid) {
    const s = this.#schedule();
    if (!this.#joined.has(uid)) return ERR.NOT_IN_SHOWDOWN;
    if (s.phase === P.LIVE) return ERR.SHOWDOWN_STARTED;
    this.#joined.delete(uid);
    this.out.toUser(uid, S.SHOWDOWN_ENTRY, this.#entry(uid, s));
    return null;
  }

  /** A deleted account: off today's list, without a word. */
  forget(uid) {
    this.#joined.delete(uid);
    this.#dirty.delete(uid);
  }

  // ---------------------------------------------------------- game hooks

  /** Every finished match passes by; a Showdown lobby's humans go on the day's board. */
  matchFinished(summary) {
    if (!summary.showdown || summary.void) return;
    const board = this.#board(summary.showdown);
    for (const p of summary.players) {
      if (p.isBot) continue;
      const profile = this.profiles.get(p.uid);
      board.rows.set(p.uid, {
        uid: p.uid,
        username: profile?.username ?? 'Player',
        characterId: profile?.characterId ?? null,
        score: p.score,
        correct: p.correct,
        avgLatencyMs: p.avgLatencyMs ?? null,
        endedAt: Number(summary.endedAt),
      });
    }
    board.sorted = null;
    for (const uid of board.rows.keys()) this.#dirty.add(uid); // everyone's position may have moved
  }

  /** Called on the matchmaking tick: starts the day's lobbies on time and tells screens what changed. */
  tick() {
    const s = this.#schedule();
    if (s.phase === P.LIVE && this.#startedDay !== s.day) {
      this.#startedDay = s.day;
      this.#start(s);
    }
    this.#ensureBoard(this.#boardDay(s));
    const status = this.#status(s);
    const { startsInMs, joinOpensInMs, endsInMs, ...rest } = status; // the client counts these down itself
    const key = JSON.stringify(rest);
    if (key !== this.#lastStatusKey) {
      this.#lastStatusKey = key;
      this.out.toEveryone(S.SHOWDOWN_STATUS, status);
    }
    for (const uid of this.#dirty) if (this.online(uid)) this.out.toUser(uid, S.SHOWDOWN_ENTRY, this.#entry(uid, s));
    this.#dirty.clear();
  }

  // ------------------------------------------------------------- private

  /** The schedule now; a new day clears yesterday's sign-ups and old boards. */
  #schedule() {
    const s = showdownAt(this.clock.now(), this.startUtcMinutes);
    if (s.day !== this.#day) {
      this.#day = s.day;
      this.#joined.clear();
      this.#missed.clear();
      this.#playing.clear();
      for (const day of this.#boards.keys()) if (day !== s.day && day !== s.previousDay) this.#boards.delete(day);
    }
    return s;
  }

  #start(s) {
    const free = [];
    for (const uid of this.#joined) {
      if (this.online(uid) && !this.busy(uid) && !this.matches.matchIdFor(uid)) free.push(uid);
      else this.#missed.add(uid);
      this.#dirty.add(uid);
    }
    if (!free.length) return;
    let plan;
    try {
      plan = this.#plan();
    } catch (err) {
      this.log.error('showdown plan failed', { day: s.day, err });
      for (const uid of free) this.#missed.add(uid);
      return;
    }
    let lobbies = 0;
    for (const uids of splitIntoLobbies(shuffle(free, this.rng), SHOWDOWN.LOBBY_SIZE)) {
      let matchId = null;
      try {
        matchId = this.matches.startShowdownMatch({ uids, plan, day: s.day, arena: SHOWDOWN.ARENA, tier: SHOWDOWN.TIER, lobbySize: SHOWDOWN.LOBBY_SIZE });
      } catch (err) {
        this.log.error('showdown lobby failed', { day: s.day, err });
      }
      if (matchId) lobbies += 1;
      for (const uid of uids) (matchId ? this.#playing : this.#missed).add(uid);
    }
    this.log.info('showdown started', { day: s.day, players: this.#playing.size, lobbies, missed: this.#missed.size });
  }

  /** The day's questions: language-free, from chapters a new player has open, ramping like the Learner tier. */
  #plan() {
    const pool = this.questionBank.pool(SHOWDOWN.ARENA).filter((q) => q.language == null && topicUnlocked(q.arena, topicOf(q), SHOWDOWN.CHAPTER_LEVEL));
    return buildRoundPlan({ pool, playerIds: ['showdown'], format: matchFormatFor(SHOWDOWN.TIER), rng: this.rng });
  }

  /** The board on show: today's once it has started, otherwise the last one. */
  #boardDay(s) {
    return s.phase === P.LIVE ? s.day : s.previousDay;
  }

  #board(day) {
    if (!this.#boards.has(day)) this.#boards.set(day, { rows: new Map(), sorted: null });
    return this.#boards.get(day);
  }

  #sorted(day) {
    const board = this.#boards.get(day);
    if (!board) return [];
    board.sorted ??= [...board.rows.values()].sort(byStanding);
    return board.sorted;
  }

  /** After a restart: a day's results, read back once from the saved matches. */
  #ensureBoard(day) {
    if (this.#boards.has(day) || this.#loading.has(day)) return;
    if (!this.persistence.showdownResults) return void this.#board(day);
    this.#loading.add(day);
    this.persistence
      .showdownResults(day)
      .then(async (rows) => {
        const cards = rows.length ? await this.profiles.cards(rows.map((r) => r.uid)) : new Map();
        const board = this.#board(day);
        for (const r of rows) {
          if (board.rows.has(r.uid)) continue; // a match that finished while this loaded is fresher
          const card = cards.get(r.uid);
          board.rows.set(r.uid, { ...r, username: card?.username ?? 'Player', characterId: card?.characterId ?? null });
        }
        board.sorted = null;
      })
      .catch((err) => {
        this.log.error('could not load showdown results', { day, err });
        this.#board(day); // shown empty rather than asked for again every tick
      })
      .finally(() => this.#loading.delete(day));
  }

  #status(s) {
    const now = this.clock.now();
    const boardDay = this.#boardDay(s);
    const sorted = this.#sorted(boardDay);
    return {
      day: s.day,
      phase: s.phase,
      // Durations, not times: the client's clock may not agree with ours.
      startsInMs: Math.max(0, s.startsAt - now),
      joinOpensInMs: Math.max(0, s.joinOpensAt - now),
      endsInMs: Math.max(0, s.endsAt - now),
      players: s.phase === P.LIVE ? this.#playing.size : this.#joined.size,
      board: {
        day: boardDay,
        total: sorted.length,
        entries: sorted.slice(0, SHOWDOWN.BOARD_SIZE).map((r, i) => ({ position: i + 1, uid: r.uid, username: r.username, characterId: r.characterId, score: r.score, correct: r.correct })),
      },
    };
  }

  #entry(uid, s) {
    const boardDay = this.#boardDay(s);
    const sorted = this.#sorted(boardDay);
    const i = sorted.findIndex((r) => r.uid === uid);
    return {
      day: s.day,
      joined: this.#joined.has(uid),
      playing: this.#playing.has(uid) && i < 0,
      missed: this.#missed.has(uid),
      result: i < 0 ? null : { day: boardDay, position: i + 1, of: sorted.length, score: sorted[i].score, correct: sorted[i].correct },
    };
  }
}
