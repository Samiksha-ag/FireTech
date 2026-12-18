import { useId } from 'react';
import { rankFor } from '@firetech/shared/constants';

/** Metal per tier: [light, dark]. */
const METALS = {
  Bronze: ['#e7a978', '#7a3f1a'],
  Silver: ['#eef2f7', '#6b7684'],
  Gold: ['#ffe58a', '#a87405'],
  Platinum: ['#a6f7ec', '#1f8578'],
  Diamond: ['#c0dcff', '#2e5fc9'],
  Master: ['#dcc2ff', '#6a2fc4'],
  Grandmaster: ['#ffb0c0', '#b0164f'],
  Legend: ['#fff4b0', '#ff7a00'],
};

const SHIELD = 'M32 5 L55 13 L55 32 C55 46 45 55 32 60 C19 55 9 46 9 32 L9 13 Z';
const GEM = 'M32 4 L57 25 L32 61 L7 25 Z';
const STAR = 'M32 3 L39 20 L58 17 L46 32 L58 47 L39 44 L32 61 L25 44 L6 47 L18 32 L6 17 L25 20 Z';

/**
 * Insignia grows with the tier: shield → winged shield → gem → winged gem →
 * star → crowned star. The division (III, II, I) is printed on the badge.
 */
export default function RankBadge({ rating, size = 40, showLabel = false, className = '' }) {
  const rank = rankFor(rating);
  const [light, dark] = METALS[rank.tier];
  const i = rank.tierIndex;
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const body = i >= 6 ? STAR : i >= 4 ? GEM : SHIELD;
  const winged = i === 2 || i === 3 || i === 5;

  const badge = (
    <svg viewBox="0 0 64 64" width={size} height={size} role="img" aria-label={rank.label} className="shrink-0">
      <defs>
        <linearGradient id={`m${id}`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
      </defs>
      {winged && (
        <g fill={dark} stroke={light} strokeWidth="1">
          <path d="M10 18 L1 13 L2 24 L6 27 L2 30 L5 38 L11 36 Z" />
          <path d="M54 18 L63 13 L62 24 L58 27 L62 30 L59 38 L53 36 Z" />
        </g>
      )}
      {i === 7 && <path d="M20 9 L24 1 L28 7 L32 0 L36 7 L40 1 L44 9 Z" fill={light} stroke={dark} strokeWidth="1" />}
      <path d={body} fill={`url(#m${id})`} stroke={light} strokeWidth="1.5" strokeLinejoin="round" />
      <path d={body} fill="none" stroke="#000" strokeOpacity="0.35" strokeWidth="1" transform="translate(32 32) scale(0.78) translate(-32 -32)" />
      {i >= 4 && i < 6 && <path d="M7 25 L57 25 M32 4 L22 25 L32 61 L42 25 Z" fill="none" stroke={light} strokeOpacity="0.45" strokeWidth="0.8" />}
      <text
        x="32"
        y={rank.division ? 38 : 38}
        textAnchor="middle"
        fontFamily="system-ui, sans-serif"
        fontWeight="900"
        fontSize={rank.division ? 15 : 13}
        fill="#0b0f15"
        letterSpacing="-0.5"
      >
        {rank.division ?? '★'}
      </text>
    </svg>
  );

  if (!showLabel) return <span className={className}>{badge}</span>;
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      {badge}
      <span className="text-sm font-display font-bold uppercase tracking-wider" style={{ color: light }}>
        {rank.label}
      </span>
    </span>
  );
}
