import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { spinStep, settleAngle } from '../src/components/turntable.js';
import { needsTurning, readDevice, goLandscape } from '../src/components/orientation.js';

describe('character turntable', () => {
  test('a swipe coasts forward and slows down', () => {
    const a = spinStep(0, 1, 16);
    assert.equal(a.angle, 16);
    assert.ok(a.velocity < 1 && a.velocity > 0.9);
    assert.equal(a.done, false);
  });

  test('coasting stops once it is slow enough', () => {
    let s = { angle: 0, velocity: 2, done: false };
    let frames = 0;
    while (!s.done && frames < 10_000) {
      s = spinStep(s.angle, s.velocity, 16);
      frames += 1;
    }
    assert.equal(s.done, true);
    assert.ok(frames < 200, `stopped after ${frames} frames`);
  });

  test('a stalled tab does not fling the character round', () => {
    assert.equal(spinStep(0, 1, 5000).angle, 50);
  });

  test('turning left works the same as turning right', () => {
    assert.equal(spinStep(0, -1, 10).angle, -10);
  });

  test('face forward takes the short way to a whole turn', () => {
    assert.equal(settleAngle(0), 0);
    assert.equal(settleAngle(170), 0);
    assert.equal(settleAngle(190), 360);
    assert.equal(settleAngle(-200), -360);
    assert.equal(settleAngle(725), 720);
  });
});

describe('landscape play', () => {
  test('a phone or tablet held upright is asked to turn', () => {
    assert.equal(needsTurning({ coarse: true, portrait: true, shortSide: 390 }), true);
    assert.equal(needsTurning({ coarse: true, portrait: true, shortSide: 820 }), true);
  });

  test('sideways, laptops and big touch screens are left alone', () => {
    assert.equal(needsTurning({ coarse: true, portrait: false, shortSide: 390 }), false);
    assert.equal(needsTurning({ coarse: false, portrait: true, shortSide: 390 }), false);
    assert.equal(needsTurning({ coarse: true, portrait: true, shortSide: 1200 }), false);
  });

  test('reads the device from the window', () => {
    const win = { matchMedia: (q) => ({ matches: q.includes('coarse') || q.includes('portrait') }), innerWidth: 390, innerHeight: 844 };
    assert.deepEqual(readDevice(win), { coarse: true, portrait: true, shortSide: 390 });
  });

  test('goes full screen, then locks landscape where the browser allows it', async () => {
    const calls = [];
    const doc = { fullscreenElement: null, documentElement: { requestFullscreen: async () => calls.push('full') } };
    const scr = { orientation: { lock: async (o) => calls.push(o) } };
    assert.equal(await goLandscape(doc, scr), true);
    assert.deepEqual(calls, ['full', 'landscape']);
  });

  test('a browser that refuses (iPhone, desktop) just stays as it is', async () => {
    const doc = { fullscreenElement: null, documentElement: { requestFullscreen: async () => {} } };
    const scr = { orientation: { lock: async () => Promise.reject(new Error('NotSupportedError')) } };
    assert.equal(await goLandscape(doc, scr), false);
    assert.equal(await goLandscape(doc, {}), false);
  });
});
