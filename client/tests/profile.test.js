import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { PRESENCE } from '@firetech/shared/constants';
import { badgesOf, statsOf, statusOf, winRate } from '../src/features/leaderboard/profileText.js';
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
