import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { ANSWER_GRACE_MS, REVEAL_MS } from '@firetech/shared/constants';
import { MemoryCheatFlagRepo } from '../../src/repos/memory.js';
import { startHarness } from './harness.js';

let h;
let flags;
beforeEach(async () => {
  flags = new MemoryCheatFlagRepo();
  h = await startHarness({ cheatFlagRepo: flags });
});
afterEach(async () => {
  await h.stop();
});

test('a scripted player is flagged after the match; an honest one is not; nothing else changes', async () => {
  const bot = await h.player('100000801', 'scripted');
  const fair = await h.player('100000802', 'honest');
  const { found } = await h.startMatch([bot, fair]);
  let alive = new Set([bot.uid, fair.uid]);

  for (let round = 0; round < 12 && h.app.service.matchIdFor(fair.uid); round++) {
    const live = [bot, fair].filter((p) => alive.has(p.uid));
    const starts = round === 0 ? null : await Promise.all(live.map((p) => p.inbox.waitFor(S.ROUND_START)));
    const startFor = (p) => (starts ? starts[live.indexOf(p)] : p.inbox.all.findLast((e) => e.type === S.ROUND_START).payload);
    const correct = (p) => h.oracle.optionsFor(startFor(p).question).correct;

    if (alive.has(bot.uid)) {
      // The instant the question lands, always right, and no clientSentAt: not the FireTech app.
      bot.socket.emit(C.ANSWER_SUBMIT, { matchId: found.matchId, roundIndex: round, optionId: correct(bot) });
      await bot.inbox.waitFor(S.ANSWER_ACK);
    }
    if (alive.has(fair.uid)) {
      h.clock.advance(3_000); // reading time
      fair.socket.emit(C.ANSWER_SUBMIT, { matchId: found.matchId, roundIndex: round, optionId: correct(fair), clientSentAt: h.clock.now() - 80 });
      await fair.inbox.waitFor(S.ANSWER_ACK);
    }

    const deadline = startFor(live[0]).deadlineAt;
    h.tick(Math.max(0, deadline + ANSWER_GRACE_MS - h.clock.now()));
    const results = await Promise.all(live.map((p) => p.inbox.waitFor(S.ROUND_RESULT)));
    alive = new Set(results[0].players.filter((p) => p.alive && !p.isBot).map((p) => p.uid));
    h.tick(REVEAL_MS);
  }

  const end = await fair.inbox.waitFor(S.MATCH_END);
  assert.equal(end.void, false);
  await h.app.service.flush();

  const [row, ...others] = await flags.summary();
  assert.equal(others.length, 0, 'the honest player is not flagged');
  assert.equal(row.uid, bot.uid);
  for (const kind of ['fast-correct', 'no-client-time']) assert.ok(row.signals[kind], kind); // perfect-fast too, once 8+ rounds were played
  assert.deepEqual(row.matchIds, [found.matchId]);

  const [saved] = h.persistence.summaries;
  const fairAnswers = saved.rounds.flatMap((r) => r.answers).filter((a) => a.uid === fair.uid && a.optionId);
  assert.ok(fairAnswers.every((a) => a.clientLagMs === 80), 'arrival minus clientSentAt is kept with each answer');
  assert.ok(saved.players.find((p) => p.uid === bot.uid).placement >= 1, 'the flagged player still gets their result');

  await flags.add([{ uid: bot.uid, matchId: found.matchId, signals: [], at: new Date() }]); // a retried write
  assert.equal((await flags.summary())[0].matches, 1, 'one flag per match and player');
  assert.equal(await flags.dismiss(bot.uid, new Date()), 1);
  assert.deepEqual(await flags.summary(), [], 'dismissed flags drop out of the open list');
});
