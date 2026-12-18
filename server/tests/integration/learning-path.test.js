import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { xpForLevel, topicUnlocked } from '@firetech/shared/constants';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { startHarness } from './harness.js';

let h;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.stop();
});

/** Gives a connected player enough XP for `level`, as if they had played their way there. */
function raiseTo(uid, level) {
  h.profiles.applyMatchSummary({ void: false, rated: false, players: [{ uid, isBot: false, xp: xpForLevel(level), coins: 0, placement: 2 }] });
}

async function queueAlone(p, extra = {}) {
  p.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', ...extra });
  await p.inbox.waitFor(S.QUEUE_STATUS);
  h.clock.advance(46_000); // alone: bots fill the seats
  h.app.service.tickQueues();
  return p.inbox.waitFor(S.MATCH_FOUND);
}

/** Plays `rounds` rounds answering correctly; returns each round's difficulty and topic. */
async function playRounds(p, found, rounds) {
  p.socket.emit(C.MATCH_READY, { matchId: found.matchId });
  const countdown = await p.inbox.waitFor(S.MATCH_COUNTDOWN);
  h.tick(countdown.startsAt - h.clock.now());
  const seen = [];
  for (let i = 0; i < rounds; i++) {
    const start = await p.inbox.waitFor(S.ROUND_START);
    p.socket.emit(C.ANSWER_SUBMIT, {
      matchId: found.matchId,
      roundIndex: start.roundIndex,
      optionId: h.oracle.optionsFor(start.question).correct ?? start.question.options[0].id,
    });
    await p.inbox.waitFor(S.ANSWER_ACK);
    h.tick(31_000);
    const result = await p.inbox.waitFor(S.ROUND_RESULT);
    seen.push({ difficulty: start.difficulty, topic: result.topic });
    if (!result.players.some((x) => x.alive && x.uid !== p.uid)) break; // the bots are out: match over
    h.tick(5_000);
  }
  return seen;
}

describe('the level picks the questions (learning path)', () => {
  test('a new player (level 0) gets the Starter tier: only easy questions, only basic topics', async () => {
    const p = await h.player('100000091', 'newbie');
    const found = await queueAlone(p, { language: 'python' });
    assert.equal(found.difficulty, 'starter');
    const seen = await playRounds(p, found, 12);
    assert.ok(seen.length >= 6, `played ${seen.length} rounds`);
    assert.ok(seen.every((r) => r.difficulty === 'easy'), 'Starter is easy all the way');
    const locked = seen.filter((r) => r.topic && !topicUnlocked('dsa', r.topic, 0));
    assert.deepEqual(locked, [], 'no recursion, hashing or other later topics yet');
  });

  test('a level 15 player gets the Builder tier: the full ramp up to hard', async () => {
    const p = await h.player('100000092', 'builder');
    raiseTo(p.uid, 15);
    const found = await queueAlone(p);
    assert.equal(found.difficulty, 'builder');
  });

  test('players in different tiers never share a match', async () => {
    const rookie = await h.player('100000093', 'rookie');
    const vet = await h.player('100000094', 'veteran');
    raiseTo(vet.uid, 30);
    for (const p of [rookie, vet]) {
      p.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa' });
      await p.inbox.waitFor(S.QUEUE_STATUS);
    }
    h.clock.advance(46_000);
    h.app.service.tickQueues();
    const [a, b] = await Promise.all([rookie.inbox.waitFor(S.MATCH_FOUND), vet.inbox.waitFor(S.MATCH_FOUND)]);
    assert.notEqual(a.matchId, b.matchId);
    assert.deepEqual([a.difficulty, b.difficulty], ['starter', 'solver']);
  });
});
