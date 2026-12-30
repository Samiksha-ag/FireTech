import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CURRICULUM } from '@firetech/shared/constants';
import { LESSON_FILES, hasLessons, trainingChapters, loadRead, markRead, chapterProgress } from '../src/features/training/trainingText.js';
import { SUBJECTS, subjectOf } from '../src/features/training/subjects.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};

describe('training lessons', () => {
  test('every topic of every arena has notes, with real-life examples', async () => {
    for (const arena of Object.keys(CURRICULUM)) {
      assert.ok(LESSON_FILES[arena], `${arena} has a notes file`);
      const notes = (await LESSON_FILES[arena]()).default;
      const topics = [...trainingChapters(arena).flatMap((c) => c.topics), ...(SUBJECTS[arena] ?? []).flatMap((s) => s.topics)];
      for (const t of topics) {
        const n = notes[t];
        assert.ok(n, `${arena}: no notes for ${t}`);
        for (const f of ['icon', 'title', 'summary']) assert.ok(typeof n[f] === 'string' && n[f].length > 0, `${arena}/${t} ${f}`);
        assert.ok(n.sections.length >= 2, `${arena}/${t} needs at least two sections`);
        assert.ok(n.sections.some((s) => s.example), `${arena}/${t} needs a real-life example`);
        for (const s of n.sections) {
          assert.ok(s.heading && (typeof s.text === 'string' || (Array.isArray(s.text) && s.text.length)), `${arena}/${t}: ${s.heading}`);
          assert.equal(new Set(n.sections.map((x) => x.heading)).size, n.sections.length, `${arena}/${t} headings are unique`);
        }
        assert.ok(n.remember?.length > 0, `${arena}/${t} remember`);
      }
      for (const key of Object.keys(notes)) assert.ok(topics.includes(key), `${arena}: ${key} is not a topic`);
    }
  });

  test('Core CS is split by subject, each topic in exactly one subject, and every chapter topic has a subject', () => {
    const subjects = SUBJECTS['core-cs'];
    assert.deepEqual(subjects.slice(0, 4).map((s) => s.short), ['DBMS', 'CN', 'OS', 'OOP']);
    const all = subjects.flatMap((s) => s.topics);
    assert.equal(new Set(all).size, all.length, 'no topic sits in two subjects');
    for (const t of CURRICULUM['core-cs'].flatMap((c) => c.topics)) assert.ok(subjectOf('core-cs', t), `${t} has a subject`);
    assert.equal(subjectOf('core-cs', 'normalization').short, 'DBMS');
    assert.equal(subjectOf('core-cs', 'os-advanced').short, 'OS');
    assert.equal(subjectOf('dsa', 'stack'), null);
  });

  test('chapters follow the curriculum order, and arenas without lessons are marked', () => {
    assert.deepEqual(trainingChapters('dsa').map((c) => c.title), CURRICULUM.dsa.map((c) => c.title));
    assert.equal(hasLessons('dsa'), true);
    assert.equal(hasLessons('nope'), false);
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
    const ch = trainingChapters('dsa').find((c) => c.key === 'stack');
    assert.equal(chapterProgress('dsa', ch, ['dsa:stack', 'dsa:queue', 'ai:deque']), 2);
  });
});
