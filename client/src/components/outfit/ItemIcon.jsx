import { useId } from 'react';
import { TopBody, Sleeve, Pants, Shoes, Hat, Glasses, Weapon } from './OutfitParts.jsx';
import { EMOTE_ICONS } from '../emoteMoves.js';

// The part of the figure (or head) each slot sits in, as a viewBox.
const BOX = { top: '16 56 88 84', legs: '30 120 60 76', feet: '30 182 60 32', head: '24 0 52 44', eyes: '30 36 40 18', hand: '-18 -84 80 96', emote: '0 0 40 40' };
const STYLE_BOX = { 'forge-coat': '12 56 96 136', headset: '24 12 52 56', visor: '24 24 52 32' };

/** A Wardrobe item on its own, like a product shot, drawn with the same parts the character wears. */
export default function ItemIcon({ item, className = '', still = true }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const neon = `url(#in${uid})`;
  const part = { neon, still, uid };
  const box = STYLE_BOX[item.style] ?? BOX[item.slot];
  return (
    <svg viewBox={box} className={className} role="img" aria-label={item.name} overflow="visible">
      <defs>
        <filter id={`in${uid}`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {item.slot === 'top' && (
        <>
          <Sleeve item={item} side="left" neon={neon} />
          <Sleeve item={item} side="right" neon={neon} />
          <TopBody item={item} glyph="</>" {...part} />
        </>
      )}
      {item.slot === 'legs' && <Pants item={item} {...part} />}
      {item.slot === 'feet' && <Shoes item={item} {...part} />}
      {item.slot === 'head' && <Hat item={item} {...part} />}
      {item.slot === 'eyes' && <Glasses item={item} {...part} />}
      {item.slot === 'hand' && <Weapon item={item} x={0} y={0} lean={35} {...part} />}
      {item.slot === 'emote' && (
        <>
          <circle cx="20" cy="20" r="17" fill={item.colors[0]} opacity="0.18" />
          <circle cx="20" cy="20" r="17" fill="none" stroke={item.colors[0]} strokeWidth="1.5" filter={neon} />
          <text x="20" y="27.5" textAnchor="middle" fontSize="20">
            {EMOTE_ICONS[item.style] ?? '✨'}
          </text>
        </>
      )}
    </svg>
  );
}
