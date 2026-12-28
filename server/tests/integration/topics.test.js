// Topic matches: Modes → an arena → one chapter (or the mix, as before).
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { chapterByKey, inChapter, TOPIC_MIN_QUESTIONS, answerTimeMs, ANSWER_TIME } from '@firetech/shared/constants';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { loadQuestionBank } from '../../src/services/questionBank.js';
import { startHarness, CONTENT_DIR } from './harness.js';

let h;
let bank;
beforeEach(async () => {
  h = await startHarness();
  bank ??= await loadQuestionBank(CONTENT_DIR);
});
afterEach(async () => {
  await h.stop();
});

/** The bank's questions that look exactly like what a player was shown. */
const shown = (question) => bank.pool('dsa').filter((q) => q.prompt === question.prompt && (q.codeBlock ?? null) === question.codeBlock);

describe('topic matches', () => {
  test('Hard picked on the arena page: every round is a hard question, timed for it', async () => {
    const ana = await h.player('100000305', 'ana');
    ana.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', topic: 'sorting', difficulty: 'hard' });
    await ana.inbox.waitFor(S.QUEUE_STATUS);
    h.clock.advance(46_000);
    h.app.service.tickQueues();
    const found = await ana.inbox.waitFor(S.MATCH_FOUND);
    assert.equal(found.level, 'hard');
    assert.equal(found.topic.key, 'sorting');
    ana.socket.emit(C.MATCH_READY, { matchId: found.matchId });
    const countdown = await ana.inbox.waitFor(S.MATCH_COUNTDOWN);
    h.tick(countdown.startsAt - h.clock.now());
    const start = await ana.inbox.waitFor(S.ROUND_START);
    assert.equal(start.difficulty, 'hard');
    const q = bank.pool('dsa').find((x) => x.prompt === start.question.prompt && (x.codeBlock ?? null) === start.question.codeBlock);
    assert.equal(q.difficulty, 'hard');
    assert.equal(start.deadlineAt - start.serverNow, answerTimeMs(q), 'the answer time fits the question');
    assert.ok(start.deadlineAt - start.serverNow >= ANSWER_TIME.BASE_MS.hard);
  });

  test('each arena lists its topics with enough questions for a match, in curriculum order', async () => {
    const p = await h.player('100000301', 'ana');
    const { arenas } = await p.inbox.waitFor(S.ARENAS_STATUS);
    const dsa = arenas.find((a) => a.id === 'dsa');
    const keys = dsa.topics.map((t) => t.key);
    assert.ok(keys.includes('dynamic-programming'));
    const dp = dsa.topics.find((t) => t.key === 'dynamic-programming');
    assert.deepEqual({ ...dp, counts: undefined }, { key: 'dynamic-programming', title: 'Dynamic programming', level: 50, counts: undefined });
    assert.equal(dp.counts.easy, 0, 'DP has no easy questions: the arena page greys out Easy for it');
    assert.ok(dp.counts.hard >= 12);
    assert.ok(dsa.counts.easy > 100 && dsa.counts.hard > 100, 'the mix counts every question of the arena');
    assert.ok(!keys.includes('range-queries'), `a chapter with fewer than ${TOPIC_MIN_QUESTIONS} questions is not offered`);
    assert.deepEqual([...dsa.topics].sort((a, b) => a.level - b.level), dsa.topics);
    for (const a of arenas.filter((x) => x.id !== 'mixed-tech')) assert.ok(a.topics.length >= 5, `${a.id} offers topics`);
    assert.deepEqual(arenas.find((a) => a.id === 'mixed-tech')?.topics ?? [], [], 'Mixed Tech is a mix by nature');
  });

  test('a level-0 player can pick Dynamic programming: every round is a DP question, and the match says so', async () => {
    const ana = await h.player('100000302', 'ana');
    ana.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', topic: 'dynamic-programming' });
    await ana.inbox.waitFor(S.QUEUE_STATUS);
    h.clock.advance(46_000); // a lone searcher waits longest before bots fill in (lobbies.test.js)
    h.app.service.tickQueues();
    const found = await ana.inbox.waitFor(S.MATCH_FOUND);
    assert.deepEqual(found.topic, { key: 'dynamic-programming', title: 'Dynamic programming' });
    ana.socket.emit(C.MATCH_READY, { matchId: found.matchId });
    const countdown = await ana.inbox.waitFor(S.MATCH_COUNTDOWN);
    h.tick(countdown.startsAt - h.clock.now());
    const dp = chapterByKey('dsa', 'dynamic-programming');
    const start = await ana.inbox.waitFor(S.ROUND_START);
    assert.ok(shown(start.question).some((q) => inChapter(dp, q)), 'round 1 is from the chosen chapter');
  });

  test('a topic search and a mix search never meet; ranked and unknown topics are refused', async () => {
    const ana = await h.player('100000303', 'ana');
    const ben = await h.player('100000304', 'ben');
    ana.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', topic: 'sorting', ranked: true });
    assert.equal((await ana.inbox.waitFor(S.ERROR)).code, 'TOPIC_UNRANKED');
    ana.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', difficulty: 'hard', ranked: true });
    assert.equal((await ana.inbox.waitFor(S.ERROR)).code, 'TOPIC_UNRANKED', 'ranked is Auto only');
    ana.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', topic: 'dynamic-programming', difficulty: 'easy' });
    assert.equal((await ana.inbox.waitFor(S.ERROR)).code, 'TOPIC_UNAVAILABLE', 'DP has no easy questions');
    ana.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', topic: 'range-queries' });
    assert.equal((await ana.inbox.waitFor(S.ERROR)).code, 'TOPIC_UNAVAILABLE', 'too few questions');
    ana.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'core-cs', topic: 'sorting' });
    assert.equal((await ana.inbox.waitFor(S.ERROR)).code, 'TOPIC_UNAVAILABLE', 'a DSA topic is not a Core CS one');

    ana.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', topic: 'sorting' });
    await ana.inbox.waitFor(S.QUEUE_STATUS);
    ben.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa' });
    await ben.inbox.waitFor(S.QUEUE_STATUS);
    h.clock.advance(46_000); // a lone searcher waits longest before bots fill in (lobbies.test.js)
    h.app.service.tickQueues();
    const [a, b] = await Promise.all([ana.inbox.waitFor(S.MATCH_FOUND), ben.inbox.waitFor(S.MATCH_FOUND)]);
    assert.notEqual(a.matchId, b.matchId);
    assert.equal(a.topic.key, 'sorting');
    assert.equal(b.topic, null, 'the mix, as before');
    assert.ok(!a.players.some((p) => p.uid === ben.uid));
  });
});
