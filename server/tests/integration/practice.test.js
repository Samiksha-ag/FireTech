import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { PRACTICE, CURRICULUM, topicOf, trackProgress, trackById } from '@firetech/shared/constants';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { startHarness } from './harness.js';

let h;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.stop();
});

async function answer(p, step, right) {
  h.clock.advance(3_000); // a person reads first; it also keeps the socket under its rate limit
  const { correct, wrong } = h.oracle.optionsFor(step.question);
  p.socket.emit(C.PRACTICE_ANSWER, { step: step.step, optionId: right ? correct : wrong });
  return p.inbox.waitFor(S.PRACTICE_REVEAL);
}

/** A finished match in history where `me` answered these questions. */
function played(me, endedAt, answers) {
  h.persistence.summaries.push({
    matchId: `m${endedAt}`,
    arena: 'dsa',
    mode: 'solo',
    void: false,
    endedAt,
    players: [{ uid: me.uid }],
    rounds: answers.map(([q, correct], roundIndex) => ({ roundIndex, difficulty: q.difficulty, answers: [{ uid: me.uid, questionId: q.id, optionId: correct ? q.correctOptionId : 'zz', correct }] })),
  });
}

describe('practice', () => {
  test('a chapter: its own topics at the tier’s difficulties, easiest first, no XP', async () => {
    const p = await h.player('100000401', 'student');
    await p.inbox.waitFor(S.ARENAS_STATUS);
    const basics = CURRICULUM.dsa[0];
    p.socket.emit(C.PRACTICE_START, { kind: 'chapter', arena: 'dsa', chapter: basics.level, language: 'python' });
    let step = await p.inbox.waitFor(S.PRACTICE_STEP);
    assert.deepEqual([step.kind, step.title, step.steps], ['chapter', basics.title, PRACTICE.SIZE]);
    let right = 0;
    for (let i = 0; i < step.steps; i++) {
      assert.equal(step.question.difficulty, 'easy', 'a level-0 player practises at Starter difficulty');
      assert.ok([null, 'python'].includes(step.question.language));
      const reveal = await answer(p, step, i % 3 !== 0);
      const q = h.app.service.questionBank.pool('dsa').find((x) => x.prompt === step.question.prompt && (x.codeBlock ?? null) === step.question.codeBlock);
      assert.ok(q && basics.topics.includes(topicOf(q)), `${q && topicOf(q)} belongs to ${basics.title}`);
      if (reveal.correct) right++;
      assert.ok(reveal.explanation);
      if (reveal.done) break;
      p.socket.emit(C.PRACTICE_NEXT, {});
      step = await p.inbox.waitFor(S.PRACTICE_STEP);
    }
    const done = await p.inbox.waitFor(S.PRACTICE_DONE);
    assert.deepEqual([done.right, done.total], [right, PRACTICE.SIZE]);
    assert.ok(done.missed.length >= 1);
    const profile = h.profiles.get(p.uid);
    assert.deepEqual([profile.xp, profile.matchesPlayed], [0, 0], 'practice never changes progress');
  });

  test('chapters above your level are locked; a level that is not a chapter is refused', async () => {
    const p = await h.player('100000402', 'eager');
    await p.inbox.waitFor(S.ARENAS_STATUS);
    p.socket.emit(C.PRACTICE_START, { kind: 'chapter', arena: 'dsa', chapter: 50 });
    assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'CHAPTER_LOCKED');
    h.clock.advance(5_000);
    p.socket.emit(C.PRACTICE_START, { kind: 'chapter', arena: 'dsa', chapter: 3 });
    assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'INVALID_PAYLOAD');
    h.profiles.setPlacement(p.uid, 'dsa', { level: 50, at: h.clock.now() });
    h.clock.advance(5_000);
    p.socket.emit(C.PRACTICE_START, { kind: 'chapter', arena: 'dsa', chapter: 50 });
    assert.equal((await p.inbox.waitFor(S.PRACTICE_STEP)).title, 'Dynamic programming', 'a placement opens chapters for practice too');
  });

  test('retry my mistakes: missed and not got right since; fixing one removes it', async () => {
    const me = await h.player('100000403', 'retry');
    await me.inbox.waitFor(S.ARENAS_STATUS);
    const [q1, q2, q3] = h.app.service.questionBank.pool('dsa');
    played(me, 1000, [
      [q1, false],
      [q2, false],
      [q3, true],
    ]);
    played(me, 2000, [[q2, true]]); // q2 was got right later

    me.socket.emit(C.SKILLS_GET, {});
    const map = await me.inbox.waitFor(S.SKILLS);
    assert.equal(map.arenas.find((a) => a.arena === 'dsa').mistakes, 1);

    me.socket.emit(C.PRACTICE_START, { kind: 'mistakes' });
    const step = await me.inbox.waitFor(S.PRACTICE_STEP);
    assert.deepEqual([step.kind, step.steps, step.question.prompt], ['mistakes', 1, q1.prompt]);
    const reveal = await answer(me, step, true);
    assert.deepEqual([reveal.correct, reveal.done], [true, true]);
    assert.equal((await me.inbox.waitFor(S.PRACTICE_DONE)).right, 1);
    assert.ok(h.profiles.get(me.uid).fixed.includes(q1.id));

    h.clock.advance(5_000);
    me.socket.emit(C.PRACTICE_START, { kind: 'mistakes', arena: 'dsa' });
    assert.equal((await me.inbox.waitFor(S.ERROR)).code, 'NO_MISTAKES');
    me.socket.emit(C.SKILLS_GET, {});
    assert.equal((await me.inbox.waitFor(S.SKILLS)).arenas[0].mistakes, 0);
  });

  test('a session blocks the queue and a placement test; stopping reports what was answered', async () => {
    const p = await h.player('100000404', 'focus');
    await p.inbox.waitFor(S.ARENAS_STATUS);
    p.socket.emit(C.PRACTICE_START, { kind: 'chapter', arena: 'dsa', chapter: 0 });
    const step = await p.inbox.waitFor(S.PRACTICE_STEP);
    p.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa' });
    assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'IN_PRACTICE');
    p.socket.emit(C.PLACEMENT_START, { arena: 'dsa' });
    assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'IN_PRACTICE');
    await answer(p, step, true);
    p.socket.emit(C.PRACTICE_QUIT, {});
    const done = await p.inbox.waitFor(S.PRACTICE_DONE);
    assert.deepEqual([done.right, done.total], [1, 1]);
    p.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa' });
    await p.inbox.waitFor(S.QUEUE_STATUS);
  });

  test('a session left idle closes', async () => {
    const p = await h.player('100000405', 'idle');
    await p.inbox.waitFor(S.ARENAS_STATUS);
    p.socket.emit(C.PRACTICE_START, { kind: 'chapter', arena: 'dsa', chapter: 0 });
    await p.inbox.waitFor(S.PRACTICE_STEP);
    h.clock.advance(PRACTICE.IDLE_MS + 1);
    h.app.practice.tick();
    assert.equal((await p.inbox.waitFor(S.PRACTICE_DONE)).total, 0);
    assert.equal(h.app.practice.inPractice(p.uid), false);
  });
});

describe('learning tracks', () => {
  /** Plays one whole chapter session, answering right while `right(i)` says so. */
  async function session(p, chapter, right) {
    h.clock.advance(5_000); // practice starts are rate-limited
    p.socket.emit(C.PRACTICE_START, { kind: 'chapter', arena: 'dsa', chapter, language: 'python' });
    let step = await p.inbox.waitFor(S.PRACTICE_STEP);
    for (let i = 0; ; i++) {
      const reveal = await answer(p, step, right(i, step.steps));
      if (reveal.done) break;
      p.socket.emit(C.PRACTICE_NEXT, {});
      step = await p.inbox.waitFor(S.PRACTICE_STEP);
    }
    return p.inbox.waitFor(S.PRACTICE_DONE);
  }

  test('a whole chapter session with 70% right passes the chapter; less, or quitting, does not', async () => {
    const p = await h.player('100000451', 'tracker');
    await p.inbox.waitFor(S.ARENAS_STATUS);
    await p.inbox.waitFor(S.PROFILE_UPDATE);

    const low = await session(p, 0, (i, n) => i < Math.ceil(PRACTICE.PASS_RATIO * n) - 1);
    assert.equal(low.passed, false, `${low.right}/${low.total} is not enough`);
    assert.equal(low.chapter, 0);

    h.clock.advance(5_000);
    p.socket.emit(C.PRACTICE_START, { kind: 'chapter', arena: 'dsa', chapter: 0, language: 'python' });
    const first = await p.inbox.waitFor(S.PRACTICE_STEP);
    await answer(p, first, true);
    p.socket.emit(C.PRACTICE_QUIT, {});
    assert.equal((await p.inbox.waitFor(S.PRACTICE_DONE)).passed, false, 'a session stopped early passes nothing');
    assert.deepEqual(h.profiles.get(p.uid).chapters, []);

    const good = await session(p, 0, (i, n) => i < Math.ceil(PRACTICE.PASS_RATIO * n));
    assert.equal(good.passed, true);
    assert.deepEqual((await p.inbox.waitFor(S.PROFILE_UPDATE)).chapters, ['dsa:0']);
    const progress = trackProgress(trackById('placements'), h.profiles.view(p.uid));
    assert.deepEqual([progress.done, progress.steps[0].by, progress.next.title], [1, 'practice', CURRICULUM.dsa[1].title]);

    const again = await session(p, 0, () => true);
    assert.equal(again.passed, true);
    assert.ok(await p.inbox.none(S.PROFILE_UPDATE), 'passing it again changes nothing');
    assert.deepEqual(h.profiles.get(p.uid).chapters, ['dsa:0']);
  });

  test('choosing a track is saved to the profile; an unknown track is refused', async () => {
    const p = await h.player('100000452', 'chooser');
    await p.inbox.waitFor(S.PROFILE_UPDATE);
    p.socket.emit(C.TRACK_CHOOSE, { track: 'web-dev' });
    assert.equal((await p.inbox.waitFor(S.PROFILE_UPDATE)).track, 'web-dev');
    h.clock.advance(1_000);
    p.socket.emit(C.TRACK_CHOOSE, { track: 'hacking-nasa' });
    assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'INVALID_PAYLOAD');
    h.clock.advance(1_000);
    p.socket.emit(C.TRACK_CHOOSE, { track: null });
    assert.equal((await p.inbox.waitFor(S.PROFILE_UPDATE)).track, null);
  });
});

