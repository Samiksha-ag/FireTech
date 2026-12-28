import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { xpForLevel, LEADERBOARD_CACHE_MS } from '@firetech/shared/constants';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { startHarness } from './harness.js';

let h;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.stop();
});

const award = (uid, { xp = 0, rating = null } = {}) =>
  h.profiles.applyMatchSummary({
    void: false,
    rated: rating !== null,
    players: [{ uid, isBot: false, xp, coins: 0, placement: 2, ratingAfter: rating }],
  });

describe('leaderboards', () => {
  test('level board: highest XP first, with your own position', async () => {
    const a = await h.player('100000501', 'top_xp');
    const b = await h.player('100000502', 'mid_xp');
    const c = await h.player('100000503', 'low_xp');
    award(a.uid, { xp: xpForLevel(6) });
    award(b.uid, { xp: xpForLevel(3) });
    c.socket.emit(C.LEADERBOARD_GET, { board: 'level' });
    const lb = await c.inbox.waitFor(S.LEADERBOARD);
    assert.equal(lb.board, 'level');
    assert.deepEqual(lb.entries.map((e) => e.username), ['top_xp', 'mid_xp', 'low_xp']);
    assert.deepEqual(lb.entries.map((e) => e.level), [6, 3, 0]);
    assert.equal(lb.you.position, 3);
    assert.deepEqual(Object.keys(lb.entries[0]).sort(), ['characterId', 'level', 'outfit', 'position', 'rating', 'uid', 'username', 'xp']);
  });

  test('rank board lists only players with a ranked match; others get no position', async () => {
    const a = await h.player('100000504', 'ranked_one');
    const b = await h.player('100000505', 'casual_one');
    award(a.uid, { xp: 100, rating: 1290 });
    b.socket.emit(C.LEADERBOARD_GET, { board: 'rank' });
    const lb = await b.inbox.waitFor(S.LEADERBOARD);
    assert.deepEqual(lb.entries.map((e) => [e.username, e.rating]), [['ranked_one', 1290]]);
    assert.equal(lb.you, null);
  });

  test('a board is reused for 30 s, but your own position is always fresh', async () => {
    const a = await h.player('100000506', 'early');
    a.socket.emit(C.LEADERBOARD_GET, { board: 'level' });
    await a.inbox.waitFor(S.LEADERBOARD);
    const late = await h.player('100000507', 'late');
    award(late.uid, { xp: 500 });
    late.socket.emit(C.LEADERBOARD_GET, { board: 'level' });
    const cached = await late.inbox.waitFor(S.LEADERBOARD);
    assert.ok(!cached.entries.some((e) => e.uid === late.uid), 'still the cached list');
    assert.equal(cached.you.position, 1, 'but your position is computed now');
    h.clock.advance(LEADERBOARD_CACHE_MS);
    late.socket.emit(C.LEADERBOARD_GET, { board: 'level' });
    assert.equal((await late.inbox.waitFor(S.LEADERBOARD)).entries[0].uid, late.uid);
  });

  test('a public profile shows stats but no private fields', async () => {
    const a = await h.player('100000508', 'viewer');
    const b = await h.player('100000509', 'viewed');
    award(b.uid, { xp: 300 });
    a.socket.emit(C.PROFILE_GET, { uid: b.uid });
    const view = await a.inbox.waitFor(S.PROFILE_VIEW);
    assert.equal(view.player.username, 'viewed');
    assert.equal(view.player.matchesPlayed, 1);
    assert.deepEqual(Object.keys(view.player).sort(), ['authored', 'characterId', 'collection', 'college', 'level', 'matchesPlayed', 'mvps', 'outfit', 'pass', 'rankedMatches', 'rating', 'showcase', 'showdownBest', 'uid', 'username', 'wins', 'xp']);
    assert.deepEqual([view.player.mvps, view.player.pass, view.player.collection, view.player.showcase], [0, null, 0, []]);
    assert.equal(view.player.college, null, 'only a verified college is shown');
    a.socket.emit(C.PROFILE_GET, { uid: '999999999' });
    assert.equal((await a.inbox.waitFor(S.PROFILE_VIEW)).player, null);
  });
});
