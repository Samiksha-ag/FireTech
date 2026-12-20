import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { MemoryModerationRepo } from '../../src/repos/memory.js';
import { startHarness } from './harness.js';

let h;
let moderation;
beforeEach(async () => {
  moderation = new MemoryModerationRepo();
  h = await startHarness({ moderationRepo: moderation });
});
afterEach(async () => {
  await h.stop();
});

/** Connected, with the first friends list and block list in. */
async function online(uid, name) {
  const p = await h.player(uid, name);
  await p.inbox.waitFor(S.FRIENDS_UPDATE);
  await p.inbox.waitFor(S.BLOCKED_UPDATE);
  return p;
}
const blockedList = (p, n) => p.inbox.waitFor(S.BLOCKED_UPDATE, (v) => v.blocked.length === n);

describe('blocking', () => {
  test('blocking ends the friendship and stops requests both ways until unblocked', async () => {
    const a = await online('100000601', 'aarav');
    const b = await online('100000602', 'bhavna');
    a.socket.emit(C.FRIEND_REQUEST, { uid: b.uid });
    await b.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.incoming.length === 1);
    b.socket.emit(C.FRIEND_RESPOND, { uid: a.uid, accept: true });
    await a.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.friends.length === 1);

    a.socket.emit(C.PLAYER_BLOCK, { uid: b.uid });
    const list = await blockedList(a, 1);
    assert.deepEqual(list.blocked.map((x) => [x.uid, x.username]), [[b.uid, 'bhavna']]);
    await a.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.friends.length === 0);
    await b.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.friends.length === 0);

    b.socket.emit(C.FRIEND_REQUEST, { uid: a.uid });
    assert.equal((await b.inbox.waitFor(S.ERROR)).code, 'PLAYER_UNAVAILABLE');
    a.socket.emit(C.FRIEND_REQUEST, { uid: b.uid });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'YOU_BLOCKED');
    a.socket.emit(C.FRIEND_SEARCH, { uid: b.uid });
    assert.equal((await a.inbox.waitFor(S.FRIEND_SEARCH_RESULT)).player.relation, 'blocked');

    a.socket.emit(C.PLAYER_UNBLOCK, { uid: b.uid });
    await blockedList(a, 0);
    a.socket.emit(C.FRIEND_REQUEST, { uid: b.uid });
    await b.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.incoming.length === 1);
  });

  test('blocked players are never put in the same match', async () => {
    const a = await online('100000603', 'chetan');
    const b = await online('100000604', 'divya');
    a.socket.emit(C.PLAYER_BLOCK, { uid: b.uid });
    await blockedList(a, 1);
    for (const p of [a, b]) {
      p.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', language: 'python' });
      await p.inbox.waitFor(S.QUEUE_STATUS);
    }
    h.clock.advance(46_000);
    h.app.service.tickQueues();
    const [fa, fb] = await Promise.all([a, b].map((p) => p.inbox.waitFor(S.MATCH_FOUND)));
    assert.notEqual(fa.matchId, fb.matchId);
  });

  test('yourself and unknown players cannot be blocked', async () => {
    const a = await online('100000605', 'esha');
    a.socket.emit(C.PLAYER_BLOCK, { uid: a.uid });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'FRIEND_SELF');
    a.socket.emit(C.PLAYER_BLOCK, { uid: '999999999' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'PLAYER_NOT_FOUND');
  });
});

describe('moderation reaches live players', () => {
  test('a rename shows at once; a suspension disconnects and refuses the reconnect', async () => {
    const p = await online('100000606', 'rude_name');
    await moderation.record({ uid: p.uid, action: 'rename', detail: { from: 'rude_name', username: 'player_000606' }, at: new Date() });
    assert.equal(await h.app.applyModeration(), 1);
    assert.equal((await p.inbox.waitFor(S.PROFILE_UPDATE, (v) => v.username === 'player_000606')).username, 'player_000606');

    const gone = new Promise((resolve) => p.socket.once('disconnect', resolve));
    await moderation.record({ uid: p.uid, action: 'suspend', detail: { until: new Date(h.clock.now() + 86_400_000).toISOString() }, at: new Date() });
    await h.app.applyModeration();
    assert.equal(await gone, 'io server disconnect');

    const again = h.connect(p.uid, 'rude_name');
    await assert.rejects(again.ready, (err) => err.message === 'ACCOUNT_SUSPENDED');
    assert.equal(await h.app.applyModeration(), 0, 'each action is applied once');

    await moderation.record({ uid: p.uid, action: 'unsuspend', detail: {}, at: new Date() });
    await h.app.applyModeration();
    await h.connect(p.uid, 'rude_name').ready;
  });
});
