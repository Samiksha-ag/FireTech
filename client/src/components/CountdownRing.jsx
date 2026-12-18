import { useEffect, useRef } from 'react';
import { useNow } from '../lib/useNow.js';
import { play } from '../lib/sound.js';

const SIZE = 64;
const STROKE = 6;
const R = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * R;

/**
 * Drains smoothly; amber at 40 %, red at 15 %. It renders the server's deadline
 * but enforces nothing — a late answer is the server's call.
 */
export default function CountdownRing({ deadlineAt, windowMs, frozen = false, tick = false }) {
  const now = useNow(50, !frozen);
  const total = windowMs ?? Math.max(1, deadlineAt - now);
  const remaining = Math.max(0, deadlineAt - now);
  const fraction = frozen ? 0 : Math.min(1, remaining / total);
  const color = fraction <= 0.15 ? 'var(--color-danger)' : fraction <= 0.4 ? 'var(--color-warn)' : 'var(--color-accent)';
  const seconds = Math.ceil(remaining / 1000);

  // A tick for each of the last five seconds, while you still haven't answered.
  const lastTick = useRef(null);
  useEffect(() => {
    if (!tick || frozen || seconds > 5 || seconds < 1 || lastTick.current === seconds) return;
    lastTick.current = seconds;
    play('tick');
  }, [tick, frozen, seconds]);

  return (
    <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }} role="timer" aria-label={`${seconds} seconds left`}>
      <svg width={SIZE} height={SIZE} className="-rotate-90">
        <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="var(--color-line)" strokeWidth={STROKE} />
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          fill="none"
          stroke={color}
          strokeWidth={STROKE}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - fraction)}
          strokeLinecap="butt"
        />
      </svg>
      <span
        className="absolute inset-0 grid place-items-center font-mono text-xl font-bold tabular-nums"
        style={{ color: frozen ? 'var(--color-muted)' : color }}
      >
        {frozen ? '—' : seconds}
      </span>
    </div>
  );
}
