// One game. Pure: no sockets, no database, no Date.now(). Every command takes
// `now` and returns a list of events; the gateway turns them into socket emits
// and the services persist the internal ones.
//
// Event shape: { type, to, payload } where `to` is
//   { room: 'match' }   broadcast to everyone in the match
//   { player: uid }     one player only
//   { system: true }    server-internal (snapshots, final summary) — never sent to clients
import {
  PHASES,
  LOBBY_TIMEOUT_MS,
  COUNTDOWN_MS,
  RESUME_COUNTDOWN_MS,
  REVEAL_MS,
  RECONNECT_GRACE_MS,
  ANSWER_GRACE_MS,
  COVER_FACTOR,
  REVIVE,
  MODES,
  teamSizeFor,
  LEAVE_XP_PENALTY,
  LEAVE_RATING_PENALTY,
  topicOf,
  scanRemoves,
  passSeasonAt,
  passXpFor,
} from '@firetech/shared/constants';
import {
  SERVER_EVENTS as S,
  INTERNAL_EVENTS as I,
  ERROR_CODES as ERR,
  ERROR_MESSAGES,
} from '@firetech/shared/events';
import { createMatchPlayer, publicPlayer, byStanding, sideOf } from './MatchPlayer.js';
import { damageForRound, pointsForAnswer } from './scoring.js';
import { ratingDeltas, xpForMatch, coinsForMatch } from './rating.js';
import { pickMvp } from './mvp.js';

const SNAPSHOT_VERSION = 1;
const ROOM = Object.freeze({ room: 'match' });
const SYSTEM = Object.freeze({ system: true });
const toPlayer = (uid) => ({ player: uid });
const event = (type, to, payload = {}) => ({ type, to, payload });
const LIVE_PHASES = new Set([PHASES.LOBBY, PHASES.COUNTDOWN, PHASES.ROUND_ACTIVE, PHASES.ROUND_RESOLVE]);

const average = (xs) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

/** Sides by standing, like byStanding for one player: total score, then total HP, then id. */
function bySideStanding([aId, a], [bId, b]) {
  return sum(b.map((p) => p.score)) - sum(a.map((p) => p.score)) || sum(b.map((p) => p.hp)) - sum(a.map((p) => p.hp)) || (aId < bId ? -1 : aId > bId ? 1 : 0);
}

export class Match {
  /**
   * @param {object} a
   * @param {string} a.id
   * @param {object[]} a.players  { uid, username?, rating?, rankedMatches?, isBot?, bot? }
   * @param {object} a.plan       from buildRoundPlan(), answer keys included
   * @param {boolean} [a.ranked]  ranked matches change rating unless a bot took part
   * @param {boolean} [a.inMatchWindow] XP bonus for playing in an announced window
   * @param {string|null} [a.room] a Custom Room's code: a match for fun, with no XP, coins or rating
   * @param {string|null} [a.showdown] 'YYYY-MM-DD': a Daily Showdown match, on that day's leaderboard
   * @param {{ day, season, colleges: Object<string, string> } | null} [a.war] a College War: which college each team plays for
   */
  constructor({ id, mode = MODES.SOLO, arena, difficulty, ranked = false, inMatchWindow = false, showdown = null, war = null, room = null, players, plan }) {
    if (!id) throw new TypeError('A match needs an id');
    if (!Array.isArray(players) || players.length < 2) throw new TypeError('A match needs at least two players');
    if (!plan?.rounds?.length) throw new TypeError('A match needs a round plan');
    for (const p of players) {
      if (!plan.rounds.every((r) => r.assignments[p.uid])) {
        throw new Error(`Round plan is missing questions for player ${p.uid}`);
      }
    }

    this.id = id;
    this.mode = mode;
    this.arena = arena;
    this.difficulty = difficulty;
    this.ranked = ranked;
    this.inMatchWindow = inMatchWindow;
    this.room = room;
    this.showdown = showdown;
    this.war = war;
    this.plan = plan;
    this.players = new Map(players.map((p) => [p.uid, createMatchPlayer(p)]));

    this.phase = PHASES.CREATED;
    this.roundIndex = 0;
    this.phaseEndsAt = null;
    /** { index, dispatchedAt, deadlineAt, closesAt, answers: { uid: { optionId, receivedAt } } } */
    this.round = null;
    this.history = [];
    this.startedAt = null;
    this.endedAt = null;
  }

  // ---------------------------------------------------------------- queries

  isLive() {
    return LIVE_PHASES.has(this.phase);
  }

  get hasBots() {
    return [...this.players.values()].some((p) => p.isBot);
  }

  /** Rating moves only in ranked matches between humans. */
  get rated() {
    return this.ranked && !this.hasBots;
  }

  /** Server-side question for a player, answer key included. Never send this to a client. */
  questionFor(uid, roundIndex = this.roundIndex) {
    const assignment = this.plan.rounds[roundIndex]?.assignments[uid];
    return assignment ? this.plan.questions[assignment.questionId] : null;
  }

  /**
   * Team chat and voice: who is on `uid`'s team (humans still following the
   * match, `uid` included), and whether a question is open. Null in Solo, for
   * a player who pressed Exit, or once the match is over.
   */
  teamOf(uid) {
    const p = this.players.get(uid);
    if (!p || p.isBot || p.left || !p.team || !this.isLive()) return null;
    const members = this.#watchers().filter((m) => m.team === p.team).map((m) => m.uid);
    return { team: p.team, members, questionOpen: this.phase === PHASES.ROUND_ACTIVE };
  }

  /** Everything a (re)connecting client needs to rebuild its UI from one event. */
  stateFor(uid, now) {
    const p = this.players.get(uid);
    const state = {
      matchId: this.id,
      mode: this.mode,
      arena: this.arena,
      difficulty: this.difficulty,
      ranked: this.ranked,
      phase: this.phase,
      roundIndex: this.roundIndex,
      totalRounds: this.plan.rounds.length,
      serverNow: now,
      phaseEndsAt: this.phaseEndsAt,
      you: p ? { hp: p.hp, score: p.score, streak: p.streak, alive: p.alive, placement: p.placement } : null,
      players: this.#publicPlayers(),
      round: null,
    };
    const reviving = this.phase === PHASES.ROUND_ACTIVE && this.round.revivers.includes(uid);
    if (this.phase === PHASES.ROUND_ACTIVE && (p?.alive || reviving)) {
      state.round = {
        roundIndex: this.roundIndex,
        question: this.#publicQuestion(uid),
        deadlineAt: this.round.deadlineAt,
        damage: damageForRound(this.roundIndex + 1),
        answered: Boolean(this.round.answers[uid]),
        ...(reviving ? { revive: this.#reviveInfo(p) } : {}),
        ...this.#activeAbility(p),
      };
    }
    if (p) state.you.canRevive = this.#canRevive(p);
    if (p?.abilities?.length) state.you.abilities = this.#abilitiesOf(p);
    return state;
  }

  // --------------------------------------------------------------- commands

  /** Players have been told about the match; start waiting for them. */
  open(now) {
    if (this.phase !== PHASES.CREATED) return [];
    this.phase = PHASES.LOBBY;
    this.phaseEndsAt = now + LOBBY_TIMEOUT_MS;
    const events = [this.#snapshotEvent()];
    if (this.#allHumansReady()) events.push(...this.#startCountdown(now, COUNTDOWN_MS));
    return events;
  }

  markReady(uid, now) {
    const p = this.players.get(uid);
    if (!p || p.isBot) return [this.#error(uid, ERR.NOT_A_PARTICIPANT)];
    if (this.phase !== PHASES.LOBBY) return [this.#error(uid, ERR.WRONG_PHASE)];
    p.ready = true;
    p.connected = true;
    p.disconnectedAt = null;
    return this.#allHumansReady() ? this.#startCountdown(now, COUNTDOWN_MS) : [];
  }

  /** Records an answer. Grading waits until the round closes for everyone. */
  submitAnswer(uid, { roundIndex, optionId, clientSentAt }, now) {
    const p = this.players.get(uid);
    if (!p || p.isBot) return [this.#error(uid, ERR.NOT_A_PARTICIPANT)];
    if (this.phase !== PHASES.ROUND_ACTIVE) {
      return [this.#error(uid, roundIndex < this.roundIndex ? ERR.STALE_ROUND : ERR.WRONG_PHASE)];
    }
    if (roundIndex !== this.roundIndex) return [this.#error(uid, ERR.STALE_ROUND)];
    if (!p.alive && (p.left || !this.round.revivers.includes(uid))) return [this.#error(uid, ERR.PLAYER_ELIMINATED)];
    if (this.round.answers[uid]) return [this.#error(uid, ERR.ALREADY_ANSWERED)];
    if (now > this.round.closesAt) return [this.#error(uid, ERR.ROUND_CLOSED)];
    if (!this.questionFor(uid).options.some((o) => o.id === optionId)) {
      return [this.#error(uid, ERR.INVALID_OPTION)];
    }

    // clientSentAt is the client's own clock: never used for scoring, only kept for cheat review.
    this.round.answers[uid] = { optionId, receivedAt: now, clientSentAt: Number.isFinite(clientSentAt) ? clientSentAt : null };
    const events = [
      event(S.ANSWER_ACK, toPlayer(uid), { roundIndex, received: true }),
      event(S.PLAYER_ANSWERED, ROOM, { uid, roundIndex }),
    ];
    if (this.#allAliveAnswered()) events.push(...this.#resolveRound(now));
    return events;
  }

  /**
   * A Knowledge Ability, before answering this round: Scan answers with the two
   * options it removes; Shield and Overclock work when the round is graded.
   */
  useAbility(uid, { roundIndex, ability }, now) {
    const p = this.players.get(uid);
    if (!p || p.isBot) return [this.#error(uid, ERR.NOT_A_PARTICIPANT)];
    if (this.phase !== PHASES.ROUND_ACTIVE || roundIndex !== this.roundIndex) return [this.#error(uid, ERR.STALE_ROUND)];
    if (!p.alive) return [this.#error(uid, ERR.PLAYER_ELIMINATED)];
    if (!p.abilities?.includes(ability)) return [this.#error(uid, ERR.ABILITY_UNAVAILABLE)];
    if (p.usedAbilities.includes(ability)) return [this.#error(uid, ERR.ABILITY_SPENT)];
    if (p.activeAbility?.roundIndex === roundIndex) return [this.#error(uid, ERR.ABILITY_ONE_PER_ROUND)];
    if (this.round.answers[uid] || now > this.round.closesAt) return [this.#error(uid, ERR.ABILITY_NOT_NOW)];
    const active = { roundIndex, id: ability };
    if (ability === 'scan') {
      const q = this.questionFor(uid);
      const order = this.plan.rounds[roundIndex].assignments[uid].optionOrder;
      active.removed = scanRemoves(order, q.correctOptionId);
      if (!active.removed.length) return [this.#error(uid, ERR.ABILITY_NOT_NOW)]; // two options: nothing to remove
    }
    p.usedAbilities.push(ability);
    p.activeAbility = active;
    return [
      event(S.ABILITY_USED, toPlayer(uid), { roundIndex, ability, ...(active.removed ? { removed: active.removed } : {}), abilities: this.#abilitiesOf(p) }),
      event(S.PLAYER_ABILITY, ROOM, { uid, roundIndex, ability }),
    ];
  }

  dropPlayer(uid, now) {
    const p = this.players.get(uid);
    if (!p || p.isBot || !p.connected || !this.isLive()) return [];
    p.connected = false;
    p.disconnectedAt = now;
    if (this.phase === PHASES.LOBBY) p.ready = false;
    return [event(S.PLAYER_CONNECTION, ROOM, { uid, connected: false })];
  }

  rejoinPlayer(uid, now) {
    const p = this.players.get(uid);
    if (!p || p.isBot) return [this.#error(uid, ERR.NOT_A_PARTICIPANT)];
    if (!this.isLive() || p.left) return [this.#error(uid, ERR.MATCH_OVER)];
    if (p.eliminatedReason === 'disconnect') return [this.#error(uid, ERR.GRACE_EXPIRED)];

    p.connected = true;
    p.disconnectedAt = null;
    if (this.phase === PHASES.LOBBY) p.ready = true;
    const events = [
      event(S.MATCH_STATE, toPlayer(uid), this.stateFor(uid, now)),
      event(S.PLAYER_CONNECTION, ROOM, { uid, connected: true }),
    ];
    if (this.phase === PHASES.LOBBY && this.#allHumansReady()) {
      events.push(...this.#startCountdown(now, COUNTDOWN_MS));
    }
    return events;
  }

  /**
   * The player pressed Exit. Still alive: knocked out on the spot, placed last
   * among the players still in, and penalised when the match ends (see #finish).
   * Already knocked out: just stops spectating, no penalty. Either way they get
   * no further events from this match and cannot rejoin it.
   */
  leave(uid, now) {
    const p = this.players.get(uid);
    if (!p || p.isBot) return [this.#error(uid, ERR.NOT_A_PARTICIPANT)];
    if (!this.isLive() || p.left) return [this.#error(uid, ERR.MATCH_OVER)];

    const penalised = p.alive;
    p.left = true;
    p.connected = false;
    p.disconnectedAt = null;
    const events = penalised ? this.#eliminate([p], 'left') : [];
    events.push(
      event(S.MATCH_LEFT, toPlayer(uid), {
        matchId: this.id,
        placement: p.placement, // null in Duo/Squad while the team plays on: it shares the team's result
        totalPlayers: this.players.size,
        penalty: penalised ? { xp: LEAVE_XP_PENALTY, rating: this.rated ? LEAVE_RATING_PENALTY : 0 } : null,
      }),
    );
    // The leaver may have been the last one the lobby or the round was waiting for.
    if (this.phase === PHASES.LOBBY && this.#allHumansReady()) events.push(...this.#startCountdown(now, COUNTDOWN_MS));
    else if (this.phase === PHASES.ROUND_ACTIVE && this.#allAliveAnswered()) events.push(...this.#resolveRound(now));
    else events.push(this.#snapshotEvent());
    return events;
  }

  /** Called by the registry's global loop. The only thing that moves time-based phases. */
  tick(now) {
    if (!this.isLive()) return [];
    if (this.#shouldAbandon(now)) return this.#abandon(now);

    const events = this.#expireDisconnected(now);
    if ((this.phase === PHASES.COUNTDOWN || this.phase === PHASES.ROUND_ACTIVE) && this.#isDecided()) {
      events.push(...this.#finish(now));
      return events;
    }

    switch (this.phase) {
      case PHASES.LOBBY:
        if (now >= this.phaseEndsAt) {
          for (const p of this.#humans()) {
            if (!p.ready && p.connected) {
              p.connected = false;
              p.disconnectedAt = now;
            }
          }
          events.push(...this.#startCountdown(now, COUNTDOWN_MS));
        }
        break;
      case PHASES.COUNTDOWN:
        if (now >= this.phaseEndsAt) events.push(...this.#beginRound(now));
        break;
      case PHASES.ROUND_ACTIVE:
        events.push(...this.#botAnswers(now));
        if (this.#allAliveAnswered() || now >= this.round.closesAt) events.push(...this.#resolveRound(now));
        break;
      case PHASES.ROUND_RESOLVE:
        if (now >= this.phaseEndsAt) {
          if (this.#isDecided() || this.roundIndex + 1 >= this.plan.rounds.length) {
            events.push(...this.#finish(now));
          } else {
            this.roundIndex += 1;
            events.push(...this.#beginRound(now));
          }
        }
        break;
    }
    return events;
  }

  // ------------------------------------------------------------ persistence

  /** JSON-safe resumable state, including answer keys. Server-side storage only. */
  snapshot() {
    return structuredClone({
      v: SNAPSHOT_VERSION,
      id: this.id,
      mode: this.mode,
      arena: this.arena,
      difficulty: this.difficulty,
      ranked: this.ranked,
      inMatchWindow: this.inMatchWindow,
      showdown: this.showdown,
      war: this.war,
      room: this.room,
      phase: this.phase,
      roundIndex: this.roundIndex,
      phaseEndsAt: this.phaseEndsAt,
      players: [...this.players.values()],
      plan: this.plan,
      history: this.history,
      startedAt: this.startedAt,
    });
  }

  /**
   * Rebuilds a match after a restart. The interrupted phase restarts from `now`:
   * an active round is replayed with the same questions after a resume countdown,
   * and every human starts their reconnect grace window.
   */
  static fromSnapshot(snapshot, now) {
    const s = structuredClone(snapshot);
    if (s.v !== SNAPSHOT_VERSION) throw new Error(`Unsupported match snapshot version ${s.v}`);
    const match = new Match({
      id: s.id,
      mode: s.mode,
      arena: s.arena,
      difficulty: s.difficulty,
      ranked: s.ranked,
      inMatchWindow: s.inMatchWindow,
      showdown: s.showdown ?? null,
      war: s.war ?? null,
      room: s.room ?? null,
      players: s.players,
      plan: s.plan,
    });
    match.players = new Map(s.players.map((p) => [p.uid, p]));
    match.roundIndex = s.roundIndex;
    match.history = s.history;
    match.startedAt = s.startedAt;

    switch (s.phase) {
      case PHASES.CREATED:
      case PHASES.LOBBY:
        match.phase = PHASES.LOBBY;
        match.phaseEndsAt = now + LOBBY_TIMEOUT_MS;
        break;
      case PHASES.COUNTDOWN:
      case PHASES.ROUND_ACTIVE:
        match.phase = PHASES.COUNTDOWN;
        match.phaseEndsAt = now + RESUME_COUNTDOWN_MS;
        break;
      case PHASES.ROUND_RESOLVE:
        match.phase = PHASES.ROUND_RESOLVE;
        match.phaseEndsAt = now + REVEAL_MS;
        break;
      default:
        throw new Error(`Cannot rehydrate a match in phase ${s.phase}`);
    }

    for (const p of match.#humans()) {
      p.connected = false;
      p.disconnectedAt = now;
      if (match.phase === PHASES.LOBBY) p.ready = false;
    }
    return match;
  }

  // ---------------------------------------------------------------- private

  #humans() {
    return [...this.players.values()].filter((p) => !p.isBot);
  }

  /** Humans still following the match: everyone who hasn't pressed Exit. */
  #watchers() {
    return this.#humans().filter((p) => !p.left);
  }

  #alive() {
    return [...this.players.values()].filter((p) => p.alive);
  }

  #allHumansReady() {
    return this.#humans().every((p) => p.ready || p.left);
  }

  /** Everyone the round waits for: players still in, and knocked-out ones on a revive round. */
  #answering() {
    const revivers = this.round.revivers.map((uid) => this.players.get(uid)).filter((p) => !p.left);
    return [...this.#alive(), ...revivers];
  }

  #allAliveAnswered() {
    return this.#answering().every((p) => this.round.answers[p.uid]);
  }

  /**
   * Squad revive round: knocked out by the zone (not left, not dropped), the
   * revive not used yet, and a teammate still standing.
   */
  #canRevive(p) {
    if (!REVIVE.MODES.includes(this.mode) || p.alive || p.revived || p.left || p.eliminatedReason !== 'hp') return false;
    if (!p.isBot && !p.connected) return false;
    return [...this.players.values()].some((m) => m !== p && m.alive && sideOf(m) === sideOf(p));
  }

  #reviveInfo(p) {
    return { streak: p.reviveStreak ?? 0, needed: REVIVE.STREAK, hp: REVIVE.HP };
  }

  /** Players by side (team, or the player alone in Solo). */
  #sides() {
    const sides = new Map();
    for (const p of this.players.values()) sides.set(sideOf(p), [...(sides.get(sideOf(p)) ?? []), p]);
    return sides;
  }

  /** One side left standing, or no humans left to play for. */
  #isDecided() {
    const alive = this.#alive();
    if (new Set(alive.map(sideOf)).size <= 1) return true;
    // Only bots left: nothing to play for, unless a human can still revive.
    return this.#humans().length > 0 && alive.every((p) => p.isBot) && !this.#humans().some((p) => this.#canRevive(p));
  }

  #shouldAbandon(now) {
    const aliveHumans = this.#humans().filter((p) => p.alive);
    return (
      aliveHumans.length > 0 &&
      aliveHumans.every((p) => !p.connected && p.disconnectedAt !== null && now - p.disconnectedAt >= RECONNECT_GRACE_MS)
    );
  }

  #error(uid, code) {
    return event(S.ERROR, toPlayer(uid), { code, message: ERROR_MESSAGES[code] });
  }

  /** The abilities a player brought, and which are spent. */
  #abilitiesOf(p) {
    return p.abilities.map((id) => ({ id, used: p.usedAbilities.includes(id) }));
  }

  /** The ability in effect this round, for a round start or a rejoin: { ability, removed? } or nothing. */
  #activeAbility(p) {
    const a = p?.activeAbility;
    if (!a || a.roundIndex !== this.roundIndex) return {};
    return { ability: a.id, ...(a.removed ? { removed: a.removed } : {}) };
  }

  #abilityThisRound(p) {
    return p.activeAbility?.roundIndex === this.roundIndex ? p.activeAbility.id : null;
  }

  #snapshotEvent() {
    return event(I.MATCH_SNAPSHOT, SYSTEM, { matchId: this.id, snapshot: this.snapshot() });
  }

  #publicPlayers() {
    const answers = this.phase === PHASES.ROUND_ACTIVE ? this.round?.answers ?? {} : {};
    return [...this.players.values()].map((p) => publicPlayer(p, Boolean(answers[p.uid])));
  }

  /** The question as a client sees it: shuffled options, no id, no answer key. */
  #publicQuestion(uid) {
    const assignment = this.plan.rounds[this.roundIndex].assignments[uid];
    const q = this.plan.questions[assignment.questionId];
    const text = new Map(q.options.map((o) => [o.id, o.text]));
    return {
      format: q.format ?? 'mcq',
      prompt: q.prompt,
      codeBlock: q.codeBlock ?? null,
      language: q.language ?? null,
      codeLabel: q.codeLabel ?? null, // what the code is when it isn't a playable language, e.g. "SQL"
      options: assignment.optionOrder.map((id) => ({ id, text: text.get(id) })),
    };
  }

  #startCountdown(now, durationMs) {
    this.phase = PHASES.COUNTDOWN;
    this.phaseEndsAt = now + durationMs;
    return [
      event(S.MATCH_COUNTDOWN, ROOM, { startsAt: this.phaseEndsAt, serverNow: now }),
      this.#snapshotEvent(),
    ];
  }

  #beginRound(now) {
    const plan = this.plan.rounds[this.roundIndex];
    this.startedAt ??= now;
    this.phase = PHASES.ROUND_ACTIVE;
    this.round = {
      index: this.roundIndex,
      dispatchedAt: now,
      deadlineAt: now + plan.windowMs,
      closesAt: now + plan.windowMs + ANSWER_GRACE_MS,
      answers: {},
      revivers: [...this.players.values()].filter((p) => this.#canRevive(p)).map((p) => p.uid), // fixed for the round
    };
    this.phaseEndsAt = this.round.closesAt;
    // "In a row": a round sat out (offline) starts the count again.
    for (const p of this.players.values()) if (!p.alive && !this.round.revivers.includes(p.uid)) p.reviveStreak = 0;

    const damage = damageForRound(this.roundIndex + 1);
    const events = [];
    for (const p of this.#humans()) {
      const reviving = this.round.revivers.includes(p.uid);
      if (!p.alive && !reviving) continue;
      events.push(
        event(S.ROUND_START, toPlayer(p.uid), {
          roundIndex: this.roundIndex,
          totalRounds: this.plan.rounds.length,
          difficulty: plan.difficulty,
          damage,
          question: this.#publicQuestion(p.uid),
          deadlineAt: this.round.deadlineAt,
          serverNow: now,
          ...(reviving ? { revive: this.#reviveInfo(p) } : {}),
          ...(p.alive && p.abilities?.length ? { abilities: this.#abilitiesOf(p), ...this.#activeAbility(p) } : {}),
        }),
      );
    }
    events.push(this.#snapshotEvent());
    return events;
  }

  /** Bots answer at their recorded latency, stamped exactly, independent of tick timing. */
  #botAnswers(now) {
    const events = [];
    const cutoff = Math.min(now, this.round.closesAt);
    for (const p of this.#answering()) {
      if (!p.isBot || this.round.answers[p.uid]) continue;
      const perf = p.bot?.performances?.[this.roundIndex];
      if (!perf) continue;
      const answeredAt = this.round.dispatchedAt + perf.latencyMs;
      if (answeredAt > cutoff) continue;
      const q = this.questionFor(p.uid);
      const optionId = perf.correct ? q.correctOptionId : q.options.find((o) => o.id !== q.correctOptionId).id;
      this.round.answers[p.uid] = { optionId, receivedAt: answeredAt };
      events.push(event(S.PLAYER_ANSWERED, ROOM, { uid: p.uid, roundIndex: this.roundIndex }));
    }
    return events;
  }

  /** Grades every answer in one pass, so packet arrival order never decides anything. */
  #resolveRound(now) {
    const round = this.round;
    const plan = this.plan.rounds[this.roundIndex];
    const damage = damageForRound(this.roundIndex + 1);
    const outcomes = new Map();
    const answers = [];

    // Cover: who on each side got it right this round (in Solo a side is one player).
    const isCorrect = (p) => round.answers[p.uid]?.optionId === this.questionFor(p.uid).correctOptionId;
    const rightBySide = new Set(this.#alive().filter(isCorrect).map(sideOf));

    for (const p of this.#alive()) {
      const q = this.questionFor(p.uid);
      const a = round.answers[p.uid];
      const correct = isCorrect(p);
      const covered = !correct && rightBySide.has(sideOf(p)); // a teammate answered right
      const latencyMs = a ? a.receivedAt - round.dispatchedAt : null;
      const ability = this.#abilityThisRound(p);
      let points = 0;
      let damageTaken = 0;
      if (correct) {
        points = pointsForAnswer({
          remainingMs: round.deadlineAt - a.receivedAt,
          windowMs: plan.windowMs,
          streak: p.streak,
        });
        if (ability === 'overclock') points *= 2;
        p.score += points;
        p.streak += 1;
        p.correctCount += 1;
      } else if (ability !== 'shield') {
        damageTaken = Math.min(p.hp, covered ? Math.round(damage * COVER_FACTOR) : damage);
        p.hp -= damageTaken;
        p.streak = 0;
      }
      if (a) p.latencies.push(latencyMs);
      const shielded = !correct && ability === 'shield';
      outcomes.set(p.uid, { correct, points, damage: damageTaken, hp: p.hp, ...(covered ? { covered: true } : {}), ...(ability ? { ability } : {}), ...(shielded ? { shielded: true } : {}) });
      const clientLagMs = a?.clientSentAt != null ? a.receivedAt - a.clientSentAt : null; // see game/cheatSignals.js
      answers.push({ uid: p.uid, isBot: p.isBot, questionId: q.id, optionId: a?.optionId ?? null, correct, latencyMs, ...(ability ? { ability } : {}), ...(p.isBot ? {} : { clientLagMs }) });
    }
    this.history.push({ roundIndex: this.roundIndex, difficulty: plan.difficulty, answers });

    this.phase = PHASES.ROUND_RESOLVE;
    this.phaseEndsAt = now + REVEAL_MS;

    // Revive answers: no points, no damage. Graded after this round's knockouts,
    // so a team that just fell can't be brought back by its last answer.
    const reviveAnswers = [];
    for (const uid of round.revivers) {
      const p = this.players.get(uid);
      if (p.left) continue;
      const q = this.questionFor(uid);
      const a = round.answers[uid];
      const correct = isCorrect(p);
      p.reviveStreak = correct ? (p.reviveStreak ?? 0) + 1 : 0;
      const latencyMs = a ? a.receivedAt - round.dispatchedAt : null;
      const clientLagMs = a?.clientSentAt != null ? a.receivedAt - a.clientSentAt : null;
      reviveAnswers.push({ uid, isBot: p.isBot, questionId: q.id, optionId: a?.optionId ?? null, correct, latencyMs, revive: true, ...(p.isBot ? {} : { clientLagMs }) });
      outcomes.set(uid, { correct, points: 0, damage: 0, hp: p.hp, revive: { streak: p.reviveStreak, needed: REVIVE.STREAK, revived: false } });
    }
    answers.push(...reviveAnswers);

    const dead = this.#alive().filter((p) => p.hp <= 0);
    const eliminationEvents = this.#eliminate(dead, 'hp');
    const revived = [];
    for (const uid of round.revivers) {
      const p = this.players.get(uid);
      if (p.left || p.reviveStreak < REVIVE.STREAK || !this.#canRevive(p)) continue;
      Object.assign(p, { alive: true, revived: true, hp: REVIVE.HP, streak: 0, reviveStreak: 0, placement: null, eliminatedRound: null, eliminatedReason: null });
      outcomes.set(uid, { ...outcomes.get(uid), hp: p.hp, revive: { streak: REVIVE.STREAK, needed: REVIVE.STREAK, revived: true } });
      revived.push(uid);
    }
    const players = this.#publicPlayers();
    const eliminated = dead.map((p) => p.uid);

    const events = [];
    for (const p of this.#watchers()) {
      const payload = { roundIndex: this.roundIndex, players, eliminated, revived };
      const outcome = outcomes.get(p.uid);
      if (outcome) {
        const q = this.questionFor(p.uid);
        payload.correctOptionId = q.correctOptionId;
        payload.explanation = q.explanation ?? null;
        payload.topic = topicOf(q); // for Battle Notes; sent only after answers lock
        if (q.author?.username) payload.author = q.author.username; // a community question's writer
        payload.you = outcome;
      }
      events.push(event(S.ROUND_RESULT, toPlayer(p.uid), payload));
    }
    events.push(...eliminationEvents, this.#snapshotEvent());
    return events;
  }

  /**
   * Knocks players out. A side is placed when its last player falls; sides
   * that fall together are placed among themselves by standing. In Duo and
   * Squad a fallen player whose team plays on has no placement yet: the whole
   * team shares one when it is decided.
   */
  #eliminate(list, reason) {
    if (!list.length) return [];
    const ordered = [...list].sort(byStanding);
    for (const p of ordered) {
      p.alive = false;
      p.eliminatedRound = this.roundIndex;
      p.eliminatedReason = reason;
    }
    const sides = this.#sides();
    const fallen = [...new Set(ordered.map(sideOf))]
      .map((id) => [id, sides.get(id)])
      .filter(([, members]) => members.every((m) => !m.alive))
      .sort(bySideStanding);
    const sidesLeft = new Set(this.#alive().map(sideOf)).size;
    fallen.forEach(([, members], i) => {
      for (const m of members) m.placement = sidesLeft + i + 1;
    });
    return ordered.map((p) =>
      event(S.PLAYER_ELIMINATED, ROOM, { uid: p.uid, placement: p.placement, reason, ...(p.team ? { team: p.team } : {}), ...(this.#canRevive(p) ? { canRevive: true } : {}) }),
    );
  }

  #expireDisconnected(now) {
    const expired = this.#humans().filter(
      (p) => p.alive && !p.connected && p.disconnectedAt !== null && now - p.disconnectedAt >= RECONNECT_GRACE_MS,
    );
    return this.#eliminate(expired, 'disconnect');
  }

  #finish(now) {
    this.phase = PHASES.FINISHED;
    this.endedAt = now;
    this.phaseEndsAt = null;
    this.round = null;

    // The sides still standing, best first; every member shares the side's placement.
    const sides = this.#sides();
    [...new Set(this.#alive().map(sideOf))]
      .map((id) => [id, sides.get(id)])
      .sort(bySideStanding)
      .forEach(([, members], i) => {
        for (const m of members) m.placement = i + 1;
      });
    // XP and coins read a team placement as the best seat that team covers, so
    // 2nd of 4 duos earns like 3rd of 8 in Solo.
    const teamSize = teamSizeFor(this.mode) ?? 1;
    const seat = (placement) => (placement - 1) * teamSize + 1;

    const all = [...this.players.values()];
    const rated = this.rated;
    const deltas = rated
      ? ratingDeltas(all.map(({ uid, rating, placement, rankedMatches }) => ({ uid, rating, placement, rankedMatches })))
      : new Map();

    const results = all
      .map((p) => {
        const quit = p.eliminatedReason === 'left'; // left while still alive
        const xp = p.isBot || this.room
          ? 0 // bots, and Custom Rooms: no rewards and no leave penalty
          : quit
            ? -LEAVE_XP_PENALTY
            : xpForMatch({
                correct: p.correctCount,
                placement: seat(p.placement),
                vsBots: this.hasBots,
                inMatchWindow: this.inMatchWindow,
              });
        const ratingDelta = (deltas.get(p.uid) ?? 0) - (quit && rated ? LEAVE_RATING_PENALTY : 0);
        return {
          uid: p.uid,
          isBot: p.isBot,
          team: p.team ?? null,
          placement: p.placement,
          score: p.score,
          hpLeft: p.hp,
          correct: p.correctCount,
          avgLatencyMs: average(p.latencies),
          ratingBefore: p.rating,
          ratingAfter: p.rating + ratingDelta,
          xp,
          coins: p.isBot || quit || this.room ? 0 : coinsForMatch({ xp, placement: seat(p.placement) }),
          left: p.left,
        };
      })
      .sort((a, b) => a.placement - b.placement);

    const placements = results.map((r) => ({
      uid: r.uid,
      username: this.players.get(r.uid).username,
      isBot: r.isBot,
      team: r.team,
      placement: r.placement,
      score: r.score,
      hp: r.hpLeft,
      // The scoreboard: each player's look, right answers and speed.
      characterId: this.players.get(r.uid).characterId ?? null,
      correct: r.correct,
      avgLatencyMs: r.avgLatencyMs,
    }));
    // The MVP card: who, how they played, and their look (their equipped emote plays on it).
    const best = pickMvp(results.map((r) => ({ ...r, quit: this.players.get(r.uid).eliminatedReason === 'left' })));
    const bestPlayer = best ? this.players.get(best.uid) : null;
    const mvp = best
      ? { uid: best.uid, username: bestPlayer.username, isBot: best.isBot, team: best.team, characterId: bestPlayer.characterId, outfit: bestPlayer.outfit ?? null, score: best.score, correct: best.correct, avgLatencyMs: best.avgLatencyMs, placement: best.placement }
      : null;
    const ratingChanges = Object.fromEntries(results.filter((r) => deltas.has(r.uid)).map((r) => [r.uid, r.ratingAfter - r.ratingBefore]));

    const events = this.#watchers().map((p) => {
      const r = results.find((x) => x.uid === p.uid);
      return event(S.MATCH_END, toPlayer(p.uid), {
        void: false,
        placements,
        ratingDeltas: ratingChanges,
        mvp,
        you: {
          placement: r.placement,
          xp: r.xp,
          coins: r.coins,
          // Tech Pass XP (services/passService.js adds the same): none in a Custom Room, after leaving, or between seasons
          passXp: this.room || r.left || !passSeasonAt(now) ? 0 : passXpFor({ placement: r.placement, correct: r.correct }),
          ratingBefore: r.ratingBefore,
          ratingAfter: r.ratingAfter,
        },
        badges: [],
      });
    });
    events.push(event(I.MATCH_FINISHED, SYSTEM, { summary: { ...this.#summary(now, { rated, isVoid: false, results }), mvp: best && !best.isBot ? best.uid : null } }));
    return events;
  }

  #abandon(now) {
    this.phase = PHASES.ABANDONED;
    this.endedAt = now;
    this.phaseEndsAt = null;
    this.round = null;
    const results = [...this.players.values()].map((p) => ({
      uid: p.uid,
      isBot: p.isBot,
      placement: p.placement,
      score: p.score,
      hpLeft: p.hp,
      correct: p.correctCount,
      avgLatencyMs: average(p.latencies),
      ratingBefore: p.rating,
      ratingAfter: p.rating,
      xp: 0,
      coins: 0,
    }));
    return [
      event(S.MATCH_END, ROOM, { void: true, placements: [], ratingDeltas: {} }),
      event(I.MATCH_FINISHED, SYSTEM, { summary: this.#summary(now, { rated: false, isVoid: true, results }) }),
    ];
  }

  /** The single document written to `matches` when the game ends. */
  #summary(now, { rated, isVoid, results }) {
    return {
      matchId: this.id,
      mode: this.mode,
      arena: this.arena,
      difficulty: this.difficulty,
      ranked: this.ranked,
      ...(this.showdown ? { showdown: this.showdown } : {}),
      ...(this.war ? { war: structuredClone(this.war) } : {}),
      ...(this.room ? { room: this.room, custom: true } : {}),
      rated,
      void: isVoid,
      startedAt: this.startedAt,
      endedAt: now,
      players: results,
      rounds: structuredClone(this.history),
    };
  }
}
