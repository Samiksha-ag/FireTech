import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, CURRICULUM, trackProgress, trackById, PLACEMENT } from '@firetech/shared/constants';

describe('learning tracks', () => {
  test('every step is a real chapter, once per track, and every track starts at level 0', () => {
    for (const t of TRACKS) {
      const keys = t.steps.map((s) => `${s.arena}:${s.level}`);
      assert.equal(new Set(keys).size, keys.length, `${t.id} repeats a step`);
      for (const s of t.steps) assert.ok(CURRICULUM[s.arena]?.some((c) => c.level === s.level), `${t.id}: ${s.arena} has no chapter at ${s.level}`);
      assert.equal(t.steps[0].level, 0, `${t.id} must open for a brand-new player`);
      assert.ok(t.name && t.goal);
    }
  });

  test('done by practice or by placement; open up to the learning level; locked above it', () => {
    const track = trackById('placements');
    const fresh = trackProgress(track, { level: 0 });
    assert.deepEqual([fresh.done, fresh.steps[0].state, fresh.steps[1].state, fresh.next.arena], [0, 'open', 'locked', 'dsa']);

    const p = trackProgress(track, { level: 3, chapters: ['dsa:0'], placements: { 'core-cs': { level: 12, at: 0 } } });
    const state = Object.fromEntries(p.steps.map((s) => [`${s.arena}:${s.level}`, [s.state, s.by]]));
    assert.deepEqual(state['dsa:0'], ['done', 'practice']);
    assert.deepEqual(state['dsa:2'], ['open', null], 'level 3 opens it, but playing does not pass it');
    assert.deepEqual(state['core-cs:5'], ['done', 'placement']);
    assert.deepEqual(state['core-cs:12'], ['done', 'placement']);
    assert.deepEqual(state['core-cs:16'], ['locked', null]);
    assert.equal(p.next.level, 2);
    assert.ok(PLACEMENT.MAX_LEVEL >= 12);
  });
});
