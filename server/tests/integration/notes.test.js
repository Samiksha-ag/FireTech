import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { NOTES_PAGE_MATCHES, NOTES_LIMIT } from '@firetech/shared/constants';
import { startHarness } from './harness.js';

let h;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.stop();
});

/** Real question ids from the bank, so notes resolve. */
const someQuestions = (n) => h.app.service.questionBank.pool('dsa').slice(0, n);

function played(matchId, endedAt, uid, questions, extra = {}) {
  h.persistence.summaries.push({
    matchId,
    arena: 'dsa',
    mode: 'solo',
    void: false,
    endedAt,
    players: [{ uid, isBot: false }, { uid: 'bot-1', isBot: true }],
    rounds: questions.map((q, i) => ({
      roundIndex: i,
      difficulty: q.difficulty,
      answers: [
        { uid, isBot: false, questionId: q.id, optionId: i === 0 ? q.correctOptionId : null, correct: i === 0 },
        { uid: 'bot-1', isBot: true, questionId: q.id, optionId: q.correctOptionId, correct: true },
      ],
    })),
    ...extra,
  });
}

test('saved Battle Notes: your answers from past matches, a page at a time, newest first', async () => {
  const me = await h.player('100000951', 'note_taker');
  const qs = someQuestions(3);
  for (let i = 1; i <= NOTES_PAGE_MATCHES + 2; i++) played(`m${i}`, i * 1_000, me.uid, qs);
  played('void', 99_000, me.uid, qs, { void: true });
  played('theirs', 98_000, '100000952', qs);

  me.socket.emit(C.NOTES_GET, {});
  const first = await me.inbox.waitFor(S.NOTES);
  assert.equal(first.from, null);
  assert.deepEqual(first.matches.map((m) => m.matchId), ['m7', 'm6', 'm5', 'm4', 'm3'], 'newest first; void and others\' matches left out');
  const [right, missed] = first.matches[0].notes;
  assert.deepEqual([right.correct, right.picked, right.correctOptionId], [true, qs[0].correctOptionId, qs[0].correctOptionId]);
  assert.deepEqual([missed.correct, missed.picked], [false, null]);
  assert.equal(right.question.prompt, qs[0].prompt);
  assert.equal(right.explanation, qs[0].explanation ?? null);
  assert.equal(typeof right.topic, 'string');
  assert.equal(first.next, 3_000);

  me.socket.emit(C.NOTES_GET, { before: first.next });
  const second = await me.inbox.waitFor(S.NOTES);
  assert.deepEqual([second.from, second.next, second.matches.map((m) => m.matchId)], [3_000, null, ['m2', 'm1']]);

  for (let i = 0; i < NOTES_LIMIT.capacity; i++) me.socket.emit(C.NOTES_GET, {});
  assert.equal((await me.inbox.waitFor(S.ERROR)).code, 'RATE_LIMITED');
});
