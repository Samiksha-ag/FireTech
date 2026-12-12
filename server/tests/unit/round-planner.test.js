import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchFormatFor } from '@firetech/shared/constants';
import { buildRoundPlan } from '../../src/game/RoundPlanner.js';
import { planBotPerformances } from '../../src/game/bots/BotDirector.js';
import { mulberry32 } from '../../src/game/random.js';
import { makePool } from '../helpers.js';

const players = ['a', 'b', 'c', 'd'];

test('no player sees the same question twice in a match, and difficulty follows the ramp', () => {
  const plan = buildRoundPlan({ pool: makePool(), playerIds: players, format: matchFormatFor('medium'), rng: mulberry32(1) });
  assert.equal(plan.rounds.length, 12);
  assert.deepEqual(
    plan.rounds.map((r) => r.difficulty),
    ['easy', 'easy', 'easy', 'medium', 'medium', 'medium', 'medium', 'hard', 'hard', 'hard', 'hard', 'hard'],
  );
  for (const uid of players) {
    const ids = plan.rounds.map((r) => r.assignments[uid].questionId);
    assert.equal(new Set(ids).size, ids.length);
  }
});

test('option order is a per-player permutation of the real options', () => {
  const plan = buildRoundPlan({ pool: makePool(), playerIds: players, format: matchFormatFor('easy'), rng: mulberry32(2) });
  for (const round of plan.rounds) {
    for (const { questionId, optionOrder } of Object.values(round.assignments)) {
      const real = plan.questions[questionId].options.map((o) => o.id).sort();
      assert.deepEqual([...optionOrder].sort(), real);
    }
  }
});

test('recently seen questions are avoided when the pool allows it', () => {
  const seen = Array.from({ length: 25 }, (_, i) => `easy-${i}`);
  const plan = buildRoundPlan({
    pool: makePool(),
    playerIds: ['a'],
    format: matchFormatFor('medium'),
    recentlySeen: { a: seen },
    rng: mulberry32(3),
  });
  for (const round of plan.rounds.slice(0, 3)) assert.ok(!seen.includes(round.assignments.a.questionId));
});

test('a small pool still yields a full plan by reusing questions', () => {
  const plan = buildRoundPlan({ pool: makePool(2), playerIds: players, format: matchFormatFor('hard'), rng: mulberry32(4) });
  assert.equal(plan.rounds.length, 12);
});

test('a missing difficulty and a broken answer key are both refused', () => {
  const onlyEasy = makePool().filter((q) => q.difficulty === 'easy');
  assert.throws(
    () => buildRoundPlan({ pool: onlyEasy, playerIds: players, format: matchFormatFor('medium'), rng: mulberry32(5) }),
    /no "medium" questions/,
  );
  const broken = makePool();
  broken[0] = { ...broken[0], correctOptionId: 'nope' };
  assert.throws(
    () => buildRoundPlan({ pool: broken, playerIds: players, format: matchFormatFor('easy'), rng: mulberry32(6) }),
    /correctOptionId/,
  );
});

test('bots replay recorded performances when they exist, and fall back to question stats otherwise', () => {
  const plan = buildRoundPlan({ pool: makePool(), playerIds: ['bot'], format: matchFormatFor('easy'), rng: mulberry32(7) });
  const firstQ = plan.rounds[0].assignments.bot.questionId;
  const perf = planBotPerformances({
    plan,
    botUid: 'bot',
    rng: mulberry32(8),
    recordings: { [firstQ]: [{ correct: true, latencyMs: 4321 }] },
  });
  assert.deepEqual(perf[0], { correct: true, latencyMs: 4321, source: 'replay' });
  for (const [i, p] of perf.slice(1).entries()) {
    assert.equal(p.source, 'stats');
    assert.ok(p.latencyMs >= 1200 && p.latencyMs <= plan.rounds[i + 1].windowMs);
  }
});
