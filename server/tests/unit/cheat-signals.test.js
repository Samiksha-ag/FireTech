import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { cheatSignals, summarizeCheatFlags, CHEAT_RULES } from '../../src/game/cheatSignals.js';

/** A summary where `uid` gave these answers ({ correct, latencyMs, clientLagMs }), one per round. */
function summaryOf(answers, { uid = '100000001', isVoid = false, bot = false } = {}) {
  return {
    matchId: 'm1',
    void: isVoid,
    players: [{ uid, isBot: bot }],
    rounds: answers.map((a, i) => ({
      roundIndex: i,
      answers: [{ uid, isBot: bot, questionId: `q${i}`, optionId: a.skip ? null : 'a', correct: Boolean(a.correct), latencyMs: a.latencyMs ?? null, clientLagMs: a.clientLagMs ?? null }],
    })),
  };
}
const kinds = (flags) => flags.flatMap((f) => f.signals.map((s) => s.kind));
const human = (latencyMs, correct = true, clientLagMs = 120) => ({ correct, latencyMs, clientLagMs });

describe('cheat signals', () => {
  test('an honest player is not flagged: a fast answer or two, misses, a steady lag', () => {
    const answers = [human(600), human(700), human(4_000), human(5_500, false), human(3_200), human(9_000), human(2_500, false), human(6_000)];
    assert.deepEqual(cheatSignals(summaryOf(answers)), []);
  });

  test('three correct answers faster than reading the question', () => {
    const [flag] = cheatSignals(summaryOf([human(300), human(450), human(700), human(5_000, false)]));
    assert.deepEqual(flag.signals, [{ kind: 'fast-correct', count: 3, fastestMs: 300 }]);
    assert.deepEqual(flag.stats, { answers: 4, correct: 3, medianMs: 450, fastCorrect: 3 });
  });

  test('every answer right with a median under 2 s, over 8 answers', () => {
    const answers = Array.from({ length: 8 }, (_, i) => human(1_200 + i * 100));
    assert.deepEqual(kinds(cheatSignals(summaryOf(answers))), ['perfect-fast']);
    answers[0] = human(1_200, false);
    assert.deepEqual(cheatSignals(summaryOf(answers)), [], 'one miss and it looks like a strong player');
  });

  test('answers without clientSentAt mean a hand-made client', () => {
    const answers = [human(3_000, true, null), human(4_000, false, null), human(5_000, true, null)];
    assert.deepEqual(kinds(cheatSignals(summaryOf(answers))), ['no-client-time']);
  });

  test('a client clock that jumps within one match', () => {
    const answers = [human(3_000, true, 100), human(4_000, true, 150), human(3_500, false, 9_000), human(5_000, true, 120)];
    const [flag] = cheatSignals(summaryOf(answers));
    assert.deepEqual(flag.signals, [{ kind: 'clock-jumps', spreadMs: 8_900 }]);
    answers[2] = human(3_500, false, 100 + CHEAT_RULES.lagSpreadMs); // exactly the limit: a slow network, not a jump
    assert.deepEqual(cheatSignals(summaryOf(answers)), []);
  });

  test('bots, void matches and unanswered rounds are never flagged', () => {
    const fast = [human(100), human(100), human(100)];
    assert.deepEqual(cheatSignals(summaryOf(fast, { bot: true })), []);
    assert.deepEqual(cheatSignals(summaryOf(fast, { isVoid: true })), []);
    assert.deepEqual(cheatSignals(summaryOf([{ skip: true }, { skip: true }, { skip: true }])), []);
  });

  test('the moderator summary ranks players by flagged matches', () => {
    const at = (d) => new Date(Date.UTC(2026, 11, d));
    const flags = [
      { uid: 'a', matchId: 'm1', ranked: true, at: at(1), signals: [{ kind: 'fast-correct' }] },
      { uid: 'b', matchId: 'm2', ranked: false, at: at(2), signals: [{ kind: 'no-client-time' }] },
      { uid: 'a', matchId: 'm3', ranked: false, at: at(3), signals: [{ kind: 'fast-correct' }, { kind: 'perfect-fast' }] },
    ];
    const [a, b] = summarizeCheatFlags(flags, 10);
    assert.deepEqual(a, { uid: 'a', matches: 2, ranked: 1, signals: { 'fast-correct': 2, 'perfect-fast': 1 }, matchIds: ['m1', 'm3'], lastAt: at(3) });
    assert.equal(b.uid, 'b');
    assert.equal(summarizeCheatFlags(flags, 1).length, 1);
  });
});
