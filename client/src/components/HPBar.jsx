import { motion, useReducedMotion } from 'framer-motion';

/**
 * HP drains in two layers: the bar drops quickly, a pale lag bar follows
 * behind it so the size of the hit stays visible for a moment.
 */
export default function HPBar({ hp, max = 100, own = false, delay = 0, thin = false }) {
  const reduce = useReducedMotion();
  const pct = Math.max(0, Math.min(100, (hp / max) * 100));
  const color = hp <= 30 ? 'bg-danger' : own ? 'bg-accent' : 'bg-fg/70';
  const t = reduce ? { duration: 0.1 } : { duration: 0.3, delay };
  const lag = reduce ? { duration: 0.1 } : { duration: 0.6, delay: delay + 0.35, ease: 'easeOut' };

  return (
    <div
      className={`relative w-full overflow-hidden bg-line ${thin ? 'h-1.5' : 'h-2.5'}`}
      role="meter"
      aria-label="HP"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={hp}
    >
      <motion.div className="absolute inset-y-0 left-0 bg-fg/30" initial={false} animate={{ width: `${pct}%` }} transition={lag} />
      <motion.div className={`absolute inset-y-0 left-0 ${color}`} initial={false} animate={{ width: `${pct}%` }} transition={t} />
    </div>
  );
}
