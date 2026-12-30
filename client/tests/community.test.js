import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchReducer, initialState } from '../src/realtime/matchReducer.js';
import { gateText, todayText, left, STATUS_TEXT } from '../src/features/community/communityText.js';
import { SERVER_EVENTS as S } from '@firetech/shared/events';

const me = { uid: '100000001', username: 'ana' };
const ev = (type, payload, receivedAt = 1_000) => ({ type, payload, receivedAt });
const run = (state, ...actions) => actions.reduce(matchReducer, state);

test('sending, a refusal keeps the form, then sent; reviewing and voting', () => {
  let s = run(initialState(me), { type: 'local:communitySend' });
  assert.equal(s.communitySending, true);
  s = run(s, ev(S.ERROR, { code: 'COMMUNITY_INVALID', message: 'Explain the answer…' }));
  assert.deepEqual([s.communitySending, s.communitySentAt, s.toast.code], [false, undefined, 'COMMUNITY_INVALID']);
  s = run(s, { type: 'local:communitySend' }, ev(S.COMMUNITY_SUBMITTED, { id: 'cq-1' }, 5_000));
  assert.deepEqual([s.communitySending, s.communitySentAt], [false, 5_000]);
  s = run(s, ev(S.COMMUNITY_LIST, { items: [], today: 1, perDay: 3, accepted: 0 }));
  assert.equal(s.community.today, 1);

  s = run(s, { type: 'local:communityReview' });
  assert.equal(s.communityReview.pending, true);
  s = run(s, ev(S.COMMUNITY_REVIEW, { question: { id: 'cq-9' } }));
  assert.equal(s.communityReview.question.id, 'cq-9');
  s = run(s, ev(S.COMMUNITY_VOTED, { id: 'cq-9', status: 'pending' }));
  assert.deepEqual(s.communityReview, { voted: 'cq-9' });
});

test('a community question in the live Battle Notes carries its author', () => {
  const question = { format: 'mcq', prompt: 'Q', options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }] };
  const s = run(
    initialState(me),
    ev(S.MATCH_FOUND, { matchId: 'm1', mode: 'solo', arena: 'cybersecurity', difficulty: 'learner', ranked: false, players: [{ uid: me.uid, username: 'ana' }] }),
    ev(S.ROUND_START, { roundIndex: 0, totalRounds: 5, difficulty: 'easy', damage: 10, question, deadlineAt: 9_000, serverNow: 1_000 }),
    ev(S.ROUND_RESULT, { roundIndex: 0, players: [], eliminated: [], correctOptionId: 'a', explanation: 'Because.', topic: 'phishing', author: 'writer', you: { correct: false, points: 0, damage: 10, hp: 90 } }),
  );
  assert.equal(s.notes[0].author, 'writer');
});

test('community page text', () => {
  assert.equal(gateText(10, 'write'), null);
  assert.equal(gateText(7, 'write'), 'Writing questions opens at level 10. You are level 7: 3 to go.');
  assert.match(gateText(12, 'review'), /^Voting on questions opens at level 15/);
  assert.equal(todayText({ today: 2, perDay: 3 }), '2 of 3 today');
  assert.equal(left('abc', 10), 7);
  assert.equal(STATUS_TEXT.accepted, '✅ In the game');
});
