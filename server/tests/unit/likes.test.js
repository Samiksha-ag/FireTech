import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { LIKE_WINDOW_MS, LIKE_LIMIT } from '@firetech/shared/constants';
import { SERVER_EVENTS as S } from '@firetech/shared/events';
import { LikeService } from '../../src/services/likeService.js';
import { MemoryLikeRepo } from '../../src/repos/memory.js';
import { FakeClock } from '../../src/lib/clock.js';

function setup({ live = null, blocked = [] } = {}) {
  const clock = new FakeClock(1_000_000);
  const sent = [];
  const repo = new MemoryLikeRepo();
  const profiles = {
    hasBlocked: async (uid, target) => blocked.some(([a, b]) => a === uid && b === target),
    cards: async (uids) => new Map(uids.map((u) => [u, { uid: u, username: `p${u}` }])),
  };
  const matches = { humansIn: (id) => (live && id === live.matchId ? live : null) };
  const likes = new LikeService({ repo, profiles, matches, out: { toUser: (uid, event, payload) => sent.push({ uid, event, payload }) }, clock });
  return { likes, clock, sent, repo };
}
const finished = (matchId, uids, extra = {}) => ({ matchId, void: false, players: [...uids.map((uid) => ({ uid, isBot: false })), { uid: 'bot-1', isBot: true }], ...extra });

describe('LikeService', () => {
  test('after a match: open for the window, then closed; every match adds one more', async () => {
    const { likes, clock, sent } = setup();
    likes.matchFinished(finished('m1', ['1', '2']));
    assert.equal(await likes.like('1', 'm1', '2'), null);
    assert.equal(await likes.like('1', 'm1', 'bot-1'), 'LIKE_NOT_ALLOWED');
    likes.matchFinished(finished('m2', ['1', '2']));
    assert.equal(await likes.like('1', 'm2', '2'), null);
    assert.equal(await likes.count('2'), 2, 'one per match: two matches, two likes');
    assert.deepEqual(sent.filter((s) => s.event === S.MATCH_LIKED).map((s) => s.payload.likes), [1, 2]);
    assert.equal(sent.filter((s) => s.event === S.LIKE_RECEIVED && s.uid === '2').length, 2);
    clock.advance(LIKE_WINDOW_MS);
    assert.equal(await likes.like('2', 'm1', '1'), 'LIKE_TOO_LATE');
  });

  test('no likes from void or Custom Room matches, live or finished', async () => {
    const { likes } = setup({ live: { matchId: 'room-live', humans: ['1', '2'], custom: true } });
    likes.matchFinished(finished('v', ['1', '2'], { void: true }));
    likes.matchFinished(finished('c', ['1', '2'], { custom: true }));
    assert.equal(await likes.like('1', 'v', '2'), 'LIKE_TOO_LATE');
    assert.equal(await likes.like('1', 'c', '2'), 'LIKE_TOO_LATE');
    assert.equal(await likes.like('1', 'room-live', '2'), 'LIKE_NOT_ALLOWED');
  });

  test('a block either way stops it; likes are rate limited', async () => {
    const { likes } = setup({ live: { matchId: 'm', humans: ['1', '2', '3'], custom: false }, blocked: [['3', '1']] });
    assert.equal(await likes.like('1', 'm', '3'), 'LIKE_NOT_ALLOWED');
    for (let i = 1; i < LIKE_LIMIT.capacity; i++) assert.equal(await likes.like('1', 'm', '2'), null);
    assert.equal(await likes.like('1', 'm', '2'), 'RATE_LIMITED');
  });

  test('a deleted account takes the likes it gave and got', async () => {
    const repo = new MemoryLikeRepo();
    assert.equal(await repo.add('m', '1', '2', new Date()), true);
    assert.equal(await repo.add('m', '1', '2', new Date()), false);
    await repo.add('m', '2', '1', new Date());
    await repo.add('m', '3', '2', new Date());
    await repo.removeUser('1');
    assert.equal(await repo.count('1'), 0);
    assert.equal(await repo.count('2'), 1);
  });
});
