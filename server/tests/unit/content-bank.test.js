// The whole question bank as shipped: valid, unique, on-curriculum, and the
// compiled concept files in step with their sources.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { CURRICULUM, topicOf } from '@firetech/shared/constants';
import { validateQuestion } from '../../src/services/questionBank.js';
import { parseConcepts, sameKey, SOURCE_DIR, OUT_DIR } from '../../scripts/build-concepts.js';

async function loadBank() {
  const files = (await readdir(OUT_DIR)).filter((f) => f.endsWith('.json')).sort();
  const all = [];
  for (const f of files) for (const q of JSON.parse(await readFile(path.join(OUT_DIR, f), 'utf8'))) all.push({ file: f, q });
  return all;
}

describe('content bank', async () => {
  const bank = await loadBank();

  test('every question is valid', () => {
    for (const { file, q } of bank) validateQuestion(q, `${file} ${q.id}`);
  });

  // Option ids reach the client with the options (only their order is shuffled
  // per player), so the right answer's id must not be predictable in any file.
  test('no option id is the right answer for more than 40% of a file', () => {
    const byFile = new Map();
    for (const { file, q } of bank) {
      const counts = byFile.get(file) ?? new Map();
      counts.set(q.correctOptionId, (counts.get(q.correctOptionId) ?? 0) + 1);
      byFile.set(file, counts);
    }
    for (const [file, counts] of byFile) {
      const total = [...counts.values()].reduce((a, b) => a + b, 0);
      for (const [id, n] of counts) assert.ok(n <= 0.4 * total, `${file}: "${id}" is right in ${n} of ${total}`);
    }
  });

  test('ids are unique across the bank', () => {
    const seen = new Map();
    for (const { file, q } of bank) {
      assert.ok(!seen.has(q.id), `${q.id} in ${file} and ${seen.get(q.id)}`);
      seen.set(q.id, file);
    }
  });

  test('no question appears twice in an arena (ignoring case, spacing and end punctuation)', () => {
    const seen = new Map();
    for (const { file, q } of bank) {
      const key = `${q.arena}\u0001${sameKey(q.prompt, q.codeBlock)}`;
      assert.ok(!seen.has(key), `${file} ${q.id} repeats ${seen.get(key)}`);
      seen.set(key, `${file} ${q.id}`);
    }
  });

  test("every question's topic is on its arena's curriculum, and every chapter has questions", () => {
    for (const [arena, chapters] of Object.entries(CURRICULUM)) {
      const topics = new Set(chapters.flatMap((c) => c.topics));
      const used = new Set();
      for (const { file, q } of bank.filter(({ q }) => q.arena === arena)) {
        const topic = topicOf(q);
        assert.ok(topics.has(topic), `${file} ${q.id}: topic "${topic}" is not on the ${arena} curriculum`);
        used.add(topic);
      }
      for (const c of chapters) assert.ok(c.topics.some((t) => used.has(t)), `${arena} chapter "${c.title}" has no questions`);
    }
  });

  test('compiled concept files match their sources (run `npm run concepts` after editing)', async () => {
    for (const arena of await readdir(SOURCE_DIR)) {
      const files = (await readdir(path.join(SOURCE_DIR, arena))).filter((f) => f.endsWith('.txt')).sort();
      const fromSource = [];
      for (const f of files) fromSource.push(...parseConcepts(await readFile(path.join(SOURCE_DIR, arena, f), 'utf8'), { arena, file: f }));
      const compiled = JSON.parse(await readFile(path.join(OUT_DIR, `${arena}.concepts.json`), 'utf8'));
      assert.deepEqual(compiled, fromSource.map(({ _line, ...q }) => q), `${arena}.concepts.json is stale`);
    }
  });
});

describe('concept source format', () => {
  const one = (body) => parseConcepts(`@topic sql\n@difficulty easy\n\n${body}`, { arena: 'core-cs', file: 't.txt' });

  test('parses a block with code, a label and a multi-line explanation', () => {
    const [q] = one('? What does this return?\n~ SQL\n| SELECT 1 + 1;\n= 2\n- 11\n- 0\n- NULL\n: Adds.\n: Simple.');
    assert.equal(q.format, 'output-prediction');
    assert.equal(q.codeBlock, 'SELECT 1 + 1;');
    assert.equal(q.codeLabel, 'SQL');
    assert.equal(q.explanation, 'Adds. Simple.');
    assert.equal(q.options.find((o) => o.id === q.correctOptionId).text, '2');
    assert.deepEqual(q.tags, ['sql', 'concept']);
    assert.match(q.id, /^c-cs-[0-9a-f]{10}$/);
  });

  test('the same block always gets the same id and option order', () => {
    const block = '? Pick one\n= a\n- b\n- c\n- d\n: Because.';
    assert.deepEqual(one(block), one(block));
  });

  test('rejects malformed blocks with a file:line message', () => {
    assert.throws(() => one('? Pick\n= a\n- b\n- c\n: x'), /t\.txt:4: needs exactly three/);
    assert.throws(() => one('? Pick\n= a\n- a\n- c\n- d\n: x'), /must all differ/);
    assert.throws(() => one('? Pick\n= a\n- b\n- c\n- d'), /missing ": explanation"/);
    assert.throws(() => parseConcepts('@topic cooking\n@difficulty easy\n? P\n= a\n- b\n- c\n- d\n: x', { arena: 'core-cs', file: 't.txt' }), /not in the core-cs curriculum/);
  });

  test('sameKey ignores case, spacing and end punctuation', () => {
    assert.equal(sameKey('What is  a  Byte?', null), sameKey('what is a byte', ''));
    assert.notEqual(sameKey('What is a byte?', 'x'), sameKey('What is a byte?', 'y'));
  });
});
