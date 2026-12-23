// College Wars: once a week (shared/constants/war.js) colleges meet in 5v5
// matches. Counted students (verified college email, 20 ranked matches) join in
// the half hour before the start. At the start each college's joined players
// who are free become teams of five, strongest first; teams of different
// colleges are paired by strength. Players left over sit on the bench, and a
// team nobody can be paired with gets a bye. Wins go on the season's standings.
//
// Who joined lives in memory, like the Daily Showdown: a restart before the
// start means joining again. Results don't: they are read back from the saved
// matches (`war.season`).
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { COLLEGE_WAR, WAR_PHASES as P, warAt, formWarTeams, pairWarTeams, warStandings, countsForCampus, seasonOf, LEARNING_TIERS } from '@firetech/shared/constants';

/** How often the college names are read again (new colleges, names set by script). */
const NAMES_MS = 5 * 60_000;

export class WarService {
  /** The war day `#joined` and the rest belong to. */
  #day = null;
  /** uid → college, as it was when they joined. */
  #joined = new Map();
  /** Joined, but busy, offline or no longer counted at the start. */
  #missed = new Set();
  /** Fewer than a full team of their college joined: no match this week. */
  #bench = new Set();
  /** Their team had no other college to play. */
  #byes = new Set();
  /** uid → { matchId, college, opponent } for this week's matches. */
  #playing = new Map();
  /** uid → { won, opponent } once their match finished. */
  #results = new Map();
  #startedDay = null;
  /** season → Map(`matchId:college` → { college, won }). The current season and the last one. */
  #seasons = new Map();
  #loading = new Set();
  /** domain → display name, from the colleges collection. */
  #names = new Map();
  #namesAt = -Infinity;
  #namesLoading = false;
  #standings = new Map();
  #dirty = new Set();
  #lastStatusKey = '';

  /**
   * @param {object} a
   * @param {import('./matchService.js').MatchService} a.matches
   * @param {import('./profileStore.js').ProfileStore} a.profiles
   * @param {{ warResults?(season: string): Promise<{ matchId: string, college: string, won: boolean }[]> }} a.persistence
   * @param {import('./questionBank.js').QuestionBank} a.questionBank
   * @param {object} a.out
   * @param {{ now(): number }} a.clock
   * @param {(uid: string) => boolean} [a.online] has an open tab
   * @param {(uid: string) => boolean} [a.busy] in a cup, placement test or practice
   * @param {{ weekday?: number, startUtcMinutes?: number }} [a.schedule] moves the war (local testing)
   * @param {object} a.log
   */
  constructor({ matches, profiles, persistence, questionBank, out, clock, online = () => true, busy = () => false, schedule = {}, log }) {
    Object.assign(this, { matches, profiles, persistence, questionBank, out, clock, online, busy, log });
    this.schedule = {
      weekday: schedule.weekday ?? COLLEGE_WAR.WEEKDAY,
      startUtcMinutes: schedule.startUtcMinutes ?? COLLEGE_WAR.START_UTC_MINUTES,
    };
  }

  // ------------------------------------------------------------ commands

  connected(uid) {
    const s = this.#schedule();
    this.#ensureSeason(this.#season());
    this.out.toUser(uid, S.WAR_STATUS, this.#status(s));
    this.out.toUser(uid, S.WAR_ENTRY, this.#entry(uid, s));
  }

  join(uid) {
    const s = this.#schedule();
    if (s.phase === P.UPCOMING) return ERR.WAR_NOT_OPEN;
    if (s.phase === P.LIVE) return ERR.WAR_STARTED;
    const p = this.profiles.get(uid);
    if (!p || !countsForCampus(p)) return ERR.WAR_NOT_COUNTED;
    if (!this.questionBank.supports(COLLEGE_WAR.ARENA, LEARNING_TIERS[0].id)) return ERR.ARENA_UNAVAILABLE;
    this.#joined.set(uid, p.campus.college);
    this.#collegeChanged(p.campus.college);
    this.out.toUser(uid, S.WAR_ENTRY, this.#entry(uid, s));
    this.#dirty.delete(uid);
    return null;
  }

  leave(uid) {
    const s = this.#schedule();
    if (!this.#joined.has(uid)) return ERR.NOT_IN_WAR;
    if (s.phase === P.LIVE) return ERR.WAR_STARTED;
    const college = this.#joined.get(uid);
    this.#joined.delete(uid);
    this.#collegeChanged(college);
    this.out.toUser(uid, S.WAR_ENTRY, this.#entry(uid, s));
    return null;
  }

  /** A deleted account: off this week's list, without a word. */
  forget(uid) {
    const college = this.#joined.get(uid);
    this.#joined.delete(uid);
    this.#dirty.delete(uid);
    if (college) this.#collegeChanged(college);
  }

  // ---------------------------------------------------------- game hooks

  /** Every finished match passes by; a war's result goes on the season's standings. */
  matchFinished(summary) {
    if (!summary.war) return;
    const players = summary.players.filter((p) => !p.isBot);
    if (summary.void) {
      for (const p of players) this.#dirty.add(p.uid); // no result: their entry shows the match is over
      for (const p of players) this.#playing.delete(p.uid);
      return;
    }
    const winner = summary.players.find((p) => p.placement === 1)?.team ?? null;
    const season = this.#rows(summary.war.season);
    const colleges = summary.war.colleges;
    for (const [team, college] of Object.entries(colleges)) season.set(`${summary.matchId}:${college}`, { college, won: team === winner });
    this.#standings.delete(summary.war.season);
    for (const p of players) {
      const opponent = Object.entries(colleges).find(([team]) => team !== p.team)?.[1] ?? null;
      if (summary.war.day === this.#day) this.#results.set(p.uid, { won: p.team === winner, opponent });
      this.#playing.delete(p.uid);
      this.#dirty.add(p.uid);
    }
  }

  /** Called on the matchmaking tick: starts the week's matches on time and tells screens what changed. */
  tick() {
    const s = this.#schedule();
    if (s.phase === P.LIVE && this.#startedDay !== s.day) {
      this.#startedDay = s.day;
      this.#start(s);
    }
    this.#ensureSeason(this.#season());
    const status = this.#status(s);
    const { startsInMs, joinOpensInMs, endsInMs, ...rest } = status; // the client counts these down itself
    const key = JSON.stringify(rest);
    if (key !== this.#lastStatusKey) {
      this.#lastStatusKey = key;
      this.out.toEveryone(S.WAR_STATUS, status);
    }
    for (const uid of this.#dirty) if (this.online(uid)) this.out.toUser(uid, S.WAR_ENTRY, this.#entry(uid, s));
    this.#dirty.clear();
  }

  // ------------------------------------------------------------- private

  /** The schedule now; a new week clears last week's sign-ups. */
  #schedule() {
    const s = warAt(this.clock.now(), this.schedule);
    if (s.day !== this.#day) {
      this.#day = s.day;
      for (const set of [this.#joined, this.#missed, this.#bench, this.#byes, this.#playing, this.#results]) set.clear();
    }
    return s;
  }

  #season() {
    return seasonOf(this.clock.now());
  }

  /** Everyone of `college` who joined sees the new count. */
  #collegeChanged(college) {
    for (const [uid, c] of this.#joined) if (c === college) this.#dirty.add(uid);
  }

  #start(s) {
    const free = [];
    for (const uid of this.#joined.keys()) {
      this.#dirty.add(uid);
      const p = this.profiles.get(uid);
      if (p && countsForCampus(p) && this.online(uid) && !this.busy(uid) && !this.matches.matchIdFor(uid)) {
        free.push({ uid, college: p.campus.college, rating: p.rating });
      } else this.#missed.add(uid);
    }
    const { teams, bench } = formWarTeams(free, COLLEGE_WAR.TEAM_SIZE);
    for (const uid of bench) this.#bench.add(uid);
    const { pairs, byes } = pairWarTeams(teams);
    for (const team of byes) for (const uid of team.uids) this.#byes.add(uid);
    const season = seasonOf(s.startsAt);
    let started = 0;
    for (const [a, b] of pairs) {
      let matchId = null;
      try {
        matchId = this.matches.startWarMatch({
          teams: [a.uids, b.uids],
          arena: COLLEGE_WAR.ARENA,
          war: { day: s.day, season, colleges: { 'team-1': a.college, 'team-2': b.college } },
        });
      } catch (err) {
        this.log.error('college war match failed', { day: s.day, colleges: [a.college, b.college], err });
      }
      if (matchId) started += 1;
      for (const [team, opponent] of [[a, b.college], [b, a.college]]) {
        for (const uid of team.uids) {
          if (matchId) this.#playing.set(uid, { matchId, college: team.college, opponent });
          else this.#missed.add(uid);
        }
      }
    }
    this.#namesAt = -Infinity; // new colleges may be on the standings soon
    this.log.info('college war started', { day: s.day, matches: started, bench: this.#bench.size, byes: this.#byes.size, missed: this.#missed.size });
  }

  #rows(season) {
    if (!this.#seasons.has(season)) {
      this.#seasons.set(season, new Map());
      for (const old of this.#seasons.keys()) if (this.#seasons.size > 2 && old !== season) this.#seasons.delete(old);
    }
    return this.#seasons.get(season);
  }

  /** After a restart: a season's results, read back once from the saved matches. */
  #ensureSeason(season) {
    this.#ensureNames();
    if (this.#seasons.has(season) || this.#loading.has(season)) return;
    if (!this.persistence.warResults) return void this.#rows(season);
    this.#loading.add(season);
    this.persistence
      .warResults(season)
      .then((rows) => {
        const map = this.#rows(season);
        for (const r of rows) {
          const key = `${r.matchId}:${r.college}`;
          if (!map.has(key)) map.set(key, { college: r.college, won: r.won });
        }
        this.#standings.delete(season);
      })
      .catch((err) => {
        this.log.error('could not load college war results', { season, err });
        this.#rows(season); // shown empty rather than asked for again every tick
      })
      .finally(() => this.#loading.delete(season));
  }

  #ensureNames() {
    if (this.#namesLoading || this.clock.now() - this.#namesAt < NAMES_MS) return;
    this.#namesLoading = true;
    this.profiles
      .collegeNames()
      .then((names) => {
        this.#names = names;
        this.#standings.clear();
      })
      .catch((err) => this.log.error('could not load college names', { err }))
      .finally(() => {
        this.#namesAt = this.clock.now();
        this.#namesLoading = false;
      });
  }

  /** The season's top colleges, with names; cached until a result or a name changes. */
  #standingsOf(season) {
    if (!this.#standings.has(season)) {
      const rows = warStandings([...(this.#seasons.get(season)?.values() ?? [])]);
      this.#standings.set(season, rows.map((r) => ({ ...r, name: this.#names.get(r.college) ?? null })));
    }
    return this.#standings.get(season);
  }

  #status(s) {
    const now = this.clock.now();
    const season = this.#season();
    const live = s.phase === P.LIVE;
    return {
      day: s.day,
      phase: s.phase,
      // Durations, not times: the client's clock may not agree with ours.
      startsInMs: Math.max(0, s.startsAt - now),
      joinOpensInMs: Math.max(0, s.joinOpensAt - now),
      endsInMs: Math.max(0, s.endsAt - now),
      teamSize: COLLEGE_WAR.TEAM_SIZE,
      players: live ? this.#playing.size + this.#results.size : this.#joined.size,
      colleges: new Set(live ? [...this.#playing.values()].map((x) => x.college) : this.#joined.values()).size,
      season,
      standings: this.#standingsOf(season),
    };
  }

  #entry(uid, s) {
    const college = this.#joined.get(uid) ?? this.profiles.get(uid)?.campus?.college ?? null;
    const joined = this.#joined.has(uid);
    const playing = this.#playing.get(uid) ?? null;
    const result = this.#results.get(uid) ?? null;
    let state = null;
    if (result) state = 'done';
    else if (playing) state = 'playing';
    else if (this.#bench.has(uid)) state = 'bench';
    else if (this.#byes.has(uid)) state = 'bye';
    else if (this.#missed.has(uid)) state = 'missed';
    else if (joined) state = s.phase === P.LIVE ? 'over' : 'joined';
    return {
      day: s.day,
      college,
      joined,
      /** Joined from your college so far: five make a team. */
      collegeJoined: college ? [...this.#joined.values()].filter((c) => c === college).length : 0,
      state,
      opponent: result?.opponent ?? playing?.opponent ?? null,
      won: result ? result.won : null,
    };
  }
}
