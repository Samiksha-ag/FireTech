import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { ROOM_CODE_RULE } from '@firetech/shared/constants';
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

const SOLO = { mode: 'solo', arena: 'dsa', language: null, bots: false };

/** `host` makes a room; resolves to its code. */
async function makeRoom(host, settings = SOLO) {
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
    const code = await makeRoom(a);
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
    b.socket.emit(C.ROOM_SETTINGS, { ...SOLO, mode: 'duo' });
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
    const [found] = await Promise.all([a, b].map((p) => p.inbox.waitFor(S.MATCH_FOUND)));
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
    await h.app.service.flush();
    assert.equal(h.persistence.summaries.at(-1).custom, true);
  });

  test('Duo and Squad: players pick teams; bots fill the empty seats; one team alone needs bots on', async () => {
    const a = await online('100000991', 'sq_a');
    const b = await online('100000992', 'sq_b');
    const c = await online('100000993', 'sq_c');
    const code = await makeRoom(a, { ...SOLO, mode: 'squad' });
    await joinRoom(b, code, 2);
    const three = await joinRoom(c, code, 3);
    assert.deepEqual(three.room.players.map((p) => p.team), [1, 1, 1], 'first free seats');
    assert.equal(three.room.teams, 2);

    a.socket.emit(C.ROOM_START, {});
    assert.equal(await errorOf(a), 'ROOM_ONE_TEAM');
    c.socket.emit(C.ROOM_TEAM, { team: 3 });
    assert.equal(await errorOf(c), 'ROOM_TEAM_FULL', 'Squad has two teams');
    c.socket.emit(C.ROOM_TEAM, { team: 2 });
    await a.inbox.waitFor(S.ROOM_UPDATE, (v) => v.room?.players.find((p) => p.uid === c.uid)?.team === 2);

    a.socket.emit(C.ROOM_START, {});
    const [found] = await Promise.all([a, b, c].map((p) => p.inbox.waitFor(S.MATCH_FOUND)));
    assert.equal(found.mode, 'squad');
    assert.equal(found.players.length, 8);
    const teamOf = Object.fromEntries(found.players.map((p) => [p.uid, p.team]));
    assert.equal(teamOf[a.uid], teamOf[b.uid]);
    assert.notEqual(teamOf[a.uid], teamOf[c.uid]);
    const sizes = Object.values(Object.groupBy(found.players, (p) => p.team)).map((t) => t.length);
    assert.deepEqual(sizes, [4, 4]);
  });

  test('a new mode deals the teams again; bots on fills the lobby', async () => {
    const a = await online('100000961', 'duo_a');
    const b = await online('100000962', 'duo_b');
    const code = await makeRoom(a, { ...SOLO, mode: 'duo' });
    const two = await joinRoom(b, code, 2);
    assert.deepEqual(two.room.players.map((p) => p.team), [1, 1]);
    a.socket.emit(C.ROOM_SETTINGS, { ...SOLO, mode: 'solo', bots: true });
    const solo = await b.inbox.waitFor(S.ROOM_UPDATE, (v) => v.room?.mode === 'solo');
    assert.deepEqual(solo.room.players.map((p) => p.team), [null, null]);
    assert.equal(solo.room.bots, true);
    a.socket.emit(C.ROOM_START, {});
    const found = await b.inbox.waitFor(S.MATCH_FOUND);
    assert.equal(found.players.length, 8);
    assert.equal(found.players.filter((p) => p.isBot).length, 6);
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
});
