import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_PENDING_REQUESTS } from '@firetech/shared/constants';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { startHarness } from './harness.js';

let h;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.stop();
});

/** A connected player whose first friends list has arrived. */
async function online(uid, name) {
  const p = await h.player(uid, name);
  await p.inbox.waitFor(S.FRIENDS_UPDATE);
  return p;
}

const list = (p, predicate = () => true) => p.inbox.waitFor(S.FRIENDS_UPDATE, predicate);
const uids = (entries) => entries.map((e) => e.uid);

async function makeFriends(a, b) {
  a.socket.emit(C.FRIEND_REQUEST, { uid: b.uid });
  await list(b, (v) => v.incoming.length === 1);
  b.socket.emit(C.FRIEND_RESPOND, { uid: a.uid, accept: true });
  await list(a, (v) => v.friends.length === 1);
  await list(b, (v) => v.friends.length === 1);
}

describe('friends', () => {
  test('a new player gets an empty list on connect', async () => {
    const p = await h.player('100000301', 'nia');
    assert.deepEqual(await p.inbox.waitFor(S.FRIENDS_UPDATE), { friends: [], incoming: [], outgoing: [] });
  });

  test('search by UID shows the player card, never private fields', async () => {
    const a = await online('100000302', 'arjun');
    await online('100000303', 'bela');
    a.socket.emit(C.FRIEND_SEARCH, { uid: '100000303' });
    const found = await a.inbox.waitFor(S.FRIEND_SEARCH_RESULT);
    assert.equal(found.uid, '100000303');
    assert.deepEqual(Object.keys(found.player).sort(), ['characterId', 'level', 'outfit', 'rating', 'relation', 'uid', 'username']);
    assert.equal(found.player.username, 'bela');
    assert.equal(found.player.relation, 'none');

    a.socket.emit(C.FRIEND_SEARCH, { uid: '999999999' });
    assert.equal((await a.inbox.waitFor(S.FRIEND_SEARCH_RESULT)).player, null);
    a.socket.emit(C.FRIEND_SEARCH, { uid: a.uid });
    assert.equal((await a.inbox.waitFor(S.FRIEND_SEARCH_RESULT)).player.relation, 'self');
  });

  test('UID search is rate-limited, so UIDs cannot be scraped', async () => {
    const a = await online('100000304', 'chandra');
    for (let i = 0; i < 6; i++) {
      a.socket.emit(C.FRIEND_SEARCH, { uid: '999999990' });
      await a.inbox.waitFor(S.FRIEND_SEARCH_RESULT);
    }
    a.socket.emit(C.FRIEND_SEARCH, { uid: '999999990' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'RATE_LIMITED');
    h.clock.advance(3_000); // one search back every 3 s
    a.socket.emit(C.FRIEND_SEARCH, { uid: '999999990' });
    await a.inbox.waitFor(S.FRIEND_SEARCH_RESULT);
  });

  test('request → accept makes both friends, with a notice for each step', async () => {
    const a = await online('100000305', 'dev_a');
    const b = await online('100000306', 'dev_b');
    a.socket.emit(C.FRIEND_REQUEST, { uid: b.uid });
    assert.deepEqual(uids((await list(a, (v) => v.outgoing.length)).outgoing), [b.uid]);
    const got = await list(b, (v) => v.incoming.length);
    assert.deepEqual(got.notice, { kind: 'request', username: 'dev_a' });
    assert.deepEqual(uids(got.incoming), [a.uid]);

    b.socket.emit(C.FRIEND_RESPOND, { uid: a.uid, accept: true });
    const aView = await list(a, (v) => v.friends.length);
    assert.deepEqual(aView.notice, { kind: 'accepted', username: 'dev_b' });
    assert.equal(aView.friends[0].username, 'dev_b');
    assert.equal(aView.friends[0].status, 'online');
    assert.deepEqual(aView.outgoing, []);
    const bView = await list(b, (v) => v.friends.length);
    assert.equal(bView.friends[0].uid, a.uid);
    assert.deepEqual(bView.incoming, []);
  });

  test('asking someone who already asked you accepts their request', async () => {
    const a = await online('100000307', 'eka');
    const b = await online('100000308', 'farid');
    a.socket.emit(C.FRIEND_REQUEST, { uid: b.uid });
    await list(b, (v) => v.incoming.length);
    b.socket.emit(C.FRIEND_REQUEST, { uid: a.uid });
    await list(a, (v) => v.friends.length === 1);
    await list(b, (v) => v.friends.length === 1);
  });

  test('declining removes the request for both, without a notice', async () => {
    const a = await online('100000309', 'gita');
    const b = await online('100000310', 'hari');
    a.socket.emit(C.FRIEND_REQUEST, { uid: b.uid });
    await list(a, (v) => v.outgoing.length);
    await list(b, (v) => v.incoming.length);
    b.socket.emit(C.FRIEND_RESPOND, { uid: a.uid, accept: false });
    const aView = await list(a, (v) => !v.outgoing.length);
    assert.equal(aView.notice, undefined);
    await list(b, (v) => !v.incoming.length);

    b.socket.emit(C.FRIEND_RESPOND, { uid: a.uid, accept: true });
    assert.equal((await b.inbox.waitFor(S.ERROR)).code, 'NO_SUCH_REQUEST');
  });

  test('unfriending updates both lists', async () => {
    const a = await online('100000311', 'isha');
    const b = await online('100000312', 'jai');
    await makeFriends(a, b);
    a.socket.emit(C.FRIEND_REMOVE, { uid: b.uid });
    await list(a, (v) => !v.friends.length);
    await list(b, (v) => !v.friends.length);
  });

  test('your own UID, an unknown UID and a bot are all refused', async () => {
    const a = await online('100000313', 'kabir');
    a.socket.emit(C.FRIEND_REQUEST, { uid: a.uid });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'FRIEND_SELF');
    a.socket.emit(C.FRIEND_REQUEST, { uid: '999999998' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'PLAYER_NOT_FOUND');
    a.socket.emit(C.FRIEND_REQUEST, { uid: 'bot-1' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'INVALID_PAYLOAD');
  });

  test('a player can only have so many requests waiting', async () => {
    const target = await online('100000314', 'popular');
    const senders = [];
    for (let i = 0; i < MAX_PENDING_REQUESTS; i++) {
      const s = await h.player(String(200000000 + i), `fan${i}`);
      s.socket.emit(C.FRIEND_REQUEST, { uid: target.uid });
      await s.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.outgoing.length === 1);
      senders.push(s);
    }
    const late = await online('100000315', 'latefan');
    late.socket.emit(C.FRIEND_REQUEST, { uid: target.uid });
    assert.equal((await late.inbox.waitFor(S.ERROR)).code, 'FRIEND_REQUEST_LIMIT');
  });

  test('friends see you go online, into a match, back to the lobby and offline', async () => {
    const a = await online('100000316', 'lata');
    const b = await online('100000317', 'manu');
    await makeFriends(a, b);
    const presence = (status) => b.inbox.waitFor(S.FRIEND_PRESENCE, (e) => e.uid === a.uid && e.status === status);

    a.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa' });
    await a.inbox.waitFor(S.QUEUE_STATUS);
    h.clock.advance(46_000); // alone: bots fill the seats
    h.app.service.tickQueues();
    const found = await a.inbox.waitFor(S.MATCH_FOUND);
    await presence('in-match');
    a.socket.emit(C.MATCH_LEAVE, { matchId: found.matchId });
    await a.inbox.waitFor(S.MATCH_LEFT);
    await presence('online');

    a.socket.disconnect();
    await presence('offline');
    const again = await h.player(a.uid, 'lata');
    await presence('online');
    const view = await again.inbox.waitFor(S.FRIENDS_UPDATE);
    assert.equal(view.friends[0].status, 'online', 'b is online too');
  });

  test('a second tab closing does not mark you offline', async () => {
    const a = await online('100000318', 'nisha');
    const b = await online('100000319', 'omar');
    await makeFriends(a, b);
    const tab2 = await h.player(a.uid, 'nisha');
    tab2.socket.disconnect();
    assert.ok(await b.inbox.none(S.FRIEND_PRESENCE, 200), 'still online in the first tab');
  });

  test('an offline friend shows as offline in your list', async () => {
    const a = await online('100000320', 'pari');
    const b = await online('100000321', 'qadir');
    await makeFriends(a, b);
    b.socket.disconnect();
    await a.inbox.waitFor(S.FRIEND_PRESENCE, (e) => e.status === 'offline');
    a.socket.emit(C.FRIEND_SEARCH, { uid: b.uid }); // still findable while offline
    assert.equal((await a.inbox.waitFor(S.FRIEND_SEARCH_RESULT)).player.relation, 'friends');
    const fresh = await h.player(a.uid, 'pari');
    const view = await fresh.inbox.waitFor(S.FRIENDS_UPDATE);
    assert.equal(view.friends[0].status, 'offline');
    assert.equal(view.friends[0].username, 'qadir');
  });
});
