import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CUP_ROUND_GAP_MS } from '@firetech/shared/constants';
import { CupService } from '../../src/services/cupService.js';
import { FakeClock } from '../../src/lib/clock.js';
import { silentLogger } from '../../src/lib/logger.js';

/** A cup of `uids` (all friends, all online), started by the first, with fake matches. */
function setup(uids, { ratings = {}, busy = new Set(), bank = { supports: () => true } } = {}) {
  const clock = new FakeClock(0);
  const sent = [];
  const started = [];
  const left = [];
  let n = 0;
  const matches = {
    matchIdFor: (u) => (busy.has(u) ? 'elsewhere' : null),
    isQueued: () => false,
    cancelSearch: () => null,
    leave: (u, { matchId }) => left.push([u, matchId]),
    startCupMatch: ({ uids: pair }) => (pair.some((u) => busy.has(u)) ? null : (started.push(pair), `m${++n}`)),
  };
  const cups = new CupService({
    out: { toUser: (uid, type, payload) => sent.push({ uid, type, payload }) },
    clock,
    profiles: { get: (u) => ({ uid: u, username: u, level: 3, rating: ratings[u] ?? 1200 }) },
    friends: { areFriends: () => true, presenceOf: () => 'online' },
    matches,
    questionBank: bank,
    log: silentLogger,
  });
  const [host, ...guests] = uids;
  if (!uids.length) return { cups, sent };
  assert.equal(cups.create(host, { arena: 'dsa' }), null);
  for (const g of guests) {
    cups.invite(host, g);
    const cupId = sent.findLast((e) => e.type === 'cup:invited' && e.uid === g).payload.cupId;
    assert.equal(cups.respond(g, { cupId, accept: true }), null);
  }
  const view = (uid = host) => sent.findLast((e) => e.type === 'cup:update' && e.uid === uid).payload.cup;
  return { cups, clock, started, left, view, host };
}

test('a void duel goes to the higher seed', () => {
  const { cups, started, view } = setup(['a', 'b'], { ratings: { a: 1300, b: 1200 } });
  cups.start('a');
  assert.deepEqual(started, [['a', 'b']]);
  cups.matchFinished({ matchId: 'm1', void: true, players: [] });
  assert.equal(view().championId, 'a');
});

test('busy at the start refuses; stuck in another match later gives a walkover; unknown results are ignored', () => {
  const busy = new Set(['b']);
  const { cups, clock, started, view } = setup(['a', 'b', 'c'], { busy, ratings: { a: 1400, b: 1300, c: 1200 } });
  assert.equal(cups.start('a'), 'PLAYER_BUSY');
  busy.clear();
  assert.equal(cups.start('a'), null);
  assert.deepEqual(started, [['b', 'c']], 'a, the top seed, has a bye');
  cups.matchFinished({ matchId: 'nope', void: false, players: [] });
  cups.matchFinished({ matchId: 'm1', void: false, players: [{ uid: 'b', isBot: false, placement: 1 }] });
  busy.add('a'); // a wandered into another match before the final
  clock.advance(CUP_ROUND_GAP_MS);
  cups.tick();
  assert.equal(started.length, 1, 'the final could not start');
  assert.equal(view('b').championId, 'b', 'a walkover for the one who could play');
});

test('a forfeit between rounds hands the next duel over without playing it', () => {
  const { cups, clock, started, view } = setup(['a', 'b', 'c', 'd'], { ratings: { a: 1400, b: 1300, c: 1200, d: 1100 } });
  cups.start('a');
  assert.deepEqual(started, [['a', 'd'], ['b', 'c']]);
  cups.matchFinished({ matchId: 'm1', void: false, players: [{ uid: 'a', isBot: false, placement: 1 }] });
  assert.equal(cups.inCup('d'), false, 'knocked out: the queue is open again');
  assert.equal(cups.leave('a'), null); // a forfeits while waiting for the final
  cups.matchFinished({ matchId: 'm2', void: false, players: [{ uid: 'c', isBot: false, placement: 1 }] });
  clock.advance(CUP_ROUND_GAP_MS);
  cups.tick();
  assert.equal(started.length, 2, 'no final was played');
  assert.equal(view('c').championId, 'c');
});

test('forfeiting a live duel leaves its match and the opponent goes through', () => {
  const { cups, view } = setup(['a', 'b']);
  cups.start('a');
  cups.leave('b');
  assert.equal(view().championId, 'a');
  cups.matchFinished({ matchId: 'm1', void: false, players: [{ uid: 'b', isBot: false, placement: 1 }] });
  assert.equal(view().championId, 'a', 'the abandoned match finishing later changes nothing');
});

test('an arena with no questions for the player\'s tier cannot host a cup', () => {
  const { cups } = setup([], { bank: { supports: (arena) => arena !== 'empty-arena' } });
  assert.equal(cups.create('a', { arena: 'empty-arena' }), 'ARENA_UNAVAILABLE');
  assert.equal(cups.create('a', { arena: 'dsa' }), null);
});
