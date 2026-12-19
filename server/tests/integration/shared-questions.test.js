import { test, describe, beforeEach, afterEach } from 'node:test';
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

describe('one question per round for the whole match', () => {
  test('two players in a match see the same question every round', async () => {
    const a = await h.player('100000201', 'asha');
    const b = await h.player('100000202', 'bilal');
    const { found, starts } = await h.startMatch([a, b], { arena: 'dsa' });
    const prompt = (s) => JSON.stringify([s.question.prompt, s.question.codeBlock, s.question.options.map((o) => o.text).sort()]);

    let [sa, sb] = starts;
    for (let round = 0; round < 4; round++) {
      assert.equal(prompt(sa), prompt(sb), `round ${round + 1} differs`);
      for (const [p, s] of [[a, sa], [b, sb]]) {
        p.socket.emit(C.ANSWER_SUBMIT, {
          matchId: found.matchId,
          roundIndex: s.roundIndex,
          optionId: h.oracle.optionsFor(s.question).correct ?? s.question.options[0].id,
        });
      }
      h.tick(31_000);
      await Promise.all([a.inbox.waitFor(S.ROUND_RESULT), b.inbox.waitFor(S.ROUND_RESULT)]);
      h.tick(5_000);
      [sa, sb] = await Promise.all([a.inbox.waitFor(S.ROUND_START), b.inbox.waitFor(S.ROUND_START)]);
    }
  });

  test('players who chose different languages meet their own language first', async () => {
    const quick = await startHarness({ matchmakingConfig: { BACKFILL_AFTER_MS: 5_000 } }); // forms before languages may mix
    try {
      const py = await quick.player('100000203', 'pyfan');
      const cpp = await quick.player('100000204', 'cppfan');
      const py2 = await quick.player('100000205', 'pyfan2');
      for (const [p, language] of [[py, 'python'], [cpp, 'cpp'], [py2, 'python']]) {
        p.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', language });
        await p.inbox.waitFor(S.QUEUE_STATUS);
      }
      quick.clock.advance(6_000);
      quick.app.service.tickQueues();
      const [a, c] = await Promise.all([py, py2].map((p) => p.inbox.waitFor(S.MATCH_FOUND)));
      assert.equal(a.matchId, c.matchId, 'same language: same match');
      assert.equal(a.language, 'python');
      quick.clock.advance(40_000);
      quick.app.service.tickQueues();
      const b = await cpp.inbox.waitFor(S.MATCH_FOUND);
      assert.notEqual(a.matchId, b.matchId, 'the C++ player was not pulled into a Python match');
      assert.equal(b.language, 'cpp');
    } finally {
      await quick.stop();
    }
  });

  test('after a short wait, different languages share a match of language-free questions', async () => {
    const py = await h.player('100000206', 'pyfan3');
    const java = await h.player('100000207', 'javafan');
    for (const [p, language] of [[py, 'python'], [java, 'java']]) {
      p.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', language });
      await p.inbox.waitFor(S.QUEUE_STATUS);
    }
    h.clock.advance(21_000);
    h.app.service.tickQueues();
    const [a, b] = await Promise.all([py, java].map((p) => p.inbox.waitFor(S.MATCH_FOUND)));
    assert.equal(a.matchId, b.matchId);
    assert.equal(a.language, null, 'no shared language');
    for (const p of [py, java]) p.socket.emit(C.MATCH_READY, { matchId: a.matchId });
    const countdown = await py.inbox.waitFor(S.MATCH_COUNTDOWN);
    h.tick(countdown.startsAt - h.clock.now());
    const start = await py.inbox.waitFor(S.ROUND_START);
    assert.equal(start.question.language ?? null, null, 'a language-free question');
  });
});
