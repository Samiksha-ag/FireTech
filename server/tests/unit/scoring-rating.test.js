import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { damageForRound, pointsForAnswer } from '../../src/game/scoring.js';
import {
  ratingDeltas,
  kFactor,
  rankFor,
  applyTierFloor,
  seasonReset,
  xpForMatch,
  coinsForMatch,
  xpForLevel,
  levelForXp,
} from '../../src/game/rating.js';
import { MAX_LEVEL, levelProgress } from '@firetech/shared/constants';

describe('scoring', () => {
  test('damage ramps with the round and caps at 40', () => {
    assert.deepEqual([1, 5, 10, 11, 12].map(damageForRound), [12, 24, 39, 40, 40]);
    assert.throws(() => damageForRound(0), RangeError);
  });

  test('points reward speed and streaks', () => {
    assert.equal(pointsForAnswer({ remainingMs: 30_000, windowMs: 30_000, streak: 0 }), 220);
    assert.equal(pointsForAnswer({ remainingMs: 0, windowMs: 30_000, streak: 0 }), 100);
    assert.equal(pointsForAnswer({ remainingMs: -200, windowMs: 30_000, streak: 0 }), 100);
    assert.equal(pointsForAnswer({ remainingMs: 30_000, windowMs: 30_000, streak: 5 }), 330);
    assert.equal(pointsForAnswer({ remainingMs: 30_000, windowMs: 30_000, streak: 9 }), 330, 'streak bonus caps at 5');
  });
});

describe('rating', () => {
  test('rating deltas across an 8-player match sum to roughly zero', () => {
    const ratings = [1390, 1210, 1300, 1255, 1380, 1225, 1340, 1270];
    const placements = [3, 1, 8, 5, 2, 7, 4, 6];
    const players = ratings.map((rating, i) => ({ uid: `p${i}`, rating, placement: placements[i], rankedMatches: 50 }));
    const deltas = ratingDeltas(players);
    const sum = [...deltas.values()].reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sum) <= players.length / 2, `sum was ${sum}`);
    assert.ok(deltas.get('p1') > 0, 'the winner gains');
    assert.ok(deltas.get('p2') < 0, 'last place loses');
  });

  test('K starts high during placements and settles as rating climbs', () => {
    assert.equal(kFactor({ rating: 1200, rankedMatches: 3 }), 60);
    assert.equal(kFactor({ rating: 1200, rankedMatches: 30 }), 40);
    assert.equal(kFactor({ rating: 1600, rankedMatches: 30 }), 28);
    assert.equal(kFactor({ rating: 1900, rankedMatches: 30 }), 20);
  });

  test('rank tiers and divisions', () => {
    assert.equal(rankFor(1050).tier, 'Bronze');
    assert.equal(rankFor(1100).label, 'Silver III');
    assert.equal(rankFor(1200).label, 'Silver I');
    assert.equal(rankFor(1250).label, 'Gold III');
    assert.equal(rankFor(2000).label, 'Legend');
  });

  test('a player cannot fall below the floor of the best tier reached this season', () => {
    assert.equal(applyTierFloor(1380, 1460), 1400);
    assert.equal(applyTierFloor(1050, 1080), 1050, 'Bronze has no floor');
  });

  test('season soft reset pulls ratings 40% toward the start', () => {
    assert.equal(seasonReset(2100), 1740);
    assert.equal(seasonReset(1200), 1200);
    assert.equal(seasonReset(1000), 1080);
  });
});

describe('progression', () => {
  test('XP follows the formula and its multipliers', () => {
    assert.equal(xpForMatch({ correct: 10, placement: 1 }), 450);
    assert.equal(xpForMatch({ correct: 10, placement: 1, vsBots: true }), 180);
    assert.equal(xpForMatch({ correct: 10, placement: 1, inMatchWindow: true }), 675);
  });

  test('coins are a fifth of XP plus a win bonus', () => {
    assert.equal(coinsForMatch({ xp: 450, placement: 1 }), 140);
    assert.equal(coinsForMatch({ xp: 95, placement: 8 }), 19);
  });

  test('levels start at 0, and each one costs more XP than the last', () => {
    assert.equal(levelForXp(0), 0);
    assert.equal(xpForLevel(1), 100, 'level 1 after about one good match');
    assert.equal(xpForLevel(5), 1119, 'the ranked gate');
    assert.equal(levelForXp(1118), 4);
    assert.equal(levelForXp(1119), 5);
    assert.equal(xpForLevel(100), 100_000, 'the top level: a long road, but within reach');
    for (const level of [0, 2, 10, 20, 50, 99, 100]) assert.equal(levelForXp(xpForLevel(level)), level);
    const step = (l) => xpForLevel(l + 1) - xpForLevel(l);
    for (let l = 0; l < 98; l++) assert.ok(step(l + 1) > step(l), `level ${l + 2} costs more than level ${l + 1}`);
  });

  test('level 100 is the top: XP keeps counting, the bar stays full', () => {
    assert.equal(MAX_LEVEL, 100);
    assert.equal(levelForXp(5_000_000), 100);
    const top = levelProgress(150_000);
    assert.deepEqual([top.level, top.max, top.fraction, top.needed], [100, true, 1, null]);
    assert.equal(levelProgress(99_999).max, false);
  });
});
