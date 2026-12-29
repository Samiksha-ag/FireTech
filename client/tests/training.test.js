import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CURRICULUM } from '@firetech/shared/constants';
import { LESSON_FILES, hasLessons, trainingChapters, loadRead, markRead } from '../src/features/training/trainingText.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};

describe('training lessons', () => {
  test('every arena with lessons has a lesson for each of its chapters', async () => {
    for (const arena of Object.keys(LESSON_FILES)) {
      const lessons = (await LESSON_FILES[arena]()).default;
      const chapters = trainingChapters(arena);
      assert.ok(chapters.length > 0, arena);
      for (const c of chapters) {
        const l = lessons[c.key];
        assert.ok(l, `${arena}: no lesson for ${c.key}`);
        assert.ok(l.intro?.length > 10, `${c.key} intro`);
        assert.ok(l.cards.length >= 2, `${c.key} needs at least two cards`);
        for (const card of l.cards) {
          for (const f of ['icon', 'title', 'idea', 'example']) assert.ok(typeof card[f] === 'string' && card[f].length > 0, `${c.key}: ${card.title} ${f}`);
          assert.ok(Array.isArray(card.points) && card.points.length > 0, `${c.key}: ${card.title} points`);
        }
      }
      for (const key of Object.keys(lessons)) assert.ok(chapters.some((c) => c.key === key), `${arena}: ${key} is not a chapter`);
    }
  });

  test('chapters follow the curriculum order, and arenas without lessons are marked', () => {
    assert.deepEqual(trainingChapters('dsa').map((c) => c.title), CURRICULUM.dsa.map((c) => c.title));
    assert.equal(hasLessons('dsa'), true);
    assert.equal(hasLessons('ai'), false);
    assert.deepEqual(trainingChapters('nope'), []);
  });

  test('read chapters are remembered once, and bad saved data is ignored', () => {
    const s = memory();
    assert.deepEqual(loadRead(s), []);
    markRead('dsa', 'stack', s);
    assert.deepEqual(markRead('dsa', 'stack', s), ['dsa:stack']);
    s.setItem('firetech.training.read', '{oops');
    assert.deepEqual(loadRead(s), []);
    s.setItem('firetech.training.read', '[1,"dsa:heaps"]');
    assert.deepEqual(loadRead(s), ['dsa:heaps']);
  });
});
