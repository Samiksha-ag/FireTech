import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { REVIVE } from '@firetech/shared/constants';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { startHarness } from './harness.js';

let h;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.stop();
});

const settle = () => new Promise((r) => setTimeout(r, 15));

test('squad over sockets: knocked out by silence, back in by answering the revive rounds', async () => {
  const p = await h.player('100000401', 'Phoenix');
  p.socket.emit(C.QUEUE_JOIN, { mode: 'squad', arena: 'dsa' });
  await p.inbox.waitFor(S.QUEUE_STATUS);
  h.clock.advance(46_000); // alone: the hard start fills the lobby with bots
  h.app.service.tickQueues();
  const found = await p.inbox.waitFor(S.MATCH_FOUND);
  assert.equal(found.mode, 'squad');
  // Silent while in; on a revive round, the right answer straight away.
  p.socket.on(S.ROUND_START, (r) => {
    if (r.revive) p.socket.emit(C.ANSWER_SUBMIT, { matchId: found.matchId, roundIndex: r.roundIndex, optionId: h.oracle.optionsFor(r.question).correct });
  });
  p.socket.emit(C.MATCH_READY, { matchId: found.matchId });
  await p.inbox.waitFor(S.MATCH_COUNTDOWN);
  for (let i = 0; i < 1500 && h.app.service.matchIdFor(p.uid); i++) {
    h.tick(1000);
    await settle();
  }
  assert.equal(h.app.service.matchIdFor(p.uid), null, 'the match finished');

  const mine = (type) => p.inbox.all.filter((e) => e.type === type).map((e) => e.payload);
  const knockouts = mine(S.PLAYER_ELIMINATED).filter((e) => e.uid === p.uid);
  assert.ok(knockouts.length >= 1);
  assert.equal(knockouts[0].canRevive, true, 'bot teammates were still standing');
  const reviveRounds = mine(S.ROUND_START).filter((r) => r.revive);
  assert.ok(reviveRounds.length >= REVIVE.STREAK);
  const back = mine(S.ROUND_RESULT).find((r) => r.you?.revive?.revived);
  assert.ok(back, 'two right in a row brought the player back');
  assert.equal(back.you.hp, REVIVE.HP);
  assert.deepEqual(back.revived, [p.uid]);
  assert.ok(back.players.find((x) => x.uid === p.uid).revived);
  if (knockouts.length > 1) assert.equal(knockouts[1].canRevive, undefined, 'once a match');
});
