import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { PLACEMENT, placementLadder, xpForLevel } from '@firetech/shared/constants';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { startHarness } from './harness.js';

let h;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.stop();
});

const ladder = placementLadder('dsa');

/** Answers the current step right or wrong after a few seconds' thought, returns the reveal. */
async function answer(p, step, right) {
  h.clock.advance(3_000); // as a person would; it also keeps the socket under its rate limit
  const { correct, wrong } = h.oracle.optionsFor(step.question);
  p.socket.emit(C.PLACEMENT_ANSWER, { step: step.step, optionId: right ? correct : wrong });
  return p.inbox.waitFor(S.PLACEMENT_REVEAL);
}

async function begin(p, arena = 'dsa', language = 'python') {
  await p.inbox.waitFor(S.ARENAS_STATUS);
  p.socket.emit(C.PLACEMENT_START, { arena, language });
  return p.inbox.waitFor(S.PLACEMENT_STEP);
}

async function next(p) {
  p.socket.emit(C.PLACEMENT_NEXT, {});
  return p.inbox.waitFor(S.PLACEMENT_STEP);
}

describe('placement test', () => {
  test('every answer right climbs every chapter up to the cap, and queues the player at that tier', async () => {
    const p = await h.player('100000301', 'pro');
    let step = await begin(p);
    assert.equal(step.steps, ladder.length);
    assert.deepEqual(step.chapter, { title: ladder[0].title, level: ladder[0].level });
    assert.equal(step.question.correctOptionId, undefined, 'the key never goes out with the question');
    assert.ok(step.answerInMs > 0 && step.answerInMs <= PLACEMENT.ANSWER_MS);

    for (let i = 0; i < ladder.length; i++) {
      const reveal = await answer(p, step, true);
      assert.equal(reveal.correct, true);
      assert.equal(reveal.passedLevel, ladder[i].level);
      if (reveal.done) break;
      step = await next(p);
    }
    const done = await p.inbox.waitFor(S.PLACEMENT_DONE);
    assert.deepEqual([done.arena, done.level, done.previous, done.chapter], ['dsa', PLACEMENT.MAX_LEVEL, 0, ladder.at(-1).title]);
    const profile = await p.inbox.waitFor(S.PROFILE_UPDATE, (v) => v.placements?.dsa);
    assert.equal(profile.placements.dsa.level, PLACEMENT.MAX_LEVEL);
    assert.equal(profile.level.level, 0, 'no XP: the real level is unchanged');

    p.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', language: 'python' });
    await p.inbox.waitFor(S.QUEUE_STATUS);
    h.clock.advance(46_000);
    h.app.service.tickQueues();
    assert.equal((await p.inbox.waitFor(S.MATCH_FOUND)).difficulty, 'developer', 'level 40 plays the Developer tier');
  });

  test('a placement in one arena leaves the others, ranked and the real level alone', async () => {
    const p = await h.player('100000302', 'dsaonly');
    h.profiles.setPlacement(p.uid, 'dsa', { level: 25, at: h.clock.now() });
    p.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'ai' });
    await p.inbox.waitFor(S.QUEUE_STATUS);
    h.clock.advance(46_000);
    h.app.service.tickQueues();
    assert.equal((await p.inbox.waitFor(S.MATCH_FOUND)).difficulty, 'starter');
    const q = await h.player('100000303', 'eager');
    h.profiles.setPlacement(q.uid, 'dsa', { level: 40, at: h.clock.now() });
    q.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', ranked: true });
    assert.equal((await q.inbox.waitFor(S.ERROR)).code, 'LEVEL_TOO_LOW', 'ranked still needs the real level');
  });

  test('two misses end the test; the reveal shows the answer and why; a retake waits a week', async () => {
    const p = await h.player('100000304', 'learner');
    let step = await begin(p);
    let reveal = await answer(p, step, true);
    assert.equal(reveal.done, false);
    step = await next(p);
    reveal = await answer(p, step, false);
    assert.deepEqual([reveal.correct, reveal.strikes, reveal.done], [false, 1, false]);
    assert.ok(reveal.correctOptionId && reveal.explanation);
    step = await next(p);
    reveal = await answer(p, step, false);
    assert.deepEqual([reveal.strikes, reveal.done, reveal.passedLevel], [2, true, ladder[0].level]);
    const done = await p.inbox.waitFor(S.PLACEMENT_DONE);
    assert.equal(done.level, ladder[0].level, 'the chapter passed before the misses is kept');

    p.socket.emit(C.PLACEMENT_START, { arena: 'dsa', language: 'python' });
    assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'PLACEMENT_COOLDOWN');
    h.clock.advance(PLACEMENT.RETAKE_MS);
    p.socket.emit(C.PLACEMENT_START, { arena: 'dsa', language: 'python' });
    const again = await p.inbox.waitFor(S.PLACEMENT_STEP);
    assert.equal(again.chapter.level, ladder[1].level, 'a retake starts above what is already open');
  });

  test('no answer in time is a miss; a late answer counts as none', async () => {
    const p = await h.player('100000305', 'slow');
    let step = await begin(p);
    h.clock.advance(PLACEMENT.ANSWER_MS + PLACEMENT.GRACE_MS + 1);
    h.app.placement.tick();
    const timedOut = await p.inbox.waitFor(S.PLACEMENT_REVEAL);
    assert.deepEqual([timedOut.picked, timedOut.correct, timedOut.strikes], [null, false, 1]);

    step = await next(p);
    h.clock.advance(PLACEMENT.ANSWER_MS + PLACEMENT.GRACE_MS + 1);
    const late = await answer(p, step, true);
    assert.deepEqual([late.correct, late.strikes, late.done], [false, 2, true]);
    assert.equal((await p.inbox.waitFor(S.PLACEMENT_DONE)).level, 0);
  });

  test('a test blocks the queue; quitting keeps what was passed', async () => {
    const p = await h.player('100000306', 'busy');
    const step = await begin(p);
    p.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa' });
    assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'IN_PLACEMENT');
    p.socket.emit(C.PLACEMENT_START, { arena: 'dsa' });
    assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'IN_PLACEMENT');
    p.socket.emit(C.PLACEMENT_ANSWER, { step: 5, optionId: 'a' });
    assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'WRONG_PHASE');

    await answer(p, step, true);
    p.socket.emit(C.PLACEMENT_QUIT, {});
    assert.equal((await p.inbox.waitFor(S.PLACEMENT_DONE)).level, ladder[0].level);
    p.socket.emit(C.PLACEMENT_ANSWER, { step: 1, optionId: 'a' });
    assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'NOT_IN_PLACEMENT');
    p.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa' });
    await p.inbox.waitFor(S.QUEUE_STATUS);
  });

  test('closing the last tab ends the test and keeps progress', async () => {
    const p = await h.player('100000307', 'gone');
    const step = await begin(p);
    await answer(p, step, true);
    p.socket.disconnect();
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(h.app.placement.inPlacement(p.uid), false);
    assert.equal(h.profiles.get(p.uid).placements.dsa.level, ladder[0].level);
  });

  test('a player whose level already opens every chapter it tests has nothing to place', async () => {
    const p = await h.player('100000308', 'veteran');
    h.profiles.applyMatchSummary({ void: false, rated: false, players: [{ uid: p.uid, isBot: false, xp: xpForLevel(PLACEMENT.MAX_LEVEL), coins: 0, placement: 2 }] });
    await p.inbox.waitFor(S.ARENAS_STATUS);
    p.socket.emit(C.PLACEMENT_START, { arena: 'dsa', language: 'python' });
    assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'NOTHING_TO_PLACE');
  });
});

describe('skill map', () => {
  test('accuracy per topic from recent matches, by arena', async () => {
    const me = await h.player('100000309', 'skills');
    const t0 = h.clock.now();
    h.persistence.summaries.push({
      matchId: 'm1',
      arena: 'dsa',
      mode: 'solo',
      void: false,
      endedAt: t0,
      players: [{ uid: me.uid }],
      rounds: [],
    });
    // Two answers on one question: one right, one wrong.
    const q = h.app.service.questionBank.pool('dsa')[0];
    const ans = (correct, roundIndex) => ({ roundIndex, difficulty: q.difficulty, answers: [{ uid: me.uid, questionId: q.id, optionId: correct ? q.correctOptionId : 'zz', correct }] });
    h.persistence.summaries[0].rounds = [ans(true, 0), ans(false, 1)];
    me.socket.emit(C.SKILLS_GET, {});
    const map = await me.inbox.waitFor(S.SKILLS);
    assert.equal(map.matches, 1);
    assert.equal(map.arenas.length, 1);
    assert.equal(map.arenas[0].arena, 'dsa');
    const topic = map.arenas[0].topics[0];
    assert.deepEqual([topic.right, topic.total], [1, 2]);
  });
});
