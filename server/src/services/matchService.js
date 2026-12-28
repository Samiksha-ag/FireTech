// Application layer for live play: queues → round plan → bots → Match, and the
// loops that drive them. Knows nothing about sockets; it talks to clients only
// through the `out` port (realtime/emitters.js) and to storage only through
// `persistence` and `profiles`.
import { randomUUID } from 'node:crypto';
import { MODES, RANKED_MODES, teamSizeFor, RANKED_MIN_LEVEL, CHARACTERS, LEARNING_TIERS, MATCHMAKING, characterById, matchFormatFor, tierForLevel, topicOf, topicUnlocked, learningLevel, nextStreak, WAR_MODE, abilitiesAllowed, unlockedAbilities, LOADOUT_SIZE, cleanOutfit, lobbySizeFor, chapterByKey, TOPIC_MIN_QUESTIONS, enoughQuestions, fixedDifficultyFormat } from '@firetech/shared/constants';
import { SERVER_EVENTS as S, INTERNAL_EVENTS as I, ERROR_CODES as ERR } from '@firetech/shared/events';
import { Match } from '../game/Match.js';
import { MatchRegistry } from '../game/MatchRegistry.js';
import { buildRoundPlan, planForPlayers } from '../game/RoundPlanner.js';
import { cheatSignals } from '../game/cheatSignals.js';
import { createBotPlayer } from '../game/bots/BotDirector.js';
import { MatchmakingQueue } from '../matchmaking/MatchmakingQueue.js';
import { createTicket } from '../matchmaking/Ticket.js';
import { assignTeams } from '../matchmaking/teams.js';

// One queue per mode, arena and ranked. Everyone in a match answers the same
// question each round, so tier and language are matched inside the queue: the
// same ones first, then nearby tiers and mixed languages as the wait grows
// (MatchmakingQueue). Worldwide, with few players online, that finds humans
// where strict queues would find only bots.
// A topic match (one chapter of the arena) or a picked level (Easy, Medium, Hard)
// has its own queue: players there all chose it.
const queueKey = ({ mode, arena, ranked, topic = null, difficulty = null }) => `${mode}:${arena}:${topic ?? 'mix'}:${difficulty ?? 'auto'}:${ranked ? 'ranked' : 'casual'}`;

/**
 * Players who chose different languages share no code: concept and language-free
 * questions only. A topic often has too few of those for a match; then its code
 * questions stay in too.
 */
function languageFree(pool, topic) {
  const free = pool.filter((q) => q.language == null);
  return topic && free.length < TOPIC_MIN_QUESTIONS ? pool : free;
}

/** Waits between attempts of a failed database write: about a minute in total. */
export const WRITE_RETRY_DELAYS_MS = Object.freeze([1_000, 5_000, 15_000, 40_000]);

export class MatchService {
  #registry = new MatchRegistry();
  /** key → { queue, mode, arena, topic, difficulty, ranked } */
  #queues = new Map();
  /** uid → { key, ticketId } */
  #queued = new Map();
  /** matchId → promise chain, so a match's writes land in order */
  #writes = new Map();

  /**
   * @param {object} a
   * @param {{ now(): number }} a.clock
   * @param {() => number} a.rng
   * @param {import('./questionBank.js').QuestionBank} a.questionBank
   * @param {import('./profileStore.js').ProfileStore} a.profiles
   * @param {object} a.persistence see persistence.js
   * @param {ReturnType<import('../realtime/emitters.js').createEmitters>} a.out
   * @param {object} a.log
   * @param {object} [a.matchmakingConfig] overrides for MATCHMAKING constants
   * @param {number[]} [a.writeRetryDelaysMs] waits between attempts when a database write fails
   * @param {(ms: number) => Promise<void>} [a.sleep]
   * @param {(uid: string) => void} [a.onPresence] a player entered or left a match (friends see it)
   * @param {(uid: string) => { leader: string, members: string[] } | null} [a.partyOf] the player's party
   */
  constructor({
    clock,
    rng,
    questionBank,
    profiles,
    persistence,
    out,
    log,
    matchmakingConfig = {},
    writeRetryDelaysMs = WRITE_RETRY_DELAYS_MS,
    sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
    onPresence = () => {},
    partyOf = () => null,
    inCup = () => false, // a player entered in a Friends Cup plays its duels, not the queue
    inPlacement = () => false, // a placement test is running: finish or quit it first
    inPractice = () => false, // a practice session is running: finish or stop it first
    onMatchFinished = () => {}, // after the summary is applied (cups read the winner here)
    cheatFlags = null, // CheatFlagRepo: when set, suspicious answer patterns are saved for `npm run cheat-log`
  }) {
    Object.assign(this, { clock, rng, questionBank, profiles, persistence, out, log, matchmakingConfig, writeRetryDelaysMs, sleep, onPresence, partyOf, cheatFlags, inCup, inPlacement, inPractice, onMatchFinished });
  }

  // ------------------------------------------------------------ lifecycle

  /** Rebuilds matches that were live when the process stopped. Clients rejoin on their own. */
  async rehydrate() {
    const now = this.clock.now();
    for (const snapshot of await this.persistence.loadLiveSnapshots()) {
      try {
        this.#registry.add(Match.fromSnapshot(snapshot, now));
      } catch (err) {
        this.log.error('could not rehydrate match', { matchId: snapshot?.id, err });
      }
    }
    return this.#registry.size;
  }

  /** Every write queued so far has settled. For shutdown and tests. */
  async flush() {
    await Promise.all([...this.#writes.values()]);
  }

  // -------------------------------------------------------------- queries

  matchIdFor(uid) {
    return this.#registry.matchIdForPlayer(uid);
  }

  /** A live match's human players and whether it is a Custom Room match, or null when there is no such live match (likes). */
  humansIn(matchId) {
    const match = this.#registry.get(matchId);
    if (!match) return null;
    return { humans: [...match.players.values()].filter((p) => !p.isBot).map((p) => p.uid), custom: Boolean(match.room) };
  }

  /** For chat and voice: `uid`'s team in their live match, or null (see Match.teamOf). */
  teamOf(uid) {
    const matchId = this.matchIdFor(uid);
    const team = matchId ? this.#registry.get(matchId)?.teamOf(uid) : null;
    return team ? { matchId, ...team } : null;
  }

  isQueued(uid) {
    return this.#queued.has(uid);
  }

  get liveMatches() {
    return this.#registry.size;
  }

  /** Players searching right now (party members included). */
  get searching() {
    return this.#queued.size;
  }

  /** Humans in a live match right now. */
  get inMatch() {
    return this.#registry.players;
  }

  // ------------------------------------------------------------- commands
  // Each returns an error code for the caller to send back, or null.

  /** Async half of connecting: fills the profile cache from the database. */
  /** Resolves to false when the account is gone. */
  async loadPlayer(identity) {
    return (await this.profiles.load?.(identity)) !== false;
  }

  connected(identity) {
    this.profiles.ensure(identity);
    this.#sendProfile(identity.uid);
    this.out.toUser(identity.uid, S.ARENAS_STATUS, { arenas: this.questionBank.openArenas() });
    return this.matchIdFor(identity.uid);
  }

  /** Queues the player, or their whole party if they lead one (one indivisible ticket). */
  joinQueue(uid, { mode, arena, ranked, characterId, language = null, topic = null, difficulty = null }) {
    const teamSize = teamSizeFor(mode);
    if (!teamSize) return ERR.MODE_UNAVAILABLE;
    if (ranked && !RANKED_MODES.includes(mode)) return ERR.RANKED_SOLO_ONLY;
    if ((topic || difficulty) && ranked) return ERR.TOPIC_UNRANKED;
    if (topic && !this.questionBank.topics(arena).some((t) => t.key === topic)) return ERR.TOPIC_UNAVAILABLE;
    if (difficulty && !enoughQuestions(this.questionBank.counts(arena, topic), difficulty)) return ERR.TOPIC_UNAVAILABLE;
    const party = this.partyOf(uid);
    if (party && party.leader !== uid) return ERR.PARTY_LEADER_ONLY;
    const members = (party?.members ?? [uid]).map((m) => this.profiles.get(m)).filter(Boolean);
    if (teamSize > 1 && members.length > teamSize) return ERR.PARTY_TOO_BIG; // a party is one team, never split
    if (party?.notReady?.length) return ERR.PARTY_NOT_READY;
    const profile = this.profiles.get(uid);
    // The level decides the questions, not a menu. In a party the newest player
    // sets the tier, so nobody meets questions beyond their own path.
    const tier = tierForLevel(Math.min(...members.map((m) => learningLevel(m.level, m.placements, arena)))).id;
    if (!topic && !difficulty && !this.questionBank.supports(arena, tier)) return ERR.ARENA_UNAVAILABLE;
    if (language && !this.questionBank.languages(arena).includes(language)) return ERR.LANGUAGE_UNAVAILABLE;
    for (const m of members) {
      if (this.inCup(m.uid)) return m.uid === uid ? ERR.IN_CUP : ERR.PLAYER_BUSY;
      if (this.inPlacement(m.uid)) return m.uid === uid ? ERR.IN_PLACEMENT : ERR.PLAYER_BUSY;
      if (this.inPractice(m.uid)) return m.uid === uid ? ERR.IN_PRACTICE : ERR.PLAYER_BUSY;
      if (this.matchIdFor(m.uid)) return m.uid === uid ? ERR.ALREADY_IN_MATCH : ERR.PLAYER_BUSY;
      if (this.#queued.has(m.uid)) return m.uid === uid ? ERR.ALREADY_QUEUED : ERR.PLAYER_BUSY;
    }
    if (ranked && members.some((m) => m.level < RANKED_MIN_LEVEL)) return ERR.LEVEL_TOO_LOW;
    if (characterId) {
      if (characterById(characterId).unlockLevel > profile.level) return ERR.CHARACTER_LOCKED;
      this.profiles.setCharacter(uid, characterId);
    }

    const now = this.clock.now();
    const key = queueKey({ mode, arena, ranked, topic, difficulty });
    if (!this.#queues.has(key)) {
      this.#queues.set(key, {
        queue: new MatchmakingQueue({
          key,
          config: { TARGET_PLAYERS: lobbySizeFor(mode), ...(ranked ? { TIER_REACH_MAX: MATCHMAKING.RANKED_TIER_REACH_MAX } : {}), ...this.matchmakingConfig },
          teamSize,
        }),
        mode,
        arena,
        topic,
        difficulty,
        ranked,
      });
    }
    const { queue } = this.#queues.get(key);
    const ticket = createTicket({
      id: randomUUID(),
      members: members.map((m) => ({ uid: m.uid, rating: m.rating, blocked: m.blocked })),
      tier: LEARNING_TIERS.findIndex((t) => t.id === tier),
      language,
      joinedAt: now,
    });
    queue.enqueue(ticket);
    const status = queue.status(ticket.id, now);
    for (const m of members) {
      this.#queued.set(m.uid, { key, ticketId: ticket.id });
      this.out.toUser(m.uid, S.QUEUE_STATUS, status); // party members' screens switch to "Searching" too
    }
    return null;
  }

  /** The player cancelled. A party searches as one, so everyone else in it is told. */
  leaveQueue(uid) {
    return this.#cancel(uid, { tellSelf: false });
  }

  /** The search ended for a reason other than the player's own Cancel (their party changed): tell everyone. */
  cancelSearch(uid) {
    return this.#cancel(uid, { tellSelf: true });
  }

  #cancel(uid, { tellSelf }) {
    const entry = this.#queued.get(uid);
    if (!entry) return ERR.NOT_QUEUED;
    this.#queues.get(entry.key).queue.removePlayer(uid);
    const by = this.profiles.get(uid)?.username ?? null;
    for (const [m, e] of this.#queued) {
      if (e.ticketId !== entry.ticketId) continue;
      this.#queued.delete(m);
      if (m !== uid || tellSelf) this.out.toUser(m, S.QUEUE_CANCELLED, { by: tellSelf ? null : by });
    }
    return null;
  }

  ready(uid, { matchId }) {
    const match = this.#ownMatch(uid, matchId);
    if (typeof match === 'string') return match;
    this.#dispatch(match.id, match.markReady(uid, this.clock.now()));
    return null;
  }

  submitAnswer(uid, { matchId, roundIndex, optionId, clientSentAt }) {
    const match = this.#ownMatch(uid, matchId);
    if (typeof match === 'string') return match;
    this.#dispatch(match.id, match.submitAnswer(uid, { roundIndex, optionId, clientSentAt }, this.clock.now()));
    return null;
  }

  useAbility(uid, { matchId, roundIndex, ability }) {
    const match = this.#ownMatch(uid, matchId);
    if (typeof match === 'string') return match;
    this.#dispatch(match.id, match.useAbility(uid, { roundIndex, ability }, this.clock.now()));
    return null;
  }

  rejoin(uid, { matchId }) {
    const match = this.#ownMatch(uid, matchId);
    if (typeof match === 'string') return match;
    this.out.joinMatch(uid, match.id);
    this.#dispatch(match.id, match.rejoinPlayer(uid, this.clock.now()));
    return null;
  }

  /** Exit button. The match plays on without them; they are free to queue again. */
  leave(uid, { matchId }) {
    const match = this.#ownMatch(uid, matchId);
    if (typeof match === 'string') return match;
    const events = match.leave(uid, this.clock.now());
    if (match.players.get(uid)?.left) {
      this.#registry.release(uid, match.id);
      this.out.leaveMatch(uid, match.id);
      this.log.info('player left match', { matchId: match.id, uid });
    }
    this.#dispatch(match.id, events);
    this.onPresence(uid);
    return null;
  }

  /** The player's last open socket closed. */
  disconnected(uid) {
    if (this.#queued.has(uid)) this.leaveQueue(uid);
    const matchId = this.matchIdFor(uid);
    if (matchId) this.#dispatch(matchId, this.#registry.get(matchId).dropPlayer(uid, this.clock.now()));
  }

  // ---------------------------------------------------------------- loops

  /** Every ENGINE_TICK_MS. */
  tickMatches() {
    for (const { matchId, events } of this.#registry.tick(this.clock.now())) this.#dispatch(matchId, events);
  }

  /** Every MATCHMAKING.TICK_MS. */
  tickQueues() {
    const now = this.clock.now();
    for (const meta of this.#queues.values()) {
      for (const formed of meta.queue.tryForm(now)) {
        try {
          this.#formMatch(meta, formed, now);
        } catch (err) {
          this.log.error('match formation failed', { queue: meta.queue.key, err });
          for (const t of formed.tickets) {
            for (const m of t.members) {
              this.#queued.delete(m.uid);
              this.out.toUser(m.uid, S.ERROR, { code: ERR.INTERNAL, message: 'Could not start the match.' });
            }
          }
        }
      }
    }
    for (const [uid, { key, ticketId }] of this.#queued) {
      const status = this.#queues.get(key).queue.status(ticketId, now);
      if (status) this.out.toUser(uid, S.QUEUE_STATUS, status);
    }
  }

  // -------------------------------------------------------------- private

  #sendProfile(uid) {
    const view = this.profiles.view(uid);
    if (view) this.out.toUser(uid, S.PROFILE_UPDATE, view);
  }

  #ownMatch(uid, matchId) {
    const current = this.matchIdFor(uid);
    if (!current) return ERR.MATCH_OVER;
    if (current !== matchId) return ERR.NOT_A_PARTICIPANT;
    return this.#registry.get(current);
  }

  /**
   * A Friends Cup duel: these players, no queue, no bots, casual. The newer
   * player's level sets the tier, as in a party. Resolves to the match id, or
   * null if someone is already in another match.
   */
  startCupMatch({ uids, arena, language = null, cup }) {
    const now = this.clock.now();
    const players = uids.map((u) => this.profiles.get(u));
    if (players.some((p) => !p || this.matchIdFor(p.uid))) return null;
    for (const p of players) if (this.#queued.has(p.uid)) this.leaveQueue(p.uid);
    let tierIndex = LEARNING_TIERS.findIndex((t) => t.id === tierForLevel(Math.min(...players.map((p) => learningLevel(p.level, p.placements, arena)))).id);
    while (tierIndex > 0 && !this.questionBank.supports(arena, LEARNING_TIERS[tierIndex].id)) tierIndex--;
    const lang = language && this.questionBank.languages(arena).includes(language) ? language : null;
    const tickets = players.map((p) => ({ members: [{ uid: p.uid }], size: 1 }));
    const match = this.#formMatch({ mode: MODES.SOLO, arena, ranked: false }, { tickets, bots: 0, tier: tierIndex, language: lang, cup }, now);
    return match.id;
  }

  /**
   * One Daily Showdown lobby: these players plus bots up to a full lobby, on
   * the day's shared plan (same questions in every lobby), casual, with the
   * match-window XP bonus. Resolves to the match id, or null if someone is
   * already in another match.
   */
  startShowdownMatch({ uids, plan, day, arena, tier, lobbySize }) {
    const now = this.clock.now();
    const players = uids.map((u) => this.profiles.get(u));
    if (!players.length || players.some((p) => !p || this.matchIdFor(p.uid))) return null;
    for (const p of players) if (this.#queued.has(p.uid)) this.cancelSearch(p.uid);
    const tickets = players.map((p) => ({ members: [{ uid: p.uid }], size: 1 }));
    const tierIndex = LEARNING_TIERS.findIndex((t) => t.id === tier);
    const bots = Math.max(lobbySize - players.length, players.length < 2 ? 1 : 0);
    return this.#formMatch({ mode: MODES.SOLO, arena, ranked: false }, { tickets, bots, tier: tierIndex, language: null, fixedPlan: plan, showdown: day }, now).id;
  }

  /**
   * One College War match: two teams of five, no bots, casual, with the
   * match-window XP bonus. The newest player's level sets the tier, as in a
   * party. Language-free questions only. Resolves to the match id, or null if
   * someone is already in another match.
   */
  startWarMatch({ teams, arena, war }) {
    const now = this.clock.now();
    const players = teams.flat().map((u) => this.profiles.get(u));
    if (players.some((p) => !p || this.matchIdFor(p.uid))) return null;
    for (const p of players) if (this.#queued.has(p.uid)) this.cancelSearch(p.uid);
    let tierIndex = LEARNING_TIERS.findIndex((t) => t.id === tierForLevel(Math.min(...players.map((p) => learningLevel(p.level, p.placements, arena)))).id);
    while (tierIndex > 0 && !this.questionBank.supports(arena, LEARNING_TIERS[tierIndex].id)) tierIndex--;
    const tickets = teams.map((uids) => ({ members: uids.map((uid) => ({ uid })), size: uids.length })); // a team is one ticket: team-1, then team-2
    return this.#formMatch({ mode: WAR_MODE, arena, ranked: false }, { tickets, bots: 0, tier: tierIndex, language: null, mixedLanguages: true, war }, now).id;
  }

  /**
   * A Custom Room match: these players on the teams they picked (`teams`: one
   * list of uids per team, in Duo and Squad), plus `bots` filling seats.
   * Casual, and the summary is marked custom: no XP, coins, rating or missions.
   * The newest player's level sets the tier. Resolves to the match id, or null
   * if someone is already in another match.
   */
  startRoomMatch({ uids, teams = null, mode, arena, language = null, topic = null, difficulty = null, bots, room }) {
    const now = this.clock.now();
    const players = uids.map((u) => this.profiles.get(u));
    if (players.some((p) => !p || this.matchIdFor(p.uid))) return null;
    for (const p of players) if (this.#queued.has(p.uid)) this.cancelSearch(p.uid);
    let tierIndex = LEARNING_TIERS.findIndex((t) => t.id === tierForLevel(Math.min(...players.map((p) => learningLevel(p.level, p.placements, arena)))).id);
    while (tierIndex > 0 && !this.questionBank.supports(arena, LEARNING_TIERS[tierIndex].id)) tierIndex--;
    const lang = language && this.questionBank.languages(arena).includes(language) ? language : null;
    const tickets = players.map((p) => ({ members: [{ uid: p.uid }], size: 1 }));
    let teamOf = null;
    const botCount = teams ? bots.reduce((n, b) => n + b, 0) : bots;
    if (teams) {
      // The teams as picked: team-1, team-2… each topped up with its share of bots.
      teamOf = new Map();
      let next = 1;
      teams.forEach((members, i) => {
        for (const uid of members) teamOf.set(uid, `team-${i + 1}`);
        for (let b = 0; b < bots[i]; b++) teamOf.set(`bot-${next++}`, `team-${i + 1}`);
      });
    }
    const playable = topic && this.questionBank.topics(arena).some((t) => t.key === topic) ? topic : null;
    const level = difficulty && enoughQuestions(this.questionBank.counts(arena, playable), difficulty) ? difficulty : null;
    return this.#formMatch({ mode, arena, ranked: false, topic: playable, difficulty: level }, { tickets, bots: botCount, tier: tierIndex, language: lang, mixedLanguages: !lang, room, teamOf }, now).id;
  }

  #formMatch({ mode, arena, ranked, topic = null, difficulty = null }, { tickets, bots, tier: tierIndex, language, mixedLanguages = false, cup = null, fixedPlan = null, showdown = null, war = null, room = null, teamOf: fixedTeams = null }, now) {
    const tier = LEARNING_TIERS[tierIndex].id;
    const humans = tickets.flatMap((t) => t.members).map(({ uid }) => this.profiles.get(uid));
    const botUids = Array.from({ length: bots }, (_, i) => `bot-${i + 1}`);
    // One question per round for everyone, so it must be open at every human's level.
    // A question's own arena decides (Mixed Tech plays questions from all of them).
    // A topic or a picked level is what the players chose, whatever their own level:
    // only Auto on the mix keeps to the topics their level has opened.
    const chapter = topic ? chapterByKey(arena, topic) : null;
    const eligible = {};
    if (!chapter && !difficulty) for (const h of humans) eligible[h.uid] = (q) => topicUnlocked(q.arena, topicOf(q), learningLevel(h.level, h.placements, q.arena));
    const arenaPool = chapter ? this.questionBank.topicPool(arena, topic) : this.questionBank.pool(arena);
    const playerIds = [...humans.map((h) => h.uid), ...botUids];
    const plan = fixedPlan
      ? planForPlayers(fixedPlan, playerIds, this.rng) // Daily Showdown: the questions were chosen once for every lobby
      : buildRoundPlan({
          // Players who chose different languages share no code: concept and language-free questions only.
          pool: mixedLanguages ? languageFree(arenaPool, Boolean(chapter)) : arenaPool,
          playerIds,
          format: difficulty ? fixedDifficultyFormat(difficulty) : matchFormatFor(tier),
          language,
          eligible,
          loose: Boolean(chapter),
          rng: this.rng,
        });
    const botRating = Math.round(humans.reduce((sum, h) => sum + h.rating, 0) / humans.length);
    // Knowledge Abilities: casual Solo/Duo/Squad only, and only the ones the player's practice has unlocked here.
    const withAbilities = abilitiesAllowed({ mode, ranked, showdown, war, cup });
    const abilitiesOf = (h) => (withAbilities ? (h.loadout ?? []).filter((id) => unlockedAbilities(h.chapters, arena).includes(id)).slice(0, LOADOUT_SIZE) : []);
    const teamSize = teamSizeFor(mode);
    const teamOf = teamSize > 1 ? (fixedTeams ?? assignTeams(tickets, botUids, teamSize)) : null;
    const players = [
      ...humans.map((h) => ({
        uid: h.uid,
        username: h.username,
        rating: h.rating,
        rankedMatches: h.rankedMatches,
        characterId: h.characterId,
        team: teamOf?.get(h.uid) ?? null,
        abilities: abilitiesOf(h),
        outfit: cleanOutfit(h.outfit, h.owned ?? []),
      })),
      ...botUids.map((uid, i) => ({
        ...createBotPlayer({ uid, plan, rng: this.rng, rating: botRating }),
        username: `Bot ${i + 1}`,
        characterId: CHARACTERS[Math.floor(this.rng() * CHARACTERS.length)].id,
        team: teamOf?.get(uid) ?? null,
      })),
    ];
    // `difficulty` on a match is the format key: here the learning tier id.
    const match = this.#registry.add(new Match({ id: randomUUID(), mode, arena, difficulty: tier, ranked, inMatchWindow: Boolean(showdown || war), showdown, war, room, players, plan }));

    // Who came in together, so the line-up can mark each party.
    const partyOf = {};
    for (const t of tickets) if (t.members.length > 1) for (const m of t.members) partyOf[m.uid] = t.members.map((x) => x.uid);
    const roster = players.map((p) => ({
      uid: p.uid,
      username: p.username,
      isBot: Boolean(p.isBot),
      characterId: p.characterId,
      rating: p.rating,
      team: p.team,
    }));
    for (const h of humans) {
      this.#queued.delete(h.uid);
      this.out.joinMatch(h.uid, match.id);
      this.out.toUser(h.uid, S.MATCH_FOUND, {
        matchId: match.id,
        mode,
        arena,
        difficulty: tier,
        ranked,
        language,
        topic: chapter ? { key: topic, title: chapter.title } : null, // a topic match; null: the mix
        level: difficulty, // 'easy' | 'medium' | 'hard' picked for every round; null: Auto (the ramp)
        party: partyOf[h.uid] ?? [],
        ...(cup ? { cup } : {}), // { id, roundIndex }: a Friends Cup duel
        ...(room ? { room } : {}), // a Custom Room's code: no rewards
        ...(showdown ? { showdown: { day: showdown } } : {}), // a Daily Showdown lobby
        ...(war ? { war: { day: war.day, colleges: war.colleges } } : {}), // a College War: team id → college
        players: roster,
        botFlags: roster.map((p) => p.isBot),
        abilities: players.find((p) => p.uid === h.uid).abilities.map((id) => ({ id, used: false })), // yours for this match ([] when not allowed)
      });
    }
    this.log.info('match formed', { matchId: match.id, humans: humans.length, bots });
    for (const h of humans) this.onPresence(h.uid);
    this.#dispatch(match.id, match.open(now));
    return match;
  }

  #dispatch(matchId, events) {
    if (!events.length) return;
    for (const e of this.out.matchEvents(matchId, events)) {
      if (e.type === I.MATCH_SNAPSHOT) {
        this.#write(matchId, () => this.persistence.saveSnapshot(matchId, e.payload.snapshot));
      } else if (e.type === I.MATCH_FINISHED) {
        const { summary } = e.payload;
        if (summary.showdown && !summary.void) this.#addStreaks(summary);
        this.profiles.applyMatchSummary(summary);
        for (const p of summary.players) if (!p.isBot) this.#sendProfile(p.uid);
        this.#write(matchId, () => this.persistence.saveMatchSummary(summary));
        this.#flagCheating(summary);
        this.#write(matchId, () => this.persistence.deleteSnapshot(matchId), { last: true });
        this.out.closeMatch(matchId);
        this.#registry.remove(matchId); // now, not on the next tick, so friends see "online" straight away
        for (const p of summary.players) if (!p.isBot) this.onPresence(p.uid);
        this.onMatchFinished(summary);
        this.log.info('match ended', { matchId, void: summary.void, rated: summary.rated });
      }
    }
  }

  /** Daily Showdown: each player's streak after today, saved with the match in one write. */
  #addStreaks(summary) {
    for (const p of summary.players) {
      if (!p.isBot) p.showdownStreak = nextStreak(this.profiles.get(p.uid)?.showdown ?? null, summary.showdown);
    }
  }

  /** Saves who answered faster than a person can; a moderator decides what it means. */
  #flagCheating(summary) {
    const flagged = cheatSignals(summary);
    if (!flagged.length) return;
    for (const f of flagged) this.log.warn('answer pattern flagged', { matchId: summary.matchId, uid: f.uid, signals: f.signals.map((s) => s.kind) });
    if (!this.cheatFlags) return;
    const at = new Date(summary.endedAt);
    const docs = flagged.map((f) => ({ ...f, matchId: summary.matchId, arena: summary.arena, ranked: Boolean(summary.ranked), at }));
    this.#write(summary.matchId, () => this.cheatFlags.add(docs));
  }

  /** Writes for one match run in order; a failed write is logged, never thrown into the game loop. */
  /**
   * Every write is idempotent (snapshot upserts, a summary keyed by matchId,
   * deletes), so a write that fails during a database blip is simply tried again.
   */
  async #withRetry(matchId, fn) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await fn();
      } catch (err) {
        if (attempt >= this.writeRetryDelaysMs.length) throw err;
        this.log.warn('persistence write failed, retrying', { matchId, attempt: attempt + 1, err });
        await this.sleep(this.writeRetryDelaysMs[attempt]);
      }
    }
  }

  #write(matchId, fn, { last = false } = {}) {
    const prev = this.#writes.get(matchId) ?? Promise.resolve();
    const next = prev
      .then(() => this.#withRetry(matchId, fn))
      .catch((err) => this.log.error('persistence write failed', { matchId, err }));
    this.#writes.set(matchId, next);
    if (last) next.then(() => this.#writes.get(matchId) === next && this.#writes.delete(matchId));
  }
}
