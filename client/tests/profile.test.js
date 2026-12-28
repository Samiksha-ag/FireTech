import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { PRESENCE, winMonthOf, monthLabel, victoryTier, victoryBadges } from '@firetech/shared/constants';
import { SERVER_EVENTS as S } from '@firetech/shared/events';
import { badgesOf, statsOf, statusOf, winRate, likeAfter, galleryCrests } from '../src/features/leaderboard/profileText.js';
import { matchReducer, initialState } from '../src/realtime/matchReducer.js';
import { groupFriends } from '../src/features/friends/friendsText.js';

const player = (extra = {}) => ({ uid: '1', username: 'a', rating: 1200, matchesPlayed: 0, wins: 0, mvps: 0, rankedMatches: 0, xp: 0, pass: null, authored: 0, showdownBest: 0, college: null, ...extra });

describe('profile card', () => {
  test('a new player shows only a rank; earned badges join it in order', () => {
    assert.deepEqual(badgesOf(player()).map((b) => b.id), ['rank']);
    assert.deepEqual(badgesOf(player({ pass: { season: 1, tier: 0 } })).map((b) => b.id), ['rank'], 'tier 0 is not a badge');
    const all = badgesOf(player({ pass: { season: 1, tier: 7 }, mvps: 3, authored: 2, showdownBest: 5, college: 'iitb.ac.in' }));
    assert.deepEqual(all.map((b) => b.id), ['rank', 'pass', 'mvp', 'author', 'showdown', 'college']);
    assert.equal(all[1].label, 'S1 · Tier 7');
    assert.equal(all[2].label, 'MVP ×3');
  });

  test('stats and win rate', () => {
    assert.equal(winRate(player()), 0);
    assert.equal(winRate(player({ matchesPlayed: 23, wins: 6 })), 26);
    assert.deepEqual(statsOf(player({ matchesPlayed: 4, wins: 1, mvps: 2 })).map(([l]) => l), ['Matches', 'Wins', 'Win rate', 'MVP', 'Ranked', 'XP']);
  });

  test('status shows only for friends', () => {
    const friends = { friends: [{ uid: '2', username: 'b', status: PRESENCE.IN_MATCH }], incoming: [], outgoing: [] };
    assert.equal(statusOf(friends, '2').label, 'In a match');
    assert.equal(statusOf(friends, '3'), null);
  });

  test('friends come in groups: online, in a match, offline; empty groups left out', () => {
    const list = [
      { uid: '1', username: 'zed', status: PRESENCE.OFFLINE },
      { uid: '2', username: 'amy', status: PRESENCE.ONLINE },
      { uid: '3', username: 'bo', status: PRESENCE.OFFLINE },
    ];
    assert.deepEqual(groupFriends(list).map((g) => [g.status, g.friends.map((f) => f.username)]), [
      [PRESENCE.ONLINE, ['amy']],
      [PRESENCE.OFFLINE, ['bo', 'zed']],
    ]);
  });
});

describe('Victory Badges', () => {
  test('months run in India time', () => {
    assert.equal(winMonthOf(Date.UTC(2026, 11, 31, 18, 29)), '2026-12');
    assert.equal(winMonthOf(Date.UTC(2026, 11, 31, 18, 30)), '2027-01', 'midnight in India');
    assert.equal(monthLabel('2026-12'), 'Dec 2026');
  });

  test('tiers by wins that month', () => {
    assert.deepEqual([0, 1, 4, 5, 15, 30, 99].map((n) => victoryTier(n)?.id ?? null), [null, 'bronze', 'bronze', 'silver', 'gold', 'blaze', 'blaze']);
  });

  test('badges newest first, only months with a win, capped', () => {
    const months = { '2026-10': 2, '2026-12': 1, '2026-11': 0, junk: 4 };
    assert.deepEqual(victoryBadges(months), [{ month: '2026-12', wins: 1 }, { month: '2026-10', wins: 2 }]);
    assert.equal(victoryBadges(Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`20${10 + i}-01`, 1]))).length, 12);
    assert.deepEqual(victoryBadges(undefined), []);
  });

  test('the Gallery leads with this month: earned, or locked until a win', () => {
    const now = Date.UTC(2026, 11, 20);
    assert.deepEqual(galleryCrests([], now), [{ month: '2026-12', wins: 0, tier: null, locked: true }]);
    const earned = galleryCrests([{ month: '2026-12', wins: 6 }, { month: '2026-10', wins: 1 }], now);
    assert.deepEqual(earned.map((c) => [c.month, c.tier.id, c.locked]), [['2026-12', 'silver', false], ['2026-10', 'bronze', false]]);
    assert.deepEqual(galleryCrests([{ month: '2026-10', wins: 1 }], now).map((c) => c.locked), [true, false]);
  });
});

describe('profile likes', () => {
  test('tapping the same one again takes the vote back; the other one switches', () => {
    assert.equal(likeAfter(0, 1), 1);
    assert.equal(likeAfter(1, 1), 0);
    assert.equal(likeAfter(1, -1), -1);
    assert.equal(likeAfter(-1, -1), 0);
  });

  test('new counts update the open profile, and only that one', () => {
    const open = { ...initialState, profileView: { uid: '222222222', player: { uid: '222222222', likes: { likes: 3, dislikes: 0, mine: 0 } } } };
    const next = matchReducer(open, { type: S.PROFILE_LIKES, payload: { uid: '222222222', likes: 4, dislikes: 0, mine: 1 } });
    assert.deepEqual(next.profileView.player.likes, { likes: 4, dislikes: 0, mine: 1 });
    assert.equal(matchReducer(open, { type: S.PROFILE_LIKES, payload: { uid: '333333333', likes: 9, dislikes: 9, mine: 1 } }), open);
    assert.equal(matchReducer(initialState, { type: S.PROFILE_LIKES, payload: { uid: '222222222', likes: 1, dislikes: 0, mine: 1 } }), initialState);
  });
});
