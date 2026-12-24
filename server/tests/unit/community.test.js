import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { COMMUNITY, cleanSubmission, communityTopics, communityToQuestion, topicOf, xpForLevel } from '@firetech/shared/constants';
import { SERVER_EVENTS as S } from '@firetech/shared/events';
import { CommunityService } from '../../src/services/communityService.js';
import { MemoryCommunityRepo, tallyVotes } from '../../src/repos/memory.js';
import { QuestionBank } from '../../src/services/questionBank.js';
import { FakeClock } from '../../src/lib/clock.js';
import { silentLogger } from '../../src/lib/logger.js';

export const goodSubmission = Object.freeze({
  arena: 'system-design',
  topic: 'caching',
  difficulty: 'medium',
  prompt: '  What does a cache   hit mean? ',
  options: ['The data was found in the cache', 'The cache crashed', 'The database was locked', 'The request timed out'],
  correct: 0,
  explanation: 'A hit means the answer came straight from the cache, without asking the slower store behind it.',
});

describe('a submission', () => {
  test('is tidied up and becomes four options a–d', () => {
    const { ok, question } = cleanSubmission(goodSubmission);
    assert.equal(ok, true);
    assert.equal(question.prompt, 'What does a cache hit mean?');
    assert.deepEqual(question.options.map((o) => o.id), ['a', 'b', 'c', 'd']);
    assert.equal(question.correctOptionId, 'a');
  });

  test('is turned down with a reason a person can fix', () => {
    const why = (patch) => cleanSubmission({ ...goodSubmission, ...patch }).why;
    assert.match(why({ arena: 'dsa' }), /System Design and Cybersecurity/);
    assert.match(why({ topic: 'phishing' }), /topic/, 'a Cybersecurity topic is not a System Design one');
    assert.match(why({ prompt: 'Why?' }), /15–300/);
    assert.match(why({ options: ['Same', 'same', 'Other', 'Third'] }), /same thing/);
    assert.match(why({ options: ['One', 'Two', 'Three'] }), /all 4 options/);
    assert.match(why({ explanation: 'Because.' }), /Explain/);
    assert.ok(communityTopics('cybersecurity').some((t) => t.topic === 'phishing'));
  });

  test('an accepted one is a normal bank question that credits its author', () => {
    const q = communityToQuestion({ id: 'cq-1', author: 'u1', ...cleanSubmission(goodSubmission).question }, 'ana');
    assert.equal(topicOf(q), 'caching', 'the community tag is bookkeeping');
    assert.deepEqual(q.author, { uid: 'u1', username: 'ana' });
    const bank = new QuestionBank([]);
    bank.upsert(q);
    assert.equal(bank.pool('system-design').length, 1);
    assert.equal(bank.pool('mixed-tech').length, 1, 'language-free: Mixed Tech plays it too');
    bank.upsert({ ...q, author: null });
    assert.equal(bank.pool('system-design').length, 1, 'replaced, not added twice');
    assert.equal(bank.byId('cq-1').author, null);
  });
});

describe('votes', () => {
  test('three approvals → ready for the moderator; three rejections → rejected', () => {
    const t = { approvals: 3, rejections: 3 };
    const v = (verdict) => ({ verdict });
    assert.equal(tallyVotes([v('approve'), v('approve')], 'pending', t).status, 'pending');
    assert.deepEqual(tallyVotes([v('approve'), v('reject'), v('approve'), v('approve')], 'pending', t), { approvals: 3, rejections: 1, status: 'ready' });
    assert.equal(tallyVotes([v('reject'), v('reject'), v('reject')], 'pending', t).status, 'rejected');
  });

  test('one vote each, never on your own, never after it was decided', async () => {
    const repo = new MemoryCommunityRepo();
    await repo.add({ id: 'cq-1', author: 'w', ...cleanSubmission(goodSubmission).question, createdAt: 1 });
    const t = { approvals: 2, rejections: 2 };
    assert.equal(await repo.vote('cq-1', 'w', { verdict: 'approve', at: 2 }, t), null, 'your own');
    assert.equal((await repo.vote('cq-1', 'r1', { verdict: 'approve', at: 2 }, t)).approvals, 1);
    assert.equal(await repo.vote('cq-1', 'r1', { verdict: 'approve', at: 3 }, t), null, 'twice');
    assert.equal(await repo.nextForReview('r1'), null, 'nothing left for r1');
    assert.equal((await repo.vote('cq-1', 'r2', { verdict: 'approve', at: 3 }, t)).status, 'ready');
    assert.equal(await repo.vote('cq-1', 'r3', { verdict: 'reject', reason: 'unclear', at: 4 }, t), null, 'decided');
  });
});

function setup({ levels = {} } = {}) {
  const clock = new FakeClock(Date.UTC(2026, 11, 24, 10));
  const repo = new MemoryCommunityRepo();
  const bank = new QuestionBank([]);
  const sent = [];
  let n = 0;
  const profiles = {
    get: (uid) => (uid in levels ? { uid, xp: xpForLevel(levels[uid]) } : null),
    cards: async (uids) => new Map(uids.map((u) => [u, { uid: u, username: `name-${u}` }])),
  };
  const service = new CommunityService({
    repo,
    profiles,
    questionBank: bank,
    out: { toUser: (uid, type, payload) => sent.push({ uid, type, payload }) },
    clock,
    log: silentLogger,
    newId: () => `cq-${String(++n).padStart(12, '0')}`,
  });
  const last = (uid, type) => sent.filter((m) => m.uid === uid && m.type === type).at(-1)?.payload;
  return { service, repo, bank, clock, sent, last };
}

describe('CommunityService', () => {
  test('level 10 to write, three a day; your list shows them and how they are doing', async () => {
    const { service, clock, last } = setup({ levels: { low: 9, w: 10 } });
    assert.equal(await service.submit('low', goodSubmission), 'COMMUNITY_LEVEL');
    for (let i = 0; i < COMMUNITY.SUBMITS_PER_DAY; i++) assert.equal(await service.submit('w', { ...goodSubmission, prompt: `${goodSubmission.prompt} ${i}` }), null);
    assert.equal(await service.submit('w', goodSubmission), 'COMMUNITY_TODAY');
    const list = last('w', S.COMMUNITY_LIST);
    assert.deepEqual([list.items.length, list.today, list.perDay, list.accepted], [3, 3, 3, 0]);
    assert.equal(list.items[0].status, 'pending');
    clock.advance(86_400_000);
    assert.equal(await service.submit('w', goodSubmission), null, 'a new day');
  });

  test('a broken question says why, without sending it', async () => {
    const { service, last, repo } = setup({ levels: { w: 12 } });
    await service.submit('w', { ...goodSubmission, explanation: 'no' });
    assert.equal(last('w', S.ERROR).code, 'COMMUNITY_INVALID');
    assert.match(last('w', S.ERROR).message, /Explain/);
    assert.equal((await repo.mine('w', 10)).length, 0);
  });

  test('level 15 to review; the reviewer sees the answer key but not the author', async () => {
    const { service, last } = setup({ levels: { w: 10, r: 15, low: 14 } });
    await service.submit('w', goodSubmission);
    assert.equal(await service.nextReview('low', {}), 'COMMUNITY_REVIEW_LEVEL');
    await service.nextReview('r', {});
    const { question } = last('r', S.COMMUNITY_REVIEW);
    assert.equal(question.correctOptionId, 'a');
    assert.equal(question.author, undefined);
    assert.equal(question.votes, undefined, 'no peeking at other votes');
    await service.nextReview('w', {});
    assert.equal(last('w', S.COMMUNITY_REVIEW), undefined, 'below level 15: no review at all');
  });

  test('accepted by the moderator: into the bank with its author; a deleted author loses the credit', async () => {
    const { service, repo, bank, clock } = setup({ levels: { w: 10 } });
    await service.submit('w', goodSubmission);
    assert.equal(await service.loadAccepted(), 0);
    await repo.decide('cq-000000000001', 'accepted', { at: clock.now() + 1 });
    assert.equal(await service.loadAccepted(), 1);
    assert.deepEqual(bank.byId('cq-000000000001').author, { uid: 'w', username: 'name-w' });
    assert.equal(await service.loadAccepted(), 0, 'only new ones on the next poll');
    assert.equal(await service.authoredCount('w'), 1);
    service.forget('w');
    assert.equal(bank.byId('cq-000000000001').author, null);
    assert.equal(bank.pool('system-design').length, 1, 'the question itself stays');
  });
});
