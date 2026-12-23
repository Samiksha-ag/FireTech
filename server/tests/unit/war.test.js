import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { COLLEGE_WAR, warAt, formWarTeams, pairWarTeams, warStandings, teamSizeFor } from '@firetech/shared/constants';
import { SERVER_EVENTS as S } from '@firetech/shared/events';
import { WarService } from '../../src/services/warService.js';
import { warRowsFrom } from '../../src/services/persistence.js';
import { FakeClock } from '../../src/lib/clock.js';
import { silentLogger } from '../../src/lib/logger.js';

const DAY = 86_400_000;
const SUNDAY = Date.UTC(2026, 11, 27); // 2026-12-27 is a Sunday
const START = SUNDAY + COLLEGE_WAR.START_UTC_MINUTES * 60_000;

describe('the weekly schedule', () => {
  test('Sunday 20:00 in India; upcoming, open for half an hour, live, then next week', () => {
    const wed = warAt(Date.UTC(2026, 11, 23, 12));
    assert.deepEqual([wed.day, wed.phase, wed.startsAt], ['2026-12-27', 'upcoming', START]);
    assert.equal(warAt(START - COLLEGE_WAR.JOIN_OPENS_MS).phase, 'open');
    assert.equal(warAt(START).phase, 'live');
    const after = warAt(START + COLLEGE_WAR.LIVE_MS);
    assert.deepEqual([after.day, after.phase], ['2027-01-03', 'upcoming']);
    assert.equal(warAt(SUNDAY + 60_000).day, '2026-12-27', 'Sunday morning: tonight');
  });

  test('a server can move it to another day and time', () => {
    const s = warAt(Date.UTC(2026, 11, 23, 9, 45), { weekday: 3, startUtcMinutes: 10 * 60 });
    assert.deepEqual([s.day, s.phase, s.startsAt], ['2026-12-23', 'open', Date.UTC(2026, 11, 23, 10)]);
  });

  test('a war is two teams of five', () => {
    assert.equal(teamSizeFor('war'), COLLEGE_WAR.TEAM_SIZE);
    assert.equal(COLLEGE_WAR.TEAM_SIZE, 5);
  });
});

const players = (college, n, top = 1500) => Array.from({ length: n }, (_, i) => ({ uid: `${college}-${i}`, college, rating: top - i * 10 }));

describe('teams and pairs', () => {
  test('each college makes full teams, strongest first; the rest sit on the bench', () => {
    const { teams, bench } = formWarTeams([...players('a.ac.in', 12), ...players('b.ac.in', 4)], 5);
    assert.equal(teams.length, 2);
    assert.deepEqual(teams[0].uids, ['a.ac.in-0', 'a.ac.in-1', 'a.ac.in-2', 'a.ac.in-3', 'a.ac.in-4']);
    assert.equal(teams[0].rating, 1480);
    assert.deepEqual(bench.sort(), ['a.ac.in-10', 'a.ac.in-11', 'b.ac.in-0', 'b.ac.in-1', 'b.ac.in-2', 'b.ac.in-3']);
  });

  test('teams meet the closest-rated team of another college; never their own', () => {
    const t = (college, rating) => ({ college, rating, uids: [`${college}-${rating}`] });
    const { pairs, byes } = pairWarTeams([t('a', 1500), t('a', 1490), t('b', 1200), t('c', 1480)]);
    assert.deepEqual(
      pairs.map(([x, y]) => [x.college, y.college]),
      [['a', 'c'], ['a', 'b']],
    );
    assert.deepEqual(byes, []);
    const alone = pairWarTeams([t('a', 1500), t('a', 1400)]);
    assert.deepEqual([alone.pairs.length, alone.byes.length], [0, 2], 'one college alone has nobody to play');
  });

  test('standings: most wins, then the better record', () => {
    const rows = warStandings([
      { college: 'a', won: true },
      { college: 'b', won: false },
      { college: 'b', won: true },
      { college: 'c', won: true },
      { college: 'c', won: true },
      { college: 'a', won: false },
      { college: 'd', won: true },
    ]);
    assert.deepEqual(
      rows.map((r) => [r.position, r.college, r.wins, r.losses]),
      [
        [1, 'c', 2, 0],
        [2, 'd', 1, 0],
        [3, 'a', 1, 1],
        [4, 'b', 1, 1],
      ],
    );
  });

  test('saved matches give one row per team, won by the first-placed team', () => {
    const rows = warRowsFrom([
      {
        _id: 'm1',
        war: { day: '2026-12-27', season: '2026-Q4', colleges: { 'team-1': 'a.ac.in', 'team-2': 'b.ac.in' } },
        players: [
          { team: 'team-2', placement: 1 },
          { team: 'team-1', placement: 2 },
        ],
      },
    ]);
    assert.deepEqual(rows, [
      { matchId: 'm1', day: '2026-12-27', college: 'a.ac.in', won: false },
      { matchId: 'm1', day: '2026-12-27', college: 'b.ac.in', won: true },
    ]);
  });
});

/** A WarService with fakes: profiles from a map, matches that record what they were asked to start. */
function setup({ profiles = {}, results = [], startWarMatch } = {}) {
  const clock = new FakeClock(Date.UTC(2026, 11, 23));
  const sent = [];
  const started = [];
  const inMatch = new Set();
  const service = new WarService({
    matches: {
      matchIdFor: (uid) => (inMatch.has(uid) ? 'busy' : null),
      startWarMatch:
        startWarMatch ??
        ((args) => {
          started.push(args);
          return `war-${started.length}`;
        }),
    },
    profiles: { get: (uid) => profiles[uid] ?? null, collegeNames: async () => new Map([['a.ac.in', 'College A']]) },
    persistence: { warResults: async () => results },
    questionBank: { supports: () => true },
    out: { toUser: (uid, type, payload) => sent.push({ uid, type, payload }), toEveryone: (type, payload) => sent.push({ uid: '*', type, payload }) },
    clock,
    log: silentLogger,
  });
  const last = (uid, type) => sent.filter((m) => m.uid === uid && m.type === type).at(-1)?.payload;
  return { service, clock, sent, started, inMatch, last, jump: (t) => clock.advance(t - clock.now()) };
}

const student = (uid, college, { ranked = 20, rating = 1200 } = {}) => ({ uid, rating, rankedMatches: ranked, campus: { college } });
function roster(spec) {
  const profiles = {};
  for (const [college, n, opts] of spec) for (let i = 0; i < n; i++) profiles[`${college}-${i}`] = student(`${college}-${i}`, college, opts);
  return profiles;
}
const flush = () => new Promise((r) => setImmediate(r));

describe('WarService', () => {
  test('only counted students join, only while joining is open', () => {
    const profiles = { ...roster([['a.ac.in', 1]]), fresh: student('fresh', 'a.ac.in', { ranked: 3 }), nobody: { uid: 'nobody', rating: 1200, rankedMatches: 50 } };
    const { service, jump } = setup({ profiles });
    assert.equal(service.join('a.ac.in-0'), 'WAR_NOT_OPEN');
    jump(START - 60_000);
    assert.equal(service.join('fresh'), 'WAR_NOT_COUNTED');
    assert.equal(service.join('nobody'), 'WAR_NOT_COUNTED');
    assert.equal(service.join('a.ac.in-0'), null);
    assert.equal(service.leave('fresh'), 'NOT_IN_WAR');
    jump(START);
    assert.equal(service.join('a.ac.in-0'), 'WAR_STARTED');
    assert.equal(service.leave('a.ac.in-0'), 'WAR_STARTED');
  });

  test('at the start: 5v5 between colleges; the extra players sit out; a lone college gets a bye', async () => {
    const profiles = roster([
      ['a.ac.in', 6],
      ['b.ac.in', 5],
      ['c.ac.in', 5],
    ]);
    const { service, jump, started, last, inMatch } = setup({ profiles });
    jump(START - 60_000);
    for (const uid of Object.keys(profiles)) assert.equal(service.join(uid), null);
    service.tick();
    assert.equal(last('a.ac.in-0', S.WAR_ENTRY).collegeJoined, 6);
    assert.equal(last('*', S.WAR_STATUS).colleges, 3);
    inMatch.add('c.ac.in-4'); // busy at the start: misses it, and c has no team left
    jump(START);
    service.tick();
    assert.equal(started.length, 1);
    const [{ teams, war, arena }] = started;
    assert.equal(arena, COLLEGE_WAR.ARENA);
    assert.deepEqual(teams.map((t) => t.length), [5, 5]);
    assert.deepEqual(Object.values(war.colleges).sort(), ['a.ac.in', 'b.ac.in']);
    assert.deepEqual([war.day, war.season], ['2026-12-27', '2026-Q4']);
    const states = Object.fromEntries(Object.keys(profiles).map((uid) => [uid, last(uid, S.WAR_ENTRY)?.state]));
    assert.equal(states['a.ac.in-0'], 'playing');
    assert.equal(last('a.ac.in-0', S.WAR_ENTRY).opponent, 'b.ac.in');
    assert.equal(states['a.ac.in-5'], 'bench', 'the sixth of a sits this one out');
    assert.equal(states['c.ac.in-4'], 'missed');
    assert.equal(states['c.ac.in-0'], 'bench', 'four of c are not a team');
    await flush();
  });

  test('a finished war goes on the season standings; a restart reads them back', async () => {
    const profiles = roster([
      ['a.ac.in', 5],
      ['b.ac.in', 5],
    ]);
    const saved = [{ matchId: 'old', day: '2026-12-20', college: 'b.ac.in', won: true }];
    const { service, jump, started, last } = setup({ profiles, results: saved });
    service.tick();
    await flush();
    jump(START - 60_000);
    for (const uid of Object.keys(profiles)) service.join(uid);
    jump(START);
    service.tick();
    const { teams, war } = started[0];
    const teamOf = (uid) => (teams[0].includes(uid) ? 'team-1' : 'team-2');
    const winnerTeam = teamOf('a.ac.in-0');
    service.matchFinished({
      matchId: 'war-1',
      war,
      void: false,
      players: Object.keys(profiles).map((uid) => ({ uid, isBot: false, team: teamOf(uid), placement: teamOf(uid) === winnerTeam ? 1 : 2 })),
    });
    service.tick();
    await flush();
    service.tick();
    const entry = last('a.ac.in-0', S.WAR_ENTRY);
    assert.deepEqual([entry.state, entry.won, entry.opponent], ['done', true, 'b.ac.in']);
    assert.deepEqual([last('b.ac.in-0', S.WAR_ENTRY).state, last('b.ac.in-0', S.WAR_ENTRY).won], ['done', false]);
    const { standings } = last('*', S.WAR_STATUS);
    assert.deepEqual(
      standings.map((r) => [r.college, r.name, r.wins, r.losses]),
      [
        ['a.ac.in', 'College A', 1, 0],
        ['b.ac.in', null, 1, 1],
      ],
      'last week b won; this week a beat b',
    );
  });

  test('a match that fails to start counts as missed; next week starts clean', () => {
    const profiles = roster([
      ['a.ac.in', 5],
      ['b.ac.in', 5],
    ]);
    const { service, jump, last } = setup({ profiles, startWarMatch: () => null });
    jump(START - 60_000);
    for (const uid of Object.keys(profiles)) service.join(uid);
    jump(START);
    service.tick();
    assert.equal(last('a.ac.in-0', S.WAR_ENTRY).state, 'missed');
    jump(START + 7 * DAY - 60_000);
    service.connected('a.ac.in-0');
    const entry = last('a.ac.in-0', S.WAR_ENTRY);
    assert.deepEqual([entry.day, entry.joined, entry.state, entry.college], ['2027-01-03', false, null, 'a.ac.in']);
  });
});
