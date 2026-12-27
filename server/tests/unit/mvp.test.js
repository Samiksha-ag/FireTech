import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickMvp } from '../../src/game/mvp.js';

const r = (uid, extra) => ({ uid, isBot: false, score: 0, correct: 0, avgLatencyMs: 3000, placement: 2, left: false, quit: false, ...extra });

test('the MVP has the most points, whoever placed first', () => {
  const winner = r('a', { score: 300, correct: 3, placement: 1 });
  const star = r('b', { score: 420, correct: 4, placement: 3 });
  assert.equal(pickMvp([winner, star]).uid, 'b');
});

test('ties go to more right answers, then the faster average, then the better placement', () => {
  assert.equal(pickMvp([r('a', { score: 200, correct: 2 }), r('b', { score: 200, correct: 3 })]).uid, 'b');
  assert.equal(pickMvp([r('a', { score: 200, correct: 2, avgLatencyMs: 4000 }), r('b', { score: 200, correct: 2, avgLatencyMs: 2500 })]).uid, 'b');
  assert.equal(pickMvp([r('a', { score: 200, correct: 2, avgLatencyMs: null }), r('b', { score: 200, correct: 2, avgLatencyMs: 9000 })]).uid, 'b', 'no answers timed: slowest');
  assert.equal(pickMvp([r('a', { score: 200, correct: 2, placement: 4 }), r('b', { score: 200, correct: 2, placement: 2 })]).uid, 'b');
});

test('nobody who walked out, and nobody with no points', () => {
  assert.equal(pickMvp([r('a', { score: 900, left: true }), r('b', { score: 100 })]).uid, 'b');
  assert.equal(pickMvp([r('a', { score: 900, quit: true }), r('b', { score: 100 })]).uid, 'b');
  assert.equal(pickMvp([r('a'), r('b')]), null);
  assert.equal(pickMvp([]), null);
});
