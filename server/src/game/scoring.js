// Pure functions: points from correctness and speed, HP damage from round number.
import {
  DAMAGE_BASE,
  DAMAGE_RAMP,
  DAMAGE_CAP,
  POINTS_BASE,
  POINTS_SPEED_BONUS,
  STREAK_STEP,
  STREAK_CAP,
} from '@firetech/shared/constants';

/** HP lost for a wrong or missed answer in round `roundNumber` (1-based). */
export function damageForRound(roundNumber) {
  if (!Number.isInteger(roundNumber) || roundNumber < 1) {
    throw new RangeError(`roundNumber must be a positive integer, got ${roundNumber}`);
  }
  return Math.min(DAMAGE_CAP, Math.round(DAMAGE_BASE * (1 + DAMAGE_RAMP * (roundNumber - 1))));
}

/**
 * Points for a correct answer.
 * @param {object} a
 * @param {number} a.remainingMs time left before the displayed deadline when the answer arrived (server-stamped)
 * @param {number} a.windowMs    the round's answer window
 * @param {number} a.streak      consecutive correct answers before this one
 */
export function pointsForAnswer({ remainingMs, windowMs, streak }) {
  const speed = windowMs > 0 ? Math.min(1, Math.max(0, remainingMs / windowMs)) : 0;
  const multiplier = 1 + STREAK_STEP * Math.min(Math.max(0, streak), STREAK_CAP);
  return Math.round((POINTS_BASE + POINTS_SPEED_BONUS * speed) * multiplier);
}
