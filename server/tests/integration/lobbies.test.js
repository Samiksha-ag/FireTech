import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { LOBBY_SIZES } from '@firetech/shared/constants';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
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
  return p;
}

async function partyOf(a, b) {
  a.socket.emit(C.FRIEND_REQUEST, { uid: b.uid });
  await b.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.incoming.length > 0);
  b.socket.emit(C.FRIEND_RESPOND, { uid: a.uid, accept: true });
  await a.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.friends.some((f) => f.uid === b.uid));
  a.socket.emit(C.PARTY_INVITE, { uid: b.uid });
  const invite = await b.inbox.waitFor(S.PARTY_INVITED);
  b.socket.emit(C.PARTY_RESPOND, { partyId: invite.partyId, accept: true });
  await a.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.members.some((m) => m.uid === b.uid));
  b.socket.emit(C.PARTY_READY, { ready: true });
  await a.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.ready.includes(b.uid));
}

describe('lobby sizes', () => {
  test('Solo is ten players: bots fill the seats nobody took', async () => {
    assert.equal(LOBBY_SIZES.solo, 10);
    const a = await online('100000931', 'ten_a');
    a.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa' });
    await a.inbox.waitFor(S.QUEUE_STATUS);
    h.clock.advance(46_000);
    h.app.service.tickQueues();
    const found = await a.inbox.waitFor(S.MATCH_FOUND);
    assert.equal(found.players.length, 10);
  });

  test('4v4: a party of two gets a random player on its team, then bots complete both teams', async () => {
    const a = await online('100000932', 'sq_lead');
    const b = await online('100000933', 'sq_mate');
    const d = await online('100000934', 'sq_random');
    await partyOf(a, b);
    a.socket.emit(C.QUEUE_JOIN, { mode: 'squad', arena: 'dsa' });
    d.socket.emit(C.QUEUE_JOIN, { mode: 'squad', arena: 'dsa' });
    await d.inbox.waitFor(S.QUEUE_STATUS);
    h.clock.advance(20_000);
    h.app.service.tickQueues();
    const found = await d.inbox.waitFor(S.MATCH_FOUND);
    assert.equal(found.players.length, 8);
    const teamOf = Object.fromEntries(found.players.map((p) => [p.uid, p.team]));
    assert.equal(teamOf[a.uid], teamOf[b.uid], 'the party is one team');
    assert.equal(teamOf[d.uid], teamOf[a.uid], 'the random player fills their team first');
    const sizes = Object.values(Object.groupBy(found.players, (p) => p.team)).map((t) => t.length);
    assert.deepEqual(sizes, [4, 4]);
  });
});
