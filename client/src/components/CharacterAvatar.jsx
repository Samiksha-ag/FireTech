import { useId } from 'react';
import { characterById } from '@firetech/shared/constants';
import CharacterHead from './CharacterHead.jsx';
import { lookFor } from './characterLook.js';

const BODY = '#0a0e14';

/**
 * Original FireTech character portraits: a person in a dark suit with a neon
 * rim, their head gear, and a code glyph on the chest. Pure SVG, so it is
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

      <CharacterHead c={c} part="back" />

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
      <path d="M43.5 60 L43.5 72 L56.5 72 L56.5 60 Z" fill={lookFor(c.id).shade} />

      {/* head */}
      <CharacterHead c={c} neon={`url(#${ids.neon})`} />
    </svg>
  );
}
