import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { RECENT_LIMIT } from '@firetech/shared/constants';
import { startHarness } from './harness.js';

let h;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.stop();
});

async function online(uid, name) {
  const p = await h.player(uid, name);
  await p.inbox.waitFor(S.FRIENDS_UPDATE);
  await p.inbox.waitFor(S.BLOCKED_UPDATE);
  return p;
}

/** A finished match in history, as the match service would save it. */
function played(matchId, endedAt, uids, extra = {}) {
  h.persistence.summaries.push({
    matchId,
    arena: 'dsa',
    void: false,
    endedAt,
    players: uids.map((uid, i) => ({ uid, isBot: uid.startsWith('bot'), placement: i + 1 })),
    ...extra,
  });
}

describe('recent players', () => {
  test('humans from your last matches, newest first, once each, with your relation to them', async () => {
    const me = await online('100000701', 'farhan');
    const b = await online('100000702', 'gauri');
    const c = await online('100000703', 'harsh');
    const d = await online('100000704', 'isha');
    played('m1', 1_000, [me.uid, b.uid, 'bot-1']);
    played('m2', 2_000, [c.uid, me.uid, b.uid], { arena: 'core-cs' });
    played('m3', 3_000, [me.uid, d.uid], { void: true }); // a void match is not history
    played('m4', 4_000, [b.uid, c.uid]); // not mine

    me.socket.emit(C.FRIEND_REQUEST, { uid: c.uid });
    await c.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.incoming.length === 1);

    me.socket.emit(C.RECENT_GET, {});
    const { players } = await me.inbox.waitFor(S.RECENT_PLAYERS);
    assert.deepEqual(
      players.map((p) => [p.username, p.relation, p.arena, p.lastPlayedAt]),
      [
        ['harsh', 'outgoing', 'core-cs', 2_000],
        ['gauri', 'none', 'core-cs', 2_000],
      ],
    );
    assert.ok(players.every((p) => typeof p.level === 'number' && p.characterId && typeof p.rating === 'number'), 'a full profile card');
  });

  test('blocked players are marked, and asking too often is rate limited', async () => {
    const me = await online('100000705', 'jaya');
    const b = await online('100000706', 'kabir');
    played('m1', 1_000, [me.uid, b.uid]);
    me.socket.emit(C.PLAYER_BLOCK, { uid: b.uid });
    await me.inbox.waitFor(S.BLOCKED_UPDATE, (v) => v.blocked.length === 1);

    me.socket.emit(C.RECENT_GET, {});
    assert.equal((await me.inbox.waitFor(S.RECENT_PLAYERS)).players[0].relation, 'blocked');

    for (let i = 1; i <= RECENT_LIMIT.capacity; i++) me.socket.emit(C.RECENT_GET, {});
    assert.equal((await me.inbox.waitFor(S.ERROR)).code, 'RATE_LIMITED');
  });

  test('nothing played yet: an empty list', async () => {
    const me = await online('100000707', 'lata');
    me.socket.emit(C.RECENT_GET, {});
    assert.deepEqual((await me.inbox.waitFor(S.RECENT_PLAYERS)).players, []);
  });
});
