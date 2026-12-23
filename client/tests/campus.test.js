import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchReducer, initialState } from '../src/realtime/matchReducer.js';
import { seasonLabel, endsText, youText, scoreText } from '../src/features/campus/campusText.js';
import { SERVER_EVENTS as S } from '@firetech/shared/events';

const me = { uid: '100000001', username: 'ana' };
const ev = (type, payload, receivedAt = 1_000) => ({ type, payload, receivedAt });
const run = (state, ...actions) => actions.reduce(matchReducer, state);

test('asking for a code, a refusal, the code, a wrong try, then verified', () => {
  let s = run(initialState(me), { type: 'local:campusStart' });
  assert.equal(s.campusVerify.pending, true);
  s = run(s, ev(S.ERROR, { code: 'NOT_COLLEGE_EMAIL', message: 'Use your college email' }));
  assert.equal(s.campusVerify, null, 'refused before any code: back to the form');
  assert.equal(s.toast.code, 'NOT_COLLEGE_EMAIL');

  s = run(s, { type: 'local:campusStart' }, ev(S.CAMPUS_CODE_SENT, { email: 'a***@nitk.ac.in', college: 'nitk.ac.in', expiresInMs: 600_000, resendInMs: 60_000 }));
  assert.deepEqual([s.campusVerify.expiresAt, s.campusVerify.resendAt, s.campusVerify.pending], [601_000, 61_000, undefined]);
  s = run(s, { type: 'local:campusConfirm' }, ev(S.ERROR, { code: 'CAMPUS_CODE_WRONG', message: 'wrong' }));
  assert.deepEqual([s.campusVerify.email, s.campusVerify.confirming], ['a***@nitk.ac.in', undefined], 'the code box stays for another try');

  s = run(s, ev(S.CAMPUS_BOARDS, { season: '2026-Q4', endsInMs: 5_000, elite: [], activity: [], improved: [], you: null }));
  assert.equal(s.campus.endsAt, 6_000);
  s = run(s, ev(S.CAMPUS_VERIFIED, { college: 'nitk.ac.in' }));
  assert.deepEqual([s.campusVerify, s.campus.stale], [null, true]);
  assert.match(s.toast.message, /nitk\.ac\.in/);
});

test('campus page text', () => {
  assert.equal(seasonLabel('2026-Q4'), 'Oct–Dec 2026');
  assert.equal(seasonLabel('2027-Q1'), 'Jan–Mar 2027');
  assert.equal(endsText(9 * 86_400_000 - 5), 'ends in 9 days');
  assert.equal(endsText(1000), 'ends today');
  assert.match(youText(null), /Verify your college/);
  assert.match(youText({ college: 'nitk.ac.in', rankedMatches: 19, needed: 20, counted: false }), /1 more ranked match and/);
  assert.match(youText({ college: 'nitk.ac.in', rankedMatches: 25, needed: 20, counted: true }), /You count for nitk\.ac\.in/);
  assert.deepEqual([scoreText('improved', 12), scoreText('improved', -3), scoreText('elite', 1500)], ['+12', '-3', '1500']);
});
