import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { startHarness } from './harness.js';

let h;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.stop();
});

test('a saved loadout comes into a casual match; locked abilities stay home; Scan removes two wrong options', async () => {
  const p = await h.player('100000901', 'Scholar');
  await p.inbox.waitFor(S.PROFILE_UPDATE);
  p.socket.emit(C.LOADOUT_SET, { abilities: ['scan', 'scan'] });
  assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'INVALID_PAYLOAD');
  p.socket.emit(C.LOADOUT_SET, { abilities: ['scan', 'overclock'] });
  assert.deepEqual((await p.inbox.waitFor(S.PROFILE_UPDATE, (v) => v.loadout.length === 2)).loadout, ['scan', 'overclock']);
  h.profiles.addChapter(p.uid, 'dsa:0'); // one chapter: Scan only

  const q = await h.player('100000902', 'Plain');
  const found = await h.formMatch([p, q]);
  assert.deepEqual(q.inbox.all.find((e) => e.type === S.MATCH_FOUND).payload.abilities, [], 'no loadout, no abilities');
  assert.deepEqual(found.abilities, [{ id: 'scan', used: false }], 'Overclock needs three chapters');
  for (const x of [p, q]) x.socket.emit(C.MATCH_READY, { matchId: found.matchId });
  const countdown = await p.inbox.waitFor(S.MATCH_COUNTDOWN);
  h.tick(countdown.startsAt - h.clock.now());
  const start = await p.inbox.waitFor(S.ROUND_START);
  assert.deepEqual(start.abilities, [{ id: 'scan', used: false }]);

  p.socket.emit(C.ABILITY_USE, { matchId: found.matchId, roundIndex: start.roundIndex, ability: 'overclock' });
  assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'ABILITY_UNAVAILABLE');
  p.socket.emit(C.ABILITY_USE, { matchId: found.matchId, roundIndex: start.roundIndex, ability: 'scan' });
  const used = await p.inbox.waitFor(S.ABILITY_USED);
  assert.equal(used.removed.length, 2);
  const correct = h.oracle.optionsFor(start.question).correct;
  assert.ok(!used.removed.includes(correct));
  assert.ok(used.removed.every((id) => start.question.options.some((o) => o.id === id)));
  assert.equal((await p.inbox.waitFor(S.PLAYER_ABILITY)).ability, 'scan');
});
