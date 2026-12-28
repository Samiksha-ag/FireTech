import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { ROOM_CODE_RULE, ROOM_CARD } from '@firetech/shared/constants';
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

const DUEL = { format: '1v1', arena: 'dsa', language: null, bots: false };

/** Coins for `n` Room Cards, then the cards bought through the Store event. */
async function withCards(p, n = 1) {
  await h.profiles.grant(p.uid, ROOM_CARD.price * n, {});
  p.socket.emit(C.ROOM_CARD_BUY, { count: n });
  await p.inbox.waitFor(S.PROFILE_UPDATE, (v) => v.roomCards >= n);
}

/** `host` makes a room; resolves to its code. */
async function makeRoom(host, settings = DUEL) {
  host.socket.emit(C.ROOM_CREATE, settings);
  return (await host.inbox.waitFor(S.ROOM_UPDATE, (v) => v.room)).room.code;
}

async function joinRoom(p, code, count) {
  p.socket.emit(C.ROOM_JOIN, { code });
  return p.inbox.waitFor(S.ROOM_UPDATE, (v) => v.room?.players.length === count);
}

const errorOf = async (p) => (await p.inbox.waitFor(S.ERROR)).code;

describe('custom rooms', () => {
  test('anyone with the code joins; only the host changes, removes or starts; a lone host cannot start', async () => {
    const a = await online('100000971', 'room_host');
    const b = await online('100000972', 'room_b'); // not a friend: the code is the invite
    const c = await online('100000973', 'room_c');
    const code = await makeRoom(a, { ...DUEL, format: '2v2' });
    assert.match(code, ROOM_CODE_RULE);

    a.socket.emit(C.ROOM_START, {});
    assert.equal(await errorOf(a), 'ROOM_NOT_ENOUGH');
    c.socket.emit(C.ROOM_JOIN, { code: code === 'AAAAAA' ? 'BBBBBB' : 'AAAAAA' });
    assert.equal(await errorOf(c), 'ROOM_NOT_FOUND');

    const seen = await joinRoom(b, code, 2);
    assert.equal(seen.room.host, a.uid);
    assert.deepEqual(seen.room.players.map((p) => p.uid), [a.uid, b.uid]);

    b.socket.emit(C.ROOM_START, {});
    assert.equal(await errorOf(b), 'ROOM_HOST_ONLY');
    b.socket.emit(C.ROOM_SETTINGS, { ...DUEL, format: '2v2' });
    assert.equal(await errorOf(b), 'ROOM_HOST_ONLY');
    b.socket.emit(C.ROOM_KICK, { uid: a.uid });
    assert.equal(await errorOf(b), 'ROOM_HOST_ONLY');

    await joinRoom(c, code, 3);
    a.socket.emit(C.ROOM_KICK, { uid: c.uid });
    assert.equal((await c.inbox.waitFor(S.ROOM_UPDATE, (v) => v.room === null)).kickedBy, 'room_host');

    a.socket.emit(C.ROOM_LEAVE, {});
    const left = await b.inbox.waitFor(S.ROOM_UPDATE, (v) => v.room?.players.length === 1);
    assert.equal(left.room.host, b.uid, 'the next player hosts');
  });

  test('a room match gives no XP, coins or rating, and the room is there again afterwards', async () => {
    const a = await online('100000981', 'cr_a');
    const b = await online('100000982', 'cr_b');
    const code = await makeRoom(a);
    await joinRoom(b, code, 2);

    a.socket.emit(C.ROOM_START, {});
    assert.equal(await errorOf(a), 'NO_ROOM_CARD', 'starting needs a Room Card');
    a.socket.emit(C.ROOM_CARD_BUY, { count: 1 });
    assert.equal(await errorOf(a), 'NOT_ENOUGH_COINS');
    await withCards(a, 1);
    assert.equal(h.profiles.get(a.uid).coins, 0, 'the card cost its price');

    a.socket.emit(C.ROOM_START, {});
    const [found] = await Promise.all([a, b].map((p) => p.inbox.waitFor(S.MATCH_FOUND)));
    assert.equal(h.profiles.get(a.uid).roomCards, 0, 'one card used');
    assert.equal(found.room, code);
    assert.equal(found.players.length, 2, 'bots off: just the two of you');
    assert.equal((await a.inbox.waitFor(S.ROOM_UPDATE, (v) => v.room?.playing)).room.playing, true);

    const late = await online('100000983', 'cr_late');
    late.socket.emit(C.ROOM_JOIN, { code });
    assert.equal(await errorOf(late), 'ROOM_PLAYING');

    for (const p of [a, b]) p.socket.emit(C.MATCH_READY, { matchId: found.matchId });
    const countdown = await a.inbox.waitFor(S.MATCH_COUNTDOWN);
    h.tick(countdown.startsAt - h.clock.now());
    await a.inbox.waitFor(S.ROUND_START);
    b.socket.emit(C.MATCH_LEAVE, { matchId: found.matchId });
    await a.inbox.waitFor(S.PLAYER_ELIMINATED);
    h.tick(60_000); // the round closes: one player left standing
    h.tick(60_000);
    const end = await a.inbox.waitFor(S.MATCH_END);
    assert.equal(end.you.placement, 1);
    assert.equal(end.you.xp, 0);
    assert.equal(end.you.coins, 0);
    const reopened = await a.inbox.waitFor(S.ROOM_UPDATE, (v) => v.room && !v.room.playing);
    assert.equal(reopened.room.code, code);

    for (const uid of [a.uid, b.uid]) {
      const p = h.profiles.get(uid);
      assert.deepEqual([p.xp, p.coins, p.matchesPlayed, p.wins], [0, 0, 0, 0], 'a custom match changes nobody');
    }
    a.socket.emit(C.ROOM_START, {});
    assert.equal(await errorOf(a), 'NO_ROOM_CARD', 'the next match needs another card');
    {
    }
    await h.app.service.flush();
    assert.equal(h.persistence.summaries.at(-1).custom, true);
  });

  test('4v4: players pick a side; bots fill the empty seats; one side alone needs bots on', async () => {
    const a = await online('100000991', 'sq_a');
    const b = await online('100000992', 'sq_b');
    const c = await online('100000993', 'sq_c');
    await withCards(a, 2);
    const code = await makeRoom(a, { ...DUEL, format: '4v4' });
    await joinRoom(b, code, 2);
    const three = await joinRoom(c, code, 3);
    assert.deepEqual(three.room.players.map((p) => p.team), [1, 2, 1], 'the smaller side first');
    assert.deepEqual([three.room.teams, three.room.teamSize, three.room.max], [2, 4, 8]);

    c.socket.emit(C.ROOM_TEAM, { team: 2 });
    await a.inbox.waitFor(S.ROOM_UPDATE, (v) => v.room?.players.find((p) => p.uid === c.uid)?.team === 2);
    a.socket.emit(C.ROOM_TEAM, { team: 2 });
    await a.inbox.waitFor(S.ROOM_UPDATE, (v) => v.room?.players.every((p) => p.team === 2));
    a.socket.emit(C.ROOM_START, {});
    assert.equal(await errorOf(a), 'ROOM_ONE_TEAM');
    a.socket.emit(C.ROOM_TEAM, { team: 1 });
    await a.inbox.waitFor(S.ROOM_UPDATE, (v) => v.room?.players.find((p) => p.uid === a.uid)?.team === 1);

    a.socket.emit(C.ROOM_SETTINGS, { ...DUEL, format: '4v4', bots: true });
    await a.inbox.waitFor(S.ROOM_UPDATE, (v) => v.room?.bots);
    a.socket.emit(C.ROOM_START, {});
    const [found] = await Promise.all([a, b, c].map((p) => p.inbox.waitFor(S.MATCH_FOUND)));
    assert.equal(found.mode, 'squad');
    assert.equal(found.players.length, 8);
    const teamOf = Object.fromEntries(found.players.map((p) => [p.uid, p.team]));
    assert.equal(teamOf[b.uid], teamOf[c.uid]);
    assert.notEqual(teamOf[a.uid], teamOf[b.uid]);
    const sizes = Object.values(Object.groupBy(found.players, (p) => p.team)).map((t) => t.length);
    assert.deepEqual(sizes, [4, 4]);
  });

  test('3v3 short-handed: without bots a 2v1 plays as it is; a format too small for the room is refused', async () => {
    const a = await online('100000961', 'tri_a');
    const b = await online('100000962', 'tri_b');
    const c = await online('100000963', 'tri_c');
    await withCards(a, 1);
    const code = await makeRoom(a, { ...DUEL, format: '3v3' });
    await joinRoom(b, code, 2);
    await joinRoom(c, code, 3);
    a.socket.emit(C.ROOM_SETTINGS, { ...DUEL, format: '1v1' });
    assert.equal(await errorOf(a), 'ROOM_FULL', 'three players do not fit a 1v1');
    a.socket.emit(C.ROOM_START, {});
    const found = await b.inbox.waitFor(S.MATCH_FOUND);
    assert.equal(found.mode, 'squad');
    assert.equal(found.players.length, 3, 'no bots');
    const sizes = Object.values(Object.groupBy(found.players, (p) => p.team)).map((t) => t.length).sort();
    assert.deepEqual(sizes, [1, 2]);
  });

  test('Free-for-all: everyone on their own; bots on fills the lobby to ten', async () => {
    const a = await online('100000941', 'ffa_a');
    const b = await online('100000942', 'ffa_b');
    await withCards(a, 1);
    const code = await makeRoom(a, { ...DUEL, format: '2v2' });
    const two = await joinRoom(b, code, 2);
    assert.deepEqual(two.room.players.map((p) => p.team), [1, 2]);
    a.socket.emit(C.ROOM_SETTINGS, { ...DUEL, format: 'ffa', bots: true });
    const ffa = await b.inbox.waitFor(S.ROOM_UPDATE, (v) => v.room?.format === 'ffa');
    assert.deepEqual(ffa.room.players.map((p) => p.team), [null, null]);
    assert.equal(ffa.room.max, 10);
    a.socket.emit(C.ROOM_START, {});
    const found = await b.inbox.waitFor(S.MATCH_FOUND);
    assert.equal(found.mode, 'solo');
    assert.equal(found.players.length, 10);
    assert.equal(found.players.filter((p) => p.isBot).length, 8);
  });

  test('a player who blocked someone in the room cannot come in', async () => {
    const a = await online('100000951', 'blk_host');
    const b = await online('100000952', 'blk_guest');
    b.socket.emit(C.PLAYER_BLOCK, { uid: a.uid });
    await b.inbox.waitFor(S.BLOCKED_UPDATE, (v) => v.blocked.length === 1);
    const code = await makeRoom(a);
    b.socket.emit(C.ROOM_JOIN, { code });
    assert.equal(await errorOf(b), 'ROOM_NOT_FOUND');
  });
  test('a room can play one topic: the host picks it, a new arena resets it to the mix, and the match carries it', async () => {
    const a = await online('100000951', 'topic_host');
    const b = await online('100000952', 'topic_guest');
    await withCards(a, 1);
    const code = await makeRoom(a, { ...DUEL, topic: 'sorting' });
    const view = await joinRoom(b, code, 2);
    assert.equal(view.room.topic, 'sorting');
    a.socket.emit(C.ROOM_SETTINGS, { ...DUEL, arena: 'core-cs', topic: 'sorting' });
    assert.equal((await a.inbox.waitFor(S.ROOM_UPDATE, (v) => v.room?.arena === 'core-cs')).room.topic, null, 'a DSA topic is not a Core CS one');
    a.socket.emit(C.ROOM_SETTINGS, { ...DUEL, topic: 'dynamic-programming' });
    await a.inbox.waitFor(S.ROOM_UPDATE, (v) => v.room?.topic === 'dynamic-programming');
    a.socket.emit(C.ROOM_START, {});
    const [found] = await Promise.all([a, b].map((p) => p.inbox.waitFor(S.MATCH_FOUND)));
    assert.deepEqual(found.topic, { key: 'dynamic-programming', title: 'Dynamic programming' });
  });
  test('room invites: friends get a popup with the code and the room lists them; strangers and blocked players cannot be asked', async () => {
    const a = await online('100000941', 'inv_host');
    const b = await online('100000942', 'inv_friend');
    const c = await online('100000943', 'inv_stranger');
    a.socket.emit(C.FRIEND_REQUEST, { uid: b.uid });
    await b.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.incoming.length > 0);
    b.socket.emit(C.FRIEND_RESPOND, { uid: a.uid, accept: true });
    await a.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.friends.some((f) => f.uid === b.uid));

    a.socket.emit(C.ROOM_INVITE, { uid: b.uid });
    assert.equal(await errorOf(a), 'NOT_IN_ROOM');
    const code = await makeRoom(a, { ...DUEL, format: '2v2' });
    a.socket.emit(C.ROOM_INVITE, { uid: b.uid });
    const invite = await b.inbox.waitFor(S.ROOM_INVITED);
    assert.equal(invite.code, code);
    assert.equal(invite.from.username, 'inv_host');
    assert.deepEqual([invite.format, invite.players, invite.max], ['2v2', 1, 4]);
    assert.ok(invite.expiresInMs > 0);
    await a.inbox.waitFor(S.ROOM_UPDATE, (v) => v.room?.invited.includes(b.uid));

    a.socket.emit(C.ROOM_INVITE, { uid: c.uid });
    assert.equal(await errorOf(a), 'ROOM_INVITE_NOT_ALLOWED', 'not a friend, never played together');
    // Once they have played a match together, c is a recent player: the invite goes.
    h.persistence.summaries.push({ matchId: 'm-recent', arena: 'dsa', void: false, endedAt: 1_000, players: [a.uid, c.uid].map((uid, i) => ({ uid, isBot: false, placement: i + 1 })) });
    a.socket.emit(C.ROOM_INVITE, { uid: c.uid });
    assert.equal((await c.inbox.waitFor(S.ROOM_INVITED)).code, code);

    const joined = await joinRoom(b, code, 2);
    assert.deepEqual(joined.room.invited, [c.uid], "joining clears b's invite; c's still shows");

    // b blocks a later: a's invites stop reaching b, with the same answer as a stranger's.
    b.socket.emit(C.ROOM_LEAVE, {});
    await a.inbox.waitFor(S.ROOM_UPDATE, (v) => v.room?.players.length === 1);
    b.socket.emit(C.PLAYER_BLOCK, { uid: a.uid });
    await b.inbox.waitFor(S.BLOCKED_UPDATE, (v) => v.blocked.some((x) => x.uid === a.uid));
    a.socket.emit(C.ROOM_INVITE, { uid: b.uid });
    assert.equal(await errorOf(a), 'ROOM_INVITE_NOT_ALLOWED');
  });
});
