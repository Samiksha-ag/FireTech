import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { SHOWDOWN, showdownAt, nextStreak, streakBefore, daysBetween, matchFormatFor } from '@firetech/shared/constants';
import { ShowdownService, splitIntoLobbies, byStanding } from '../../src/services/showdownService.js';
import { buildRoundPlan, planForPlayers } from '../../src/game/RoundPlanner.js';
import { FakeClock } from '../../src/lib/clock.js';
import { silentLogger } from '../../src/lib/logger.js';
import { mulberry32 } from '../../src/game/random.js';
import { makePool } from '../helpers.js';

const DAY = 86_400_000;
const START = SHOWDOWN.START_UTC_MINUTES * 60_000; // on 1970-01-01
const at = (ms) => START + ms;

describe('the daily schedule', () => {
  test('upcoming, then open for joining, then live; after that it is tomorrow', () => {
    assert.equal(showdownAt(0).phase, 'upcoming');
    assert.equal(showdownAt(0).day, '1970-01-01');
    assert.equal(showdownAt(at(-SHOWDOWN.JOIN_OPENS_MS)).phase, 'open');
    assert.equal(showdownAt(at(0)).phase, 'live');
    const after = showdownAt(at(SHOWDOWN.LIVE_MS));
    assert.deepEqual([after.phase, after.day, after.previousDay], ['upcoming', '1970-01-02', '1970-01-01']);
    assert.equal(after.startsAt, START + DAY);
  });

  test('21:00 in India is 15:30 UTC, and a server can move it', () => {
    assert.equal(SHOWDOWN.START_UTC_MINUTES, 15 * 60 + 30);
    assert.equal(showdownAt(0, 60).startsAt, 3_600_000);
  });
});

describe('the streak', () => {
  test('grows a day at a time, survives one missed day with the shield, and resets after two', () => {
    let s = nextStreak(null, '2026-01-01');
    assert.deepEqual(s, { day: '2026-01-01', count: 1, best: 1, shield: true });
    s = nextStreak(s, '2026-01-02');
    assert.equal(s.count, 2);
    assert.deepEqual(nextStreak(s, '2026-01-02'), s, 'twice in a day changes nothing');
    s = nextStreak(s, '2026-01-04'); // missed the 3rd
    assert.deepEqual([s.count, s.shield], [3, false]);
    const reset = nextStreak(s, '2026-01-06'); // missed again, no shield left
    assert.deepEqual([reset.count, reset.best, reset.shield], [1, 3, true]);
    assert.equal(nextStreak(nextStreak(null, '2026-01-01'), '2026-01-04').count, 1, 'two missed days end it');
  });

  test('the shield comes back every 7 days in a row', () => {
    let s = { day: '2026-01-01', count: 5, best: 5, shield: false };
    s = nextStreak(s, '2026-01-02');
    assert.equal(s.shield, false);
    s = nextStreak(s, '2026-01-03');
    assert.deepEqual([s.count, s.shield], [7, true]);
  });

  test('before playing: alive, at risk, or gone', () => {
    const s = { day: '2026-01-01', count: 4, best: 6, shield: true };
    assert.equal(streakBefore(s, '2026-01-01').played, true);
    assert.deepEqual([streakBefore(s, '2026-01-02').count, streakBefore(s, '2026-01-02').atRisk], [4, false]);
    assert.deepEqual([streakBefore(s, '2026-01-03').count, streakBefore(s, '2026-01-03').atRisk], [4, true]);
    assert.deepEqual([streakBefore({ ...s, shield: false }, '2026-01-02').atRisk], [true]);
    assert.deepEqual([streakBefore(s, '2026-01-04').count, streakBefore(s, '2026-01-04').best], [0, 6]);
    assert.equal(streakBefore(null, '2026-01-04').count, 0);
    assert.equal(daysBetween('2025-12-31', '2026-01-01'), 1);
  });
});

test('lobbies are as even as they can be', () => {
  assert.deepEqual(splitIntoLobbies(['a'], 8), [['a']]);
  assert.deepEqual(splitIntoLobbies('abcdefghi'.split(''), 8).map((l) => l.length), [5, 4]);
  assert.deepEqual(splitIntoLobbies('abcdefghijklmnopq'.split(''), 8).map((l) => l.length), [6, 6, 5]);
});

test('the board ranks by score, then right answers, then speed', () => {
  const rows = [
    { uid: 'slow', score: 500, correct: 5, avgLatencyMs: 4000, endedAt: 1 },
    { uid: 'top', score: 900, correct: 6, avgLatencyMs: 9000, endedAt: 1 },
    { uid: 'fast', score: 500, correct: 5, avgLatencyMs: 2000, endedAt: 1 },
    { uid: 'more', score: 500, correct: 6, avgLatencyMs: 8000, endedAt: 1 },
  ];
  assert.deepEqual(rows.sort(byStanding).map((r) => r.uid), ['top', 'more', 'fast', 'slow']);
});

test('another lobby gets the same questions with its own option order', () => {
  const rng = mulberry32(3);
  const base = buildRoundPlan({ pool: makePool(), playerIds: ['showdown'], format: matchFormatFor('learner'), rng });
  const lobby = planForPlayers(base, ['x', 'y'], rng);
  assert.deepEqual(
    lobby.rounds.map((r) => r.assignments.x.questionId),
    base.rounds.map((r) => r.assignments.showdown.questionId),
  );
  assert.deepEqual(lobby.rounds.map((r) => r.assignments.y.questionId), lobby.rounds.map((r) => r.assignments.x.questionId));
  assert.ok(lobby.rounds.some((r) => r.assignments.x.optionOrder.join() !== r.assignments.y.optionOrder.join()));
  assert.equal(lobby.rounds.length, 12);
});

/** A ShowdownService with fake matches and a clock just before joining opens. */
function setup({ busy = new Set(), offline = new Set(), results = [] } = {}) {
  const clock = new FakeClock(at(-SHOWDOWN.JOIN_OPENS_MS - 1));
  const sent = [];
  const lobbies = [];
  let n = 0;
  const showdown = new ShowdownService({
    matches: {
      matchIdFor: () => null,
      startShowdownMatch: (args) => (lobbies.push(args), `m${++n}`),
    },
    profiles: {
      get: (u) => ({ uid: u, username: `name-${u}`, characterId: 'kernel' }),
      cards: async (uids) => new Map(uids.map((u) => [u, { uid: u, username: `stored-${u}`, characterId: 'kernel' }])),
    },
    persistence: { showdownResults: async () => results },
    questionBank: { supports: () => true, pool: () => makePool().map((q) => ({ ...q, language: null })) },
    out: {
      toUser: (uid, type, payload) => sent.push({ uid, type, payload }),
      toEveryone: (type, payload) => sent.push({ uid: '*', type, payload }),
    },
    clock,
    rng: mulberry32(9),
    online: (u) => !offline.has(u),
    busy: (u) => busy.has(u),
    log: silentLogger,
  });
  const last = (uid, type) => sent.findLast((e) => e.uid === uid && e.type === type)?.payload;
  return { showdown, clock, sent, lobbies, last };
}

describe('ShowdownService', () => {
  test('joining opens 10 minutes before and closes at the start; you can change your mind before it', () => {
    const { showdown, clock, last } = setup();
    assert.equal(showdown.join('a'), 'SHOWDOWN_NOT_OPEN');
    clock.advance(1);
    assert.equal(showdown.join('a'), null);
    assert.equal(last('a', 'showdown:entry').joined, true);
    assert.equal(showdown.leave('a'), null);
    assert.equal(last('a', 'showdown:entry').joined, false);
    assert.equal(showdown.leave('a'), 'NOT_IN_SHOWDOWN');
    showdown.join('a');
    clock.advance(SHOWDOWN.JOIN_OPENS_MS);
    assert.equal(showdown.join('b'), 'SHOWDOWN_STARTED');
    assert.equal(showdown.leave('a'), 'SHOWDOWN_STARTED');
  });

  test('at the start, every free player gets a lobby on one shared plan; busy or offline ones miss it', () => {
    const { showdown, clock, lobbies, last } = setup({ busy: new Set(['busy']), offline: new Set(['gone']) });
    clock.advance(1);
    const uids = ['busy', 'gone', ...'abcdefghi'.split('')];
    for (const u of uids) showdown.join(u);
    showdown.tick();
    assert.equal(last('*', 'showdown:status').players, 11);
    assert.equal(lobbies.length, 0, 'nothing starts early');
    clock.advance(SHOWDOWN.JOIN_OPENS_MS);
    showdown.tick();
    showdown.tick(); // once a day
    assert.deepEqual(lobbies.map((l) => l.uids.length).sort(), [4, 5]);
    assert.equal(lobbies[0].plan, lobbies[1].plan, 'one plan for every lobby');
    assert.deepEqual([lobbies[0].day, lobbies[0].arena, lobbies[0].tier], ['1970-01-01', SHOWDOWN.ARENA, SHOWDOWN.TIER]);
    assert.ok(!lobbies.flatMap((l) => l.uids).includes('busy'));
    assert.equal(last('busy', 'showdown:entry').missed, true);
    assert.equal(last('a', 'showdown:entry').playing, true);
    assert.deepEqual([last('*', 'showdown:status').phase, last('*', 'showdown:status').players], ['live', 9]);
  });

  test('results from every lobby make one board, and each player hears their place', () => {
    const { showdown, clock, last } = setup();
    clock.advance(1);
    for (const u of ['a', 'b', 'c']) showdown.join(u);
    clock.advance(SHOWDOWN.JOIN_OPENS_MS);
    showdown.tick();
    const player = (uid, score, correct) => ({ uid, isBot: false, score, correct, avgLatencyMs: 3000 });
    showdown.matchFinished({ showdown: '1970-01-01', endedAt: 1, players: [player('a', 400, 4), { uid: 'bot-1', isBot: true, score: 999 }] });
    showdown.matchFinished({ showdown: '1970-01-01', endedAt: 2, players: [player('b', 700, 6), player('c', 100, 1)] });
    showdown.matchFinished({ endedAt: 3, players: [player('z', 5000, 12)] }); // not a Showdown match
    showdown.matchFinished({ showdown: '1970-01-01', void: true, players: [player('v', 5000, 12)] });
    showdown.tick();
    const board = last('*', 'showdown:status').board;
    assert.deepEqual(board.entries.map((e) => [e.position, e.uid, e.username]), [[1, 'b', 'name-b'], [2, 'a', 'name-a'], [3, 'c', 'name-c']]);
    assert.equal(board.total, 3);
    assert.deepEqual(last('a', 'showdown:entry').result, { day: '1970-01-01', position: 2, of: 3, score: 400, correct: 4 });
    assert.equal(last('a', 'showdown:entry').playing, false);

    clock.advance(SHOWDOWN.LIVE_MS); // over: tomorrow's comes next, today's board stays up
    showdown.tick();
    const status = last('*', 'showdown:status');
    assert.deepEqual([status.day, status.phase, status.board.day, status.board.total], ['1970-01-02', 'upcoming', '1970-01-01', 3]);
  });

  test('after a restart the last board is read back from the saved matches', async () => {
    const { showdown, last } = setup({ results: [{ uid: 'p', score: 300, correct: 3, avgLatencyMs: 1000, endedAt: 1 }] });
    showdown.connected('p'); // before today's: yesterday's board
    await new Promise((r) => setImmediate(r));
    showdown.tick();
    const board = last('*', 'showdown:status').board;
    assert.deepEqual([board.day, board.entries[0]?.username], ['1969-12-31', 'stored-p']);
    showdown.connected('p');
    assert.equal(last('p', 'showdown:entry').result.position, 1);
  });

  test('nobody joined: the start does nothing', () => {
    const { showdown, clock, lobbies } = setup();
    clock.advance(1 + SHOWDOWN.JOIN_OPENS_MS);
    showdown.tick();
    assert.equal(lobbies.length, 0);
  });
});
