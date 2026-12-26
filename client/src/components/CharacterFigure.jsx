import { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { characterById } from '@firetech/shared/constants';
import { Gear } from './CharacterAvatar.jsx';

const BODY = '#0a0e14';
const SHELL = '#121b28';
const HEAD = '#0d131b';
// Characters whose look is a long coat over the suit.
const COATS = new Set(['hood', 'cap']);

/**
 * A FireTech character from head to boots, for the lobby stage. Original art:
 * an armoured suit tinted in the character's colours with a neon rim, the head
 * gear shared with CharacterAvatar, and the code glyph glowing on the chest.
 * Pure SVG, 120 × 220. `idle` makes it breathe; it stays still for players who
 * ask for less motion.
 */
export default function CharacterFigure({ characterId, height = 240, idle = true, locked = false, className = '', title }) {
  const c = characterById(characterId);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const ids = { neon: `fn${uid}`, sheen: `fs${uid}`, plate: `fp${uid}` };
  const neon = `url(#${ids.neon})`;
  const p = c.primary;
  const s = c.secondary;
  const still = useReducedMotion() || !idle;
  const breathe = still ? undefined : { y: [0, -1.8, 0] };
  const sway = (dir) => (still ? undefined : { rotate: [0, dir * 2.5, 0] });
  const loop = (duration, delay = 0) => ({ repeat: Infinity, duration, delay, ease: 'easeInOut' });
  const coat = COATS.has(c.gear);

  return (
    <svg
      viewBox="0 0 120 220"
      height={height}
      width={(height * 120) / 220}
      className={className}
      role="img"
      aria-label={title ?? `${c.name}${locked ? ' (locked)' : ''}`}
      style={locked ? { filter: 'grayscale(1) brightness(0.55)' } : undefined}
    >
      <defs>
        <filter id={ids.neon} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id={ids.sheen} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={p} stopOpacity="0.28" />
          <stop offset="0.4" stopColor={p} stopOpacity="0" />
          <stop offset="1" stopColor={p} stopOpacity="0.12" />
        </linearGradient>
        <linearGradient id={ids.plate} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={s} />
          <stop offset="1" stopColor={SHELL} />
        </linearGradient>
      </defs>

      {/* coat, behind the legs */}
      {coat && (
        <motion.g animate={still ? undefined : { skewX: [0, 1.5, 0] }} transition={loop(3.2)} style={{ originX: '60px', originY: '96px' }}>
          <path d="M39 92 L27 182 L46 176 L60 182 L74 176 L93 182 L81 92 Z" fill={BODY} stroke={p} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M39 92 L27 182 L46 176 L60 182 L74 176 L93 182 L81 92 Z" fill={s} opacity="0.45" />
          <path d="M31 168 L46 163 L60 168 L74 163 L89 168" fill="none" stroke={p} strokeWidth="1" opacity="0.6" />
        </motion.g>
      )}

      {/* legs and boots */}
      <Limb d="M51 132 L49.5 168 L49 196" width={15} p={p} s={s} />
      <Limb d="M69 132 L70.5 168 L71 196" width={15} p={p} s={s} />
      <path d="M46.5 142 L46 160 M73.5 142 L74 160" stroke={p} strokeWidth="1" opacity="0.7" filter={neon} />
      <rect x="43.5" y="163" width="12" height="9" rx="2" fill={`url(#${ids.plate})`} stroke={p} strokeWidth="1.1" />
      <rect x="64.5" y="163" width="12" height="9" rx="2" fill={`url(#${ids.plate})`} stroke={p} strokeWidth="1.1" />
      <path d="M44 129 L76 129 L72 144 L60 149 L48 144 Z" fill={BODY} stroke={p} strokeWidth="1.2" />
      <path d="M44 129 L76 129 L72 144 L60 149 L48 144 Z" fill={s} opacity="0.35" />
      <path d="M40 193 L58 193 L59 206 Q59 211 54 211 L38 211 Q33.5 211 35 206 Z" fill={`url(#${ids.plate})`} stroke={p} strokeWidth="1.4" />
      <path d="M62 193 L80 193 L85 206 Q86.5 211 82 211 L66 211 Q61 211 61 206 Z" fill={`url(#${ids.plate})`} stroke={p} strokeWidth="1.4" />
      <path d="M36.5 208.5 L57.5 208.5 M62.5 208.5 L84 208.5" stroke={p} strokeWidth="1.5" filter={neon} />

      <motion.g animate={breathe} transition={loop(3.2)}>
        {/* neck and torso */}
        <rect x="53" y="58" width="14" height="16" fill={BODY} stroke={p} strokeWidth="1" />
        <path d="M34 77 C42 69.5 78 69.5 86 77 L82 104 C80 116 78 123 76 130 L44 130 C42 123 40 116 38 104 Z" fill={BODY} stroke={p} strokeWidth="1.5" />
        <path d="M34 77 C42 69.5 78 69.5 86 77 L82 104 C80 116 78 123 76 130 L44 130 C42 123 40 116 38 104 Z" fill={s} opacity="0.4" />
        <path d="M34 77 C42 69.5 78 69.5 86 77 L82 104 C80 116 78 123 76 130 L44 130 C42 123 40 116 38 104 Z" fill={`url(#${ids.sheen})`} />
        <path d="M45 81 L75 81 L72 108 L60 116 L48 108 Z" fill={`url(#${ids.plate})`} stroke={p} strokeWidth="1.1" />
        <path d="M49 112 L60 119.5 L71 112" fill="none" stroke={p} strokeWidth="0.9" opacity="0.6" />
        <path d="M49 71.5 L60 80 L71 71.5" fill="none" stroke={p} strokeWidth="1.3" opacity="0.8" />
        <circle cx="60" cy="98" r="10" fill={p} opacity="0.12" />
        <text x="60" y="102.5" textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontWeight="800" fontSize="12" fill={p} filter={neon}>
          {c.glyph}
        </text>
        <rect x="43" y="124.5" width="34" height="7" rx="1" fill={SHELL} stroke={p} strokeWidth="1" />
        <rect x="56.5" y="125.5" width="7" height="5" fill={p} filter={neon} />

        {/* arms swing a little, each from its shoulder */}
        <motion.g style={{ originX: '33px', originY: '82px' }} animate={sway(1)} transition={loop(3.2)}>
          <Limb d="M33 84 L28.5 110 L27 131" width={12.5} p={p} s={s} />
          <path d="M25 106 L33 109" stroke={p} strokeWidth="2" filter={neon} />
          <circle cx="27" cy="135" r="6.5" fill={`url(#${ids.plate})`} stroke={p} strokeWidth="1.3" />
        </motion.g>
        <motion.g style={{ originX: '87px', originY: '82px' }} animate={sway(-1)} transition={loop(3.2)}>
          <Limb d="M87 84 L91.5 110 L93 131" width={12.5} p={p} s={s} />
          <path d="M95 106 L87 109" stroke={p} strokeWidth="2" filter={neon} />
          <circle cx="93" cy="135" r="6.5" fill={`url(#${ids.plate})`} stroke={p} strokeWidth="1.3" />
        </motion.g>
        <path d="M24 84 C24 74 32 71 40 72 L45 78 C44 84 38 88 30 88 Z" fill={`url(#${ids.plate})`} stroke={p} strokeWidth="1.4" />
        <path d="M96 84 C96 74 88 71 80 72 L75 78 C76 84 82 88 90 88 Z" fill={`url(#${ids.plate})`} stroke={p} strokeWidth="1.4" />
        <path d="M27 80 L40 76 M93 80 L80 76" stroke={p} strokeWidth="1.2" opacity="0.8" filter={neon} />

        {/* head: the portrait's gear, a little bigger, on the figure's centre line */}
        <g transform="translate(60 45) scale(1.12) translate(-50 -45)">
          <motion.g animate={breathe} transition={loop(3.2, 0.15)}>
            <ellipse cx="50" cy="45" rx="16.5" ry="19" fill={HEAD} stroke={p} strokeWidth="1.4" />
            <Gear gear={c.gear} p={p} s={s} neon={neon} />
          </motion.g>
        </g>
      </motion.g>
    </svg>
  );
}

/** An arm or leg: a limb tinted in the character's colour with a neon rim, drawn as round strokes. */
function Limb({ d, width, p, s }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={p} strokeWidth={width + 2.8} />
      <path d={d} stroke={BODY} strokeWidth={width} />
      <path d={d} stroke={s} strokeWidth={width} opacity="0.45" />
      <path d={d} stroke={p} strokeWidth={width * 0.18} opacity="0.25" transform="translate(-2 0)" />
    </g>
  );
}
