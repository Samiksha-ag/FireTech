import { useId } from 'react';
import { characterById } from '@firetech/shared/constants';

const BODY = '#0a0e14';
const SHELL = '#111925';

/**
 * Original FireTech character portraits: a dark silhouette with a neon rim,
 * glowing visor or eyes, and a code glyph on the chest. Pure SVG, so it is
 * crisp at any size and costs nothing to ship.
 */
export default function CharacterAvatar({ characterId, size = 64, className = '', locked = false, title }) {
  const c = characterById(characterId);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const ids = { bg: `bg${uid}`, glow: `gl${uid}`, neon: `ne${uid}` };
  const p = c.primary;

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={title ?? `${c.name}${locked ? ' (locked)' : ''}`}
      style={locked ? { filter: 'grayscale(1) brightness(0.55)' } : undefined}
    >
      <defs>
        <linearGradient id={ids.bg} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.secondary} stopOpacity="0.95" />
          <stop offset="1" stopColor="#07090d" />
        </linearGradient>
        <radialGradient id={ids.glow} cx="0.5" cy="0.42" r="0.5">
          <stop offset="0" stopColor={p} stopOpacity="0.5" />
          <stop offset="1" stopColor={p} stopOpacity="0" />
        </radialGradient>
        <filter id={ids.neon} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect width="100" height="100" fill={`url(#${ids.bg})`} />
      <g stroke={p} strokeWidth="0.8" opacity="0.14">
        <line x1="-10" y1="30" x2="40" y2="-20" />
        <line x1="-10" y1="55" x2="65" y2="-20" />
        <line x1="40" y1="110" x2="110" y2="40" />
        <line x1="62" y1="110" x2="110" y2="62" />
      </g>
      <circle cx="50" cy="44" r="36" fill={`url(#${ids.glow})`} />

      {/* body */}
      <path d="M8 100 C10 80 26 71 50 71 C74 71 90 80 92 100 Z" fill={BODY} stroke={p} strokeWidth="1.4" />
      <path d="M36 74 L50 85 L64 74" fill="none" stroke={p} strokeWidth="1.2" opacity="0.6" />
      <text
        x="50"
        y="97"
        textAnchor="middle"
        fontFamily="ui-monospace, Consolas, monospace"
        fontWeight="800"
        fontSize="9"
        fill={p}
        filter={`url(#${ids.neon})`}
      >
        {c.glyph}
      </text>
      <path d="M43 58 L43 72 L57 72 L57 58 Z" fill={BODY} />

      {/* head */}
      <ellipse cx="50" cy="45" rx="16.5" ry="19" fill="#0d131b" stroke={p} strokeWidth="1.4" />
      <Gear gear={c.gear} p={p} s={c.secondary} neon={`url(#${ids.neon})`} />
    </svg>
  );
}

function Eyes({ p, neon }) {
  return (
    <g fill={p} filter={neon}>
      <rect x="40" y="45" width="6.5" height="2.4" rx="1" />
      <rect x="53.5" y="45" width="6.5" height="2.4" rx="1" />
    </g>
  );
}

/** The head gear of each character, drawn on a 100 × 100 head centred at (50, 45). CharacterFigure reuses it. */
export function Gear({ gear, p, s, neon }) {
  switch (gear) {
    case 'helmet':
      return (
        <g>
          <path d="M31.5 48 C31 27 40 21 50 21 C60 21 69 27 68.5 48 L66 48 L66 53 L34 53 L34 48 Z" fill={SHELL} stroke={p} strokeWidth="1.4" />
          <path d="M50 21 L50 31" stroke={p} strokeWidth="2" />
          <path d="M35 40 L65 40 L63 49 L37 49 Z" fill={p} opacity="0.9" filter={neon} />
          <path d="M38 42 L52 42" stroke="#fff" strokeWidth="1" opacity="0.6" />
        </g>
      );
    case 'hood':
      return (
        <g>
          <path d="M22 72 C20 44 30 17 50 15 C70 17 80 44 78 72 C70 60 62 56 50 56 C38 56 30 60 22 72 Z" fill={BODY} stroke={p} strokeWidth="1.4" />
          <ellipse cx="50" cy="46" rx="12.5" ry="14" fill="#04060a" />
          <Eyes p={p} neon={neon} />
        </g>
      );
    case 'headset':
      return (
        <g>
          <path d="M33 41 C32 23 68 23 67 41 C62 32 38 32 33 41 Z" fill={s} />
          <path d="M31 47 C31 20 69 20 69 47" fill="none" stroke={p} strokeWidth="2.5" />
          <rect x="26" y="40" width="8" height="13" rx="3" fill={SHELL} stroke={p} strokeWidth="1.2" />
          <rect x="66" y="40" width="8" height="13" rx="3" fill={SHELL} stroke={p} strokeWidth="1.2" />
          <path d="M30 53 C30 61 38 63 44 62" fill="none" stroke={p} strokeWidth="1.5" />
          <circle cx="44" cy="62" r="1.8" fill={p} filter={neon} />
          <Eyes p={p} neon={neon} />
        </g>
      );
    case 'cap':
      return (
        <g>
          <path d="M32.5 38 C33 23 67 23 67.5 38 Z" fill={s} stroke={p} strokeWidth="1.2" />
          <path d="M30 38 L72 38 L81 41.5 L30 41.5 Z" fill={p} opacity="0.9" />
          <Eyes p={p} neon={neon} />
          <path d="M44 55 L56 55" stroke={p} strokeWidth="1" opacity="0.5" />
        </g>
      );
    case 'visor':
      return (
        <g>
          <path d="M33.5 41 C33 21 67 21 66.5 41 C60 30 40 30 33.5 41 Z" fill="#1a1230" stroke={p} strokeWidth="1" />
          <path d="M31.5 40 Q50 34.5 68.5 40 L66 50.5 Q50 54.5 34 50.5 Z" fill={p} opacity="0.85" filter={neon} />
          <path d="M36 42 Q46 39 56 40.5" fill="none" stroke="#fff" strokeWidth="1" opacity="0.55" />
        </g>
      );
    case 'mohawk':
      return (
        <g>
          <path d="M43 29 L45 9 L49.5 26 L53.5 6 L56 27 L61 13 L59.5 31 Z" fill={p} filter={neon} />
          <g fill={p} filter={neon}>
            <rect x="39.5" y="45" width="7" height="2.4" rx="1" />
            <rect x="54.5" y="43.5" width="6" height="4.5" rx="1" />
          </g>
          <rect x="26" y="50" width="11" height="1.6" fill={p} opacity="0.7" />
          <rect x="64" y="37" width="13" height="1.6" fill={p} opacity="0.7" />
          <rect x="62" y="57" width="8" height="1.6" fill={p} opacity="0.5" />
        </g>
      );
    case 'halo':
      return (
        <g>
          <ellipse cx="50" cy="19" rx="15" ry="4" fill="none" stroke={p} strokeWidth="2.2" filter={neon} />
          <path d="M34 38 C35 27 65 27 66 38 C58 33 42 33 34 38 Z" fill={s} />
          <g fill={p} filter={neon}>
            <circle cx="43.5" cy="46" r="2.3" />
            <circle cx="56.5" cy="46" r="2.3" />
          </g>
        </g>
      );
    case 'antenna':
      return (
        <g>
          <line x1="50" y1="27" x2="50" y2="12" stroke={p} strokeWidth="1.5" />
          <circle cx="50" cy="10.5" r="3.2" fill={p} filter={neon} />
          <circle cx="43" cy="45.5" r="5" fill={SHELL} stroke={p} strokeWidth="1.3" />
          <circle cx="57" cy="45.5" r="5" fill={SHELL} stroke={p} strokeWidth="1.3" />
          <g fill={p} filter={neon}>
            <circle cx="43" cy="45.5" r="2" />
            <circle cx="57" cy="45.5" r="2" />
          </g>
          <line x1="48" y1="45.5" x2="52" y2="45.5" stroke={p} strokeWidth="1.3" />
        </g>
      );
    default:
      return <Eyes p={p} neon={neon} />;
  }
}
