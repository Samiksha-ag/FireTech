import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { validateQuestion } from '../../src/services/questionBank.js';
import { buildQuestion, makeRand, pickDistractors, proofOf, pyFloat, pyRound } from '../../scripts/generate-questions/lib.js';
import { cleanupRunners, cppAvailable, javaAvailable, javaProgram, normalizeOutput, pythonAvailable, runAll } from '../../scripts/generate-questions/execute.js';
import { coutDouble } from '../../scripts/generate-questions/templates/cppDsa.js';
import { jsArr } from '../../scripts/generate-questions/templates/jsDsa.js';
import { generate } from '../../scripts/generate-questions/index.js';
import { TEMPLATES } from '../../scripts/generate-questions/templates/index.js';

describe('question generator', () => {
  test('every template yields valid questions: 4 distinct options, one key, a topic and a why', () => {
    for (const t of TEMPLATES) {
      const r = makeRand(11);
      let built = 0;
      for (let i = 0; i < 25; i++) {
        const q = buildQuestion(t, r);
        if (!q) continue;
        built++;
        validateQuestion(q, t.id);
        assert.equal(q.options.length, 4, t.id);
        assert.equal(new Set(q.options.map((o) => o.text)).size, 4, `${t.id}: options are distinct`);
        assert.ok(q.explanation.length > 20, `${t.id}: has an explanation`);
        assert.equal(q.tags[1], 'generated');
        assert.notEqual(q.tags[0], 'generated');
        assert.ok(!q.explanation.includes('undefined') || t.language === 'javascript', `${t.id}: no "undefined" leaking into text`);
      }
      assert.ok(built >= 15, `${t.id}: most variants should build (${built}/25)`);
    }
  });

  test('the same seed gives the same questions', () => {
    const a = TEMPLATES.map((t) => buildQuestion(t, makeRand(3)));
    const b = TEMPLATES.map((t) => buildQuestion(t, makeRand(3)));
    assert.deepEqual(a, b);
  });

  test('a template with few variants is exhausted instead of looping forever', () => {
    const typeOf = TEMPLATES.filter((t) => t.id === 'js-typeof');
    const made = generate({ templates: typeOf, per: 500, rand: makeRand(1), taken: new Set() });
    assert.ok(made.length > 5 && made.length < 30, `got ${made.length}`);
    assert.equal(new Set(made.map((m) => m.q.codeBlock)).size, made.length, 'no duplicates');
  });

  test('a code-free question carries its proof separately and never writes it to the bank', () => {
    const tpl = TEMPLATES.find((t) => t.id === 'cs-bin-to-dec');
    const q = buildQuestion(tpl, makeRand(5));
    assert.equal(q.format, 'mcq');
    assert.equal(q.language, null);
    assert.equal(q.codeBlock, null);
    assert.equal(proofOf(q).language, 'python');
    assert.ok(!('verify' in JSON.parse(JSON.stringify(q))), 'verify stays out of the JSON');
    const sql = buildQuestion(TEMPLATES.find((t) => t.id === 'cs-sql-aggregate'), makeRand(5));
    assert.equal(sql.codeLabel, 'SQL');
    assert.equal(sql.format, 'output-prediction');
  });

  test('a template stops at its max', () => {
    const tpl = TEMPLATES.find((t) => t.id === 'cs-bin-to-dec');
    const made = generate({ templates: [tpl], per: 500, rand: makeRand(1), taken: new Set() });
    assert.equal(made.length, tpl.max);
  });

  test('Python formatting helpers match Python', () => {
    assert.equal(pyFloat(3), '3.0');
    assert.equal(pyFloat(0.6), '0.6');
    assert.equal(pyRound(2.5), 2, 'ties go to even');
    assert.equal(pyRound(3.5), 4);
    assert.equal(pyRound(76.92), 77);
    assert.equal(normalizeOutput('C\r\nA\r\nB\r\n'), 'C A B');
    assert.deepEqual(pickDistractors('5', ['5', '6', '6']), ['6', '4', '7'], 'dedupe, never the answer, numeric fallback');
  });

  test('C++ and Node formatting helpers', () => {
    assert.equal(coutDouble(3.5), '3.5');
    assert.equal(coutDouble(7 / 3), '2.33333', 'six significant digits');
    assert.equal(coutDouble(4), '4', 'no trailing .0, unlike Python');
    assert.equal(jsArr([1, 22]), '[ 1, 22 ]');
    assert.equal(jsArr([]), '[]');
    assert.throws(() => jsArr([1, 2, 3, 4, 5, 6, 7]), /several lines/);
    assert.match(javaProgram('public static void main(String[] args) {}'), /^import java\.util\.\*;\n\npublic class Main \{\npublic static void main/);
  });

  test("each template's model agrees with a real interpreter", async (t) => {
    const hasPython = await pythonAvailable();
    if (!hasPython) t.diagnostic('python not found: Python templates skipped');
    const hasCpp = await cppAvailable();
    if (!hasCpp) t.diagnostic('g++ not found: C++ templates skipped');
    const hasJava = await javaAvailable();
    if (!hasJava) t.diagnostic('java not found: Java templates skipped');
    const r = makeRand(29);
    const sample = [];
    const runnable = { python: hasPython, cpp: hasCpp, java: hasJava, javascript: true };
    for (const tpl of TEMPLATES) {
      // Java compiles every run (~2 s), so one sample each here; `npm run questions` checks them all.
      const samples = tpl.language === 'java' ? 1 : 2;
      for (let i = 0; i < samples; i++) {
        const q = buildQuestion(tpl, r);
        if (q && runnable[proofOf(q).language]) sample.push(q);
      }
    }
    const outputs = await runAll(sample.map(proofOf), 8).finally(cleanupRunners);
    sample.forEach((q, i) => {
      const expected = q.options.find((o) => o.id === q.correctOptionId).text;
      assert.equal(outputs[i], expected, `${q.id}\n${proofOf(q).code}`);
    });
  });
});
