import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { CAMPUS } from '@firetech/shared/constants';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { startHarness } from './harness.js';

let h;
const mails = [];
beforeEach(async () => {
  mails.length = 0;
  h = await startHarness({ mailer: { enabled: true, send: async (m) => void mails.push(m) } });
});
afterEach(async () => {
  await h.stop();
});

test('verify a college over sockets, then see the campus boards', async () => {
  h.clock.advance(Date.UTC(2026, 11, 23) - h.clock.now()); // the harness clock starts in 1970
  const p = await h.player('100000601', 'Campus');
  p.socket.emit(C.CAMPUS_VERIFY_START, { email: 'campus@cse.nitk.ac.in', graduationYear: new Date(h.clock.now()).getUTCFullYear() + 2 });
  const sent = await p.inbox.waitFor(S.CAMPUS_CODE_SENT);
  assert.deepEqual([sent.email, sent.college], ['c***@cse.nitk.ac.in', 'nitk.ac.in']);
  const code = mails[0].subject.slice(0, 6);
  assert.match(mails[0].text, new RegExp(code));

  p.socket.emit(C.CAMPUS_VERIFY_CONFIRM, { code: '12ab56' });
  assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'INVALID_PAYLOAD');
  p.socket.emit(C.CAMPUS_VERIFY_CONFIRM, { code });
  assert.equal((await p.inbox.waitFor(S.CAMPUS_VERIFIED)).college, 'nitk.ac.in');
  const profile = await p.inbox.waitFor(S.PROFILE_UPDATE, (v) => v.campus);
  assert.equal(profile.campus.college, 'nitk.ac.in');
  assert.equal(profile.campus.emailHash, undefined, 'the hash never leaves the server');

  p.socket.emit(C.CAMPUS_GET, {});
  const boards = await p.inbox.waitFor(S.CAMPUS_BOARDS);
  assert.deepEqual(boards.you, { college: 'nitk.ac.in', rankedMatches: 0, needed: CAMPUS.COUNT_AFTER_RANKED, counted: false });
  assert.deepEqual([boards.elite, boards.activity, boards.improved], [[], [], []], 'not counted until 20 ranked matches');
});
