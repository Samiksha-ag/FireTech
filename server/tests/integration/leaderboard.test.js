import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { xpForLevel, LEADERBOARD_CACHE_MS, LIKE_LIMIT } from '@firetech/shared/constants';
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
    assert.deepEqual(Object.keys(view.player).sort(), ['authored', 'characterId', 'collection', 'college', 'level', 'likes', 'matchesPlayed', 'mvps', 'outfit', 'pass', 'rankedMatches', 'rating', 'showcase', 'showdownBest', 'uid', 'username', 'victories', 'wins', 'xp']);
    assert.deepEqual([view.player.mvps, view.player.pass, view.player.collection, view.player.showcase, view.player.victories], [0, null, 0, [], []]);
    assert.deepEqual(view.player.likes, { likes: 0, dislikes: 0, mine: 0 });
    assert.equal(view.player.college, null, 'only a verified college is shown');
    a.socket.emit(C.PROFILE_GET, { uid: '999999999' });
    assert.equal((await a.inbox.waitFor(S.PROFILE_VIEW)).player, null);
  });
});

describe('Victory Badges', () => {
  // 2026-12-31 20:00 UTC is already 1 January 2027 in India.
  const DEC = Date.UTC(2026, 11, 10);
  const NEW_YEAR_IST = Date.UTC(2026, 11, 31, 20, 0);
  const win = (uid, endedAt, placement = 1) =>
    h.profiles.applyMatchSummary({ void: false, rated: false, endedAt, players: [{ uid, isBot: false, xp: 10, coins: 0, placement }] });

  test('a win earns that month its badge; more wins that month count up; a loss earns nothing', async () => {
    const a = await h.player('100000521', 'winner');
    const b = await h.player('100000522', 'looker');
    win(a.uid, DEC);
    win(a.uid, DEC + 1000);
    win(a.uid, DEC + 2000, 2);
    win(a.uid, NEW_YEAR_IST);
    b.socket.emit(C.PROFILE_GET, { uid: a.uid });
    const view = await b.inbox.waitFor(S.PROFILE_VIEW);
    assert.deepEqual(view.player.victories, [
      { month: '2027-01', wins: 1 },
      { month: '2026-12', wins: 2 },
    ]);
  });

  test('a Custom Room win changes nothing', async () => {
    const a = await h.player('100000523', 'roomwin');
    h.profiles.applyMatchSummary({ void: false, custom: true, endedAt: DEC, players: [{ uid: a.uid, isBot: false, xp: 0, coins: 0, placement: 1 }] });
    a.socket.emit(C.PROFILE_GET, { uid: a.uid });
    assert.deepEqual((await a.inbox.waitFor(S.PROFILE_VIEW)).player.victories, []);
  });
});

describe('profile likes', () => {
  test('one vote per player: like, switch to dislike, take it back; counts are on the profile', async () => {
    const a = await h.player('100000531', 'voter_a');
    const b = await h.player('100000532', 'voter_b');
    const t = await h.player('100000533', 'target');
    a.socket.emit(C.PROFILE_LIKE, { uid: t.uid, value: 1 });
    assert.deepEqual(await a.inbox.waitFor(S.PROFILE_LIKES), { uid: t.uid, likes: 1, dislikes: 0, mine: 1 });
    a.socket.emit(C.PROFILE_LIKE, { uid: t.uid, value: 1 });
    assert.deepEqual(await a.inbox.waitFor(S.PROFILE_LIKES), { uid: t.uid, likes: 1, dislikes: 0, mine: 1 }, 'liking twice still counts once');
    b.socket.emit(C.PROFILE_LIKE, { uid: t.uid, value: -1 });
    assert.deepEqual(await b.inbox.waitFor(S.PROFILE_LIKES), { uid: t.uid, likes: 1, dislikes: 1, mine: -1 });
    a.socket.emit(C.PROFILE_LIKE, { uid: t.uid, value: -1 });
    assert.deepEqual(await a.inbox.waitFor(S.PROFILE_LIKES), { uid: t.uid, likes: 0, dislikes: 2, mine: -1 });
    b.socket.emit(C.PROFILE_LIKE, { uid: t.uid, value: 0 });
    assert.deepEqual(await b.inbox.waitFor(S.PROFILE_LIKES), { uid: t.uid, likes: 0, dislikes: 1, mine: 0 });
    t.socket.emit(C.PROFILE_GET, { uid: t.uid });
    assert.deepEqual((await t.inbox.waitFor(S.PROFILE_VIEW)).player.likes, { likes: 0, dislikes: 1, mine: 0 });
    a.socket.emit(C.PROFILE_GET, { uid: t.uid });
    assert.deepEqual((await a.inbox.waitFor(S.PROFILE_VIEW)).player.likes, { likes: 0, dislikes: 1, mine: -1 }, 'the viewer sees their own vote');
  });

  test('not on yourself, not on an unknown UID, not across a block, and not a bad value', async () => {
    const a = await h.player('100000534', 'liker');
    const b = await h.player('100000535', 'blocker');
    a.socket.emit(C.PROFILE_LIKE, { uid: a.uid, value: 1 });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'LIKE_NOT_ALLOWED');
    a.socket.emit(C.PROFILE_LIKE, { uid: '999999999', value: 1 });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'PLAYER_NOT_FOUND');
    b.socket.emit(C.PLAYER_BLOCK, { uid: a.uid });
    await b.inbox.waitFor(S.BLOCKED_UPDATE, (v) => v.blocked.length === 1);
    a.socket.emit(C.PROFILE_LIKE, { uid: b.uid, value: 1 });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'LIKE_NOT_ALLOWED');
    a.socket.emit(C.PROFILE_LIKE, { uid: b.uid, value: 5 });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'INVALID_PAYLOAD');
  });

  test('votes are rate limited', async () => {
    const a = await h.player('100000536', 'spammer');
    const t = await h.player('100000537', 'spammed');
    for (let i = 0; i < LIKE_LIMIT.capacity; i++) {
      a.socket.emit(C.PROFILE_LIKE, { uid: t.uid, value: i % 2 ? 1 : -1 });
      await a.inbox.waitFor(S.PROFILE_LIKES);
    }
    a.socket.emit(C.PROFILE_LIKE, { uid: t.uid, value: 1 });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'RATE_LIMITED');
  });
});
