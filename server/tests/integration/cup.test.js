import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { ANSWER_GRACE_MS, REVEAL_MS, CUP_ROUND_GAP_MS, CUP_KEEP_MS } from '@firetech/shared/constants';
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

async function befriend(a, b) {
  a.socket.emit(C.FRIEND_REQUEST, { uid: b.uid });
  await b.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.incoming.length > 0);
  b.socket.emit(C.FRIEND_RESPOND, { uid: a.uid, accept: true });
  await a.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.friends.some((f) => f.uid === b.uid));
}

/** The host makes a cup and every guest joins it. Resolves to the host's view. */
async function cupWith(host, guests) {
  for (const g of guests) await befriend(host, g);
  host.socket.emit(C.CUP_CREATE, { arena: 'dsa', language: 'python' });
  await host.inbox.waitFor(S.CUP_UPDATE, (v) => v.cup?.status === 'open');
  for (const g of guests) {
    host.socket.emit(C.CUP_INVITE, { uid: g.uid });
    const invite = await g.inbox.waitFor(S.CUP_INVITED);
    assert.equal(invite.from.uid, host.uid);
    g.socket.emit(C.CUP_RESPOND, { cupId: invite.cupId, accept: true });
    await g.inbox.waitFor(S.CUP_UPDATE, (v) => v.cup?.entrants.some((e) => e.uid === g.uid));
  }
  return (await host.inbox.waitFor(S.CUP_UPDATE, (v) => v.cup?.entrants.length === guests.length + 1)).cup;
}

/** Plays one duel to the end: `winner` always right, the other always wrong. */
async function playDuel(players, matchId, winner) {
  for (const p of players) p.socket.emit(C.MATCH_READY, { matchId });
  const [countdown] = await Promise.all(players.map((p) => p.inbox.waitFor(S.MATCH_COUNTDOWN)));
  h.tick(countdown.startsAt - h.clock.now());
  let live = [...players];
  while (h.app.service.matchIdFor(winner.uid)) {
    const starts = await Promise.all(live.map((p) => p.inbox.waitFor(S.ROUND_START)));
    live.forEach((p, i) => {
      const pick = h.oracle.optionsFor(starts[i].question)[p === winner ? 'correct' : 'wrong'];
      p.socket.emit(C.ANSWER_SUBMIT, { matchId, roundIndex: starts[i].roundIndex, optionId: pick, clientSentAt: Date.now() });
    });
    await Promise.all(live.map((p) => p.inbox.waitFor(S.ANSWER_ACK)));
    h.tick(Math.max(0, starts[0].deadlineAt + ANSWER_GRACE_MS - h.clock.now()));
    const results = await Promise.all(live.map((p) => p.inbox.waitFor(S.ROUND_RESULT)));
    live = live.filter((p) => results[0].players.find((x) => x.uid === p.uid).alive);
    h.tick(REVEAL_MS);
  }
  await Promise.all(players.map((p) => p.inbox.waitFor(S.MATCH_END)));
  await h.app.service.flush();
}

describe('Friends Cup', () => {
  test('three friends: a bye, a duel, a gap, the final, a champion; the queue stays closed to entrants', async () => {
    const [ana, ben, cia] = [await online('100000901', 'ana_cup'), await online('100000902', 'ben_cup'), await online('100000903', 'cia_cup')];
    const open = await cupWith(ana, [ben, cia]);
    assert.deepEqual(open.entrants.map((e) => e.username), ['ana_cup', 'ben_cup', 'cia_cup']);

    ben.socket.emit(C.CUP_START, {});
    assert.equal((await ben.inbox.waitFor(S.ERROR)).code, 'CUP_HOST_ONLY');
    ben.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa' });
    assert.equal((await ben.inbox.waitFor(S.ERROR)).code, 'IN_CUP', 'entrants play the cup, not the queue');

    ana.socket.emit(C.CUP_START, {});
    const running = (await ana.inbox.waitFor(S.CUP_UPDATE, (v) => v.cup?.status === 'running')).cup;
    assert.equal(running.totalRounds, 2, '3 players: a bracket of 4');
    const [first] = running.rounds[0].pairings.filter((p) => p.bye);
    const top = running.entrants.find((e) => e.seed === 1).uid;
    assert.equal(first.winner, top, 'the top seed gets the bye');

    const duelists = [ana, ben, cia].filter((p) => p.uid !== top);
    const [found] = await Promise.all(duelists.map((p) => p.inbox.waitFor(S.MATCH_FOUND)));
    assert.equal(found.players.length, 2, 'a duel: no bots');
    assert.deepEqual(found.cup, { id: running.id, roundIndex: 0 });
    await playDuel(duelists, found.matchId, duelists[0]);

    const between = (await ana.inbox.waitFor(S.CUP_UPDATE, (v) => v.cup?.rounds.length === 2)).cup;
    assert.equal(between.nextRoundInMs, CUP_ROUND_GAP_MS, 'everyone sees the bracket before the final');
    duelists[1].socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa' });
    await duelists[1].inbox.waitFor(S.QUEUE_STATUS); // knocked out: free to play normal matches
    duelists[1].socket.emit(C.QUEUE_LEAVE, {});

    h.clock.advance(CUP_ROUND_GAP_MS);
    h.app.cups.tick();
    const finalists = [[ana, ben, cia].find((p) => p.uid === top), duelists[0]];
    const [final] = await Promise.all(finalists.map((p) => p.inbox.waitFor(S.MATCH_FOUND)));
    assert.equal(final.cup.roundIndex, 1);
    await playDuel(finalists, final.matchId, finalists[1]);

    const done = (await ana.inbox.waitFor(S.CUP_UPDATE, (v) => v.cup?.status === 'complete')).cup;
    assert.equal(done.championId, duelists[0].uid, 'won both duels');
    h.clock.advance(CUP_KEEP_MS);
    h.app.cups.tick();
    await ana.inbox.waitFor(S.CUP_UPDATE, (v) => v.cup === null);
  });

  test('leaving mid-duel forfeits it; leaving before the start just drops out; the host closing it ends it', async () => {
    const [ana, ben, cia] = [await online('100000911', 'ana_ff'), await online('100000912', 'ben_ff'), await online('100000913', 'cia_ff')];
    await cupWith(ana, [ben, cia]);
    cia.socket.emit(C.CUP_LEAVE, {});
    await cia.inbox.waitFor(S.CUP_UPDATE, (v) => v.cup === null);
    await ana.inbox.waitFor(S.CUP_UPDATE, (v) => v.cup?.entrants.length === 2);

    ana.socket.emit(C.CUP_START, {});
    const [found] = await Promise.all([ana, ben].map((p) => p.inbox.waitFor(S.MATCH_FOUND)));
    ben.socket.emit(C.CUP_LEAVE, {});
    await ben.inbox.waitFor(S.MATCH_LEFT); // the duel is left for them
    const done = (await ana.inbox.waitFor(S.CUP_UPDATE, (v) => v.cup?.status === 'complete')).cup;
    assert.equal(done.championId, ana.uid);
    assert.deepEqual(done.forfeited, [ben.uid]);
    assert.ok(found.matchId);

    ana.socket.emit(C.CUP_CREATE, { arena: 'dsa' });
    assert.equal((await ana.inbox.waitFor(S.ERROR)).code, 'ALREADY_IN_MATCH', 'the abandoned duel ends on the next tick');
    ana.socket.emit(C.MATCH_READY, { matchId: found.matchId }); // the app readies on match:found by itself
    await ana.inbox.waitFor(S.MATCH_COUNTDOWN);
    h.tick(0);
    await ana.inbox.waitFor(S.MATCH_END);
    ana.socket.emit(C.CUP_CREATE, { arena: 'dsa' }); // a finished cup makes way for a new one
    await ana.inbox.waitFor(S.CUP_UPDATE, (v) => v.cup?.status === 'open' && v.cup.id !== done.id);
    ana.socket.emit(C.CUP_START, {});
    assert.equal((await ana.inbox.waitFor(S.ERROR)).code, 'CUP_TOO_SMALL');
    ana.socket.emit(C.CUP_INVITE, { uid: '100000999' });
    assert.equal((await ana.inbox.waitFor(S.ERROR)).code, 'NOT_FRIENDS');
    ana.socket.emit(C.CUP_LEAVE, {});
    await ana.inbox.waitFor(S.CUP_UPDATE, (v) => v.cup === null);
  });
});
