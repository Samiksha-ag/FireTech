import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { xpForLevel } from '@firetech/shared/constants';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { startHarness } from './harness.js';

let h;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.stop();
});

const submission = {
  arena: 'cybersecurity',
  topic: 'phishing',
  difficulty: 'easy',
  prompt: 'An email asks you to "verify your password" through a link. What is the safest move?',
  options: ['Open the site yourself, not through the link', 'Click the link and log in quickly', 'Reply with your password', 'Forward it to friends'],
  correct: 0,
  explanation: 'Typing the address yourself means a look-alike link can never catch your password.',
};

/** A connected dev player at `level`. */
async function playerAt(uid, name, level) {
  const p = await h.player(uid, name);
  await p.inbox.waitFor(S.PROFILE_UPDATE);
  h.profiles.applyMatchSummary({ rated: false, endedAt: h.clock.now(), players: [{ uid, isBot: false, xp: xpForLevel(level), coins: 0, placement: 2 }] });
  return p;
}

test('write, three reviews, the moderator accepts, and it is in the game with its author', async () => {
  const writer = await playerAt('100001001', 'Writer', 10);
  writer.socket.emit(C.COMMUNITY_SUBMIT, { ...submission, correct: 7 });
  assert.equal((await writer.inbox.waitFor(S.ERROR)).code, 'INVALID_PAYLOAD');
  writer.socket.emit(C.COMMUNITY_SUBMIT, submission);
  const { id } = await writer.inbox.waitFor(S.COMMUNITY_SUBMITTED);
  assert.equal((await writer.inbox.waitFor(S.COMMUNITY_LIST)).items[0].status, 'pending');

  writer.socket.emit(C.COMMUNITY_REVIEW_NEXT, {});
  assert.equal((await writer.inbox.waitFor(S.ERROR)).code, 'COMMUNITY_REVIEW_LEVEL');

  for (let i = 0; i < 3; i++) {
    const r = await playerAt(`10000101${i}`, `Reviewer${i}`, 15);
    r.socket.emit(C.COMMUNITY_REVIEW_NEXT, { arena: 'cybersecurity' });
    const { question } = await r.inbox.waitFor(S.COMMUNITY_REVIEW);
    assert.equal(question.id, id);
    r.socket.emit(C.COMMUNITY_VOTE, { id, verdict: 'reject' });
    assert.equal((await r.inbox.waitFor(S.ERROR)).code, 'INVALID_PAYLOAD', 'a rejection needs a reason');
    r.socket.emit(C.COMMUNITY_VOTE, { id, verdict: 'approve' });
    const voted = await r.inbox.waitFor(S.COMMUNITY_VOTED);
    assert.equal(voted.status, i < 2 ? 'pending' : 'ready');
    r.socket.emit(C.COMMUNITY_VOTE, { id, verdict: 'approve' });
    assert.equal((await r.inbox.waitFor(S.ERROR)).code, 'COMMUNITY_GONE');
  }

  const bank = h.app.community.questionBank;
  assert.equal(bank.byId(id), null, 'not live before the moderator says so');
  await h.app.community.repo.decide(id, 'accepted', { at: h.clock.now() }); // what `npm run community -- accept` does
  assert.equal(await h.app.community.loadAccepted(), 1);
  assert.deepEqual(bank.byId(id).author, { uid: writer.uid, username: 'Writer' });
  assert.ok(bank.pool('cybersecurity').some((q) => q.id === id), 'in the arena now');

  writer.socket.emit(C.COMMUNITY_MINE, {});
  const mine = await writer.inbox.waitFor(S.COMMUNITY_LIST, (l) => l.accepted === 1);
  assert.equal(mine.items[0].status, 'accepted');
  const viewer = await playerAt('100001020', 'Viewer', 1);
  viewer.socket.emit(C.PROFILE_GET, { uid: writer.uid });
  assert.equal((await viewer.inbox.waitFor(S.PROFILE_VIEW)).player.authored, 1, 'the Author badge');
});
