import { tierById } from './learning.js';

// Match engine tuning. Every number the game feel depends on lives here.

export const PHASES = Object.freeze({
  CREATED: 'CREATED',
  LOBBY: 'LOBBY',
  COUNTDOWN: 'COUNTDOWN',
  ROUND_ACTIVE: 'ROUND_ACTIVE',
  ROUND_RESOLVE: 'ROUND_RESOLVE',
  FINISHED: 'FINISHED',
  ABANDONED: 'ABANDONED',
});

export const START_HP = 100;
export const ROUND_CAP = 12;

export const ENGINE_TICK_MS = 250;
export const LOBBY_TIMEOUT_MS = 15_000;
export const COUNTDOWN_MS = 5_000;
/** Countdown used after a server restart, so clients have time to reconnect. */
export const RESUME_COUNTDOWN_MS = 10_000;
export const REVEAL_MS = 4_000;
export const RECONNECT_GRACE_MS = 45_000;
/** Answers arriving this long after the displayed deadline still count (network allowance). */
export const ANSWER_GRACE_MS = 300;

// Damage: D(n) = min(40, 12 * (1 + 0.25 * (n - 1)))
export const DAMAGE_BASE = 12;
export const DAMAGE_RAMP = 0.25;
export const DAMAGE_CAP = 40;

// Cover: a wrong answer costs half the damage if a teammate still in the
// match answered their question right in the same round (Duo and Squad).
export const COVER_FACTOR = 0.5;

// Revive round (Squad, College Wars): a player knocked out by the zone whose team is still
// standing keeps getting the questions. STREAK right in a row brings them back
// with HP, once per match. Revive answers score no points and take no damage.
// Players who left or dropped out can't revive.
export const REVIVE = Object.freeze({ MODES: Object.freeze(['squad', 'war']), STREAK: 2, HP: 30 });

// Points: (100 + 120 * remaining / window) * (1 + 0.1 * min(streak, 5))
export const POINTS_BASE = 100;
export const POINTS_SPEED_BONUS = 120;
export const STREAK_STEP = 0.1;
export const STREAK_CAP = 5;

const WINDOWS_MS = [30_000, 22_000, 15_000];
const ROUND_BANDS = [
  [1, 3],
  [4, 7],
  [8, 12],
];

/**
 * The difficulty a player queues for shifts the whole ramp; every match still
 * gets harder as it goes. Decision taken here, not in the PRD — see README.
 */
const DIFFICULTY_LADDERS = Object.freeze({
  easy: ['easy', 'easy', 'medium'],
  medium: ['easy', 'medium', 'hard'],
  hard: ['medium', 'hard', 'hard'],
});

/**
 * A match format is data, so custom rooms and tournaments can define their own.
 * `key` is a learning tier id (normal play: see learning.js) or a plain
 * difficulty (custom rooms, tournaments, tests).
 */
export function matchFormatFor(key) {
  const ladder = tierById(key)?.ladder ?? DIFFICULTY_LADDERS[key];
  if (!ladder) throw new RangeError(`Unknown difficulty or tier "${key}"`);
  return {
    roundCap: ROUND_CAP,
    bands: ROUND_BANDS.map(([fromRound, toRound], i) => ({
      fromRound,
      toRound,
      windowMs: WINDOWS_MS[i],
      difficulty: ladder[i],
    })),
  };
}

export function bandForRound(format, roundNumber) {
  const band = format.bands.find((b) => roundNumber >= b.fromRound && roundNumber <= b.toRound);
  if (!band) throw new RangeError(`Format has no band for round ${roundNumber}`);
  return band;
}
