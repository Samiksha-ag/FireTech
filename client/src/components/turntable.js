// The lobby turntable's motion, kept apart from the component so it can be tested.

const FRICTION_PER_MS = 0.996; // velocity kept per millisecond while coasting
const STOP_BELOW = 0.01; // degrees per ms

/** One frame of coasting after a swipe: the new angle and the slower velocity. */
export function spinStep(angle, velocity, dtMs) {
  const dt = Math.min(dtMs, 50); // a stalled tab must not fling the character round
  const next = velocity * FRICTION_PER_MS ** dt;
  return { angle: angle + velocity * dt, velocity: next, done: Math.abs(next) < STOP_BELOW };
}

/** The nearest forward-facing angle (a whole number of turns), so "face forward" takes the short way. */
export function settleAngle(angle) {
  return Math.round(angle / 360) * 360;
}
