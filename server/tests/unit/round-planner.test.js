import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchFormatFor, answerTimeMs, ANSWER_TIME, fixedDifficultyFormat } from '@firetech/shared/constants';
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

test('everyone in the match gets the same question each round', () => {
  const plan = buildRoundPlan({ pool: makePool(), playerIds: players, format: matchFormatFor('medium'), rng: mulberry32(11) });
  for (const round of plan.rounds) {
    const ids = new Set(Object.values(round.assignments).map((a) => a.questionId));
    assert.equal(ids.size, 1, `round ${round.roundNumber} has ${ids.size} different questions`);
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

test('a match language gives code in that language, plus language-free questions', () => {
  const pool = makePool(10).flatMap((q) => [
    { ...q, id: `${q.id}-py`, language: 'python' },
    { ...q, id: `${q.id}-cpp`, language: 'cpp' },
    { ...q, id: `${q.id}-mcq` }, // no language: a concept question, fine for everyone
  ]);
  const langs = (language, seed) => {
    const plan = buildRoundPlan({ pool, playerIds: ['a', 'b'], format: matchFormatFor('medium'), language, rng: mulberry32(seed) });
    return new Set(plan.rounds.map((r) => plan.questions[r.assignments.a.questionId].language ?? null));
  };
  const cpp = langs('cpp', 9);
  assert.ok([...cpp].every((l) => l === 'cpp' || l === null), `got ${[...cpp]}`);
  assert.ok(cpp.has('cpp'));
  assert.ok(langs(null, 9).size >= 2, 'no language: the whole pool');
});

test('a language with no questions at a difficulty falls back to the whole pool instead of failing', () => {
  const pool = makePool(6).map((q) => ({ ...q, language: q.difficulty === 'hard' ? 'python' : 'cpp' }));
  const plan = buildRoundPlan({ pool, playerIds: ['a'], format: matchFormatFor('hard'), language: 'cpp', rng: mulberry32(3) });
  assert.equal(plan.rounds.length, 12);
});

test('a topic must be open for every human in the match while open ones remain', () => {
  const pool = makePool(20).map((q, i) => ({ ...q, tags: [i % 2 ? 'recursion' : 'loops'] })); // 10 open per difficulty: enough for 7 rounds
  const topics = (eligible) => {
    const plan = buildRoundPlan({ pool, playerIds: ['new', 'vet'], format: matchFormatFor('easy'), eligible, rng: mulberry32(4) });
    return plan.rounds.map((r) => plan.questions[r.assignments.vet.questionId].tags[0]);
  };
  const always = () => true;
  assert.ok(
    topics({ new: (q) => q.tags[0] === 'loops', vet: always }).every((t) => t === 'loops'),
    'the newer player decides: only topics open for both',
  );
  assert.equal(new Set(topics({ new: always, vet: always })).size, 2, 'both open: both topics');
});

test('when open topics run out, a locked topic beats repeating a question', () => {
  const pool = makePool(10).map((q, i) => ({ ...q, tags: [i < 2 ? 'loops' : 'recursion'] })); // 2 open questions per difficulty
  const plan = buildRoundPlan({ pool, playerIds: ['new'], format: matchFormatFor('easy'), eligible: { new: (q) => q.tags[0] === 'loops' }, rng: mulberry32(5) });
  const ids = plan.rounds.map((r) => r.assignments.new.questionId);
  assert.equal(new Set(ids).size, ids.length, 'no repeats');
});

test('a topic match (loose) fills every round from a small pool: nearest difficulty first, repeats only when it runs out', () => {
  const q = (id, difficulty, language = null) => ({ id, difficulty, language, options: [{ id: 'a' }, { id: 'b' }], correctOptionId: 'a' });
  const pool = [...Array.from({ length: 6 }, (_, i) => q(`e${i}`, 'easy')), ...Array.from({ length: 6 }, (_, i) => q(`h${i}`, 'hard')), q('j1', 'medium', 'java')];
  const plan = buildRoundPlan({ pool, playerIds: players, format: matchFormatFor('medium'), language: 'python', loose: true, rng: mulberry32(3) });
  assert.equal(plan.rounds.length, 12);
  const ids = plan.rounds.map((r) => r.assignments.a.questionId);
  assert.equal(new Set(ids).size, 12, 'twelve questions, no repeats, the Java one left out');
  assert.ok(!ids.includes('j1'));
  assert.deepEqual(ids.slice(0, 3).map((id) => id[0]), ['e', 'e', 'e'], 'easy rounds get easy questions');
  assert.ok(ids.slice(7).every((id) => id[0] === 'h'), 'hard rounds get hard ones');
  assert.equal(plan.rounds[0].difficulty, 'easy', "a round shows its question's own difficulty");
  const tiny = buildRoundPlan({ pool: pool.slice(0, 3), playerIds: players, format: matchFormatFor('medium'), loose: true, rng: mulberry32(3) });
  assert.equal(tiny.rounds.length, 12, 'repeats rather than failing');
  assert.throws(() => buildRoundPlan({ pool: [], playerIds: players, format: matchFormatFor('medium'), loose: true, rng: mulberry32(3) }));
});

test('answer time follows the question: harder and longer questions get more time, within limits', () => {
  const easy = answerTimeMs({ difficulty: 'easy', prompt: 'Short?' });
  const hard = answerTimeMs({ difficulty: 'hard', prompt: 'Short?' });
  assert.ok(hard > easy, 'hard beats easy');
  const code = answerTimeMs({ difficulty: 'easy', prompt: 'What does this print?', codeBlock: Array.from({ length: 10 }, (_, i) => `line ${i}`).join('\n') });
  assert.equal(code - easy, 6 * ANSWER_TIME.PER_CODE_LINE_MS, 'every code line past four adds reading time');
  const huge = answerTimeMs({ difficulty: 'hard', prompt: 'x'.repeat(5000), codeBlock: 'y\n'.repeat(200) });
  assert.equal(huge, Math.min(ANSWER_TIME.MAX_MS, ANSWER_TIME.BASE_MS.hard + ANSWER_TIME.MAX_READING_MS), 'reading time is capped');
  const plan = buildRoundPlan({ pool: makePool(), playerIds: players, format: fixedDifficultyFormat('hard'), rng: mulberry32(5) });
  assert.ok(plan.rounds.every((r) => r.difficulty === 'hard'), 'a picked level holds for every round');
  for (const r of plan.rounds) assert.equal(r.windowMs, answerTimeMs(plan.questions[r.assignments.a.questionId]));
});
