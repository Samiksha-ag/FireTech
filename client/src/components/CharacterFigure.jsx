import { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { characterById, itemById, legendCount } from '@firetech/shared/constants';
import CharacterHead from './CharacterHead.jsx';
import { lookFor, lookTier } from './characterLook.js';
import { EMOTE_MOVES, EMOTE_SECONDS } from './emoteMoves.js';
import { TopBody, Sleeve, Pants, Shoes, Hat, Glasses, Weapon, ProEmbers } from './outfit/OutfitParts.jsx';

const BODY = '#0a0e14';
const SHELL = '#121b28';
// Characters whose look is a long coat over the suit.
const COATS = new Set(['hood', 'cap']);
const HEAD_AT = 'translate(60 45) scale(1.12) translate(-50 -45)';
const TORSO = 'M34 77 C42 69.5 78 69.5 86 77 L82 104 C80 116 78 123 76 130 L44 130 C42 123 40 116 38 104 Z';
const COAT = 'M39 92 L27 182 L46 176 L60 182 L74 176 L93 182 L81 92 Z';

/**
 * A FireTech character from head to boots, for the lobby stage. Original art:
 * a person in an armoured suit tinted in the character's colours with a neon
 * rim, and the code glyph glowing on the chest. The look grows with `level`
 * (see LOOK_TIERS): neon stripes, an aura, energy wings, an orbit ring, then a
 * fire aura. Pure SVG, 120 × 220. `facing="back"` draws it from behind, for
 * the lobby turntable. `idle` makes it breathe; it stays still for players who
 * ask for less motion. `outfit` (slot → Wardrobe item id) dresses it: clothes,
 * a hat, glasses and a weapon in hand. `emote` (a move in emoteMoves.js) plays
 * it once, again whenever `emoteKey` changes, or over and over with `emoteLoop`.
 */
export default function CharacterFigure({ characterId, level = 0, facing = 'front', height = 240, idle = true, locked = false, className = '', title, outfit = null, emote = null, emoteKey = 0, emoteLoop = false }) {
  const c = characterById(characterId);
  const look = lookFor(c.id);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const ids = { neon: `fn${uid}`, sheen: `fs${uid}`, plate: `fp${uid}`, aura: `fa${uid}`, fire: `ff${uid}`, soft: `fb${uid}` };
  const neon = `url(#${ids.neon})`;
  const p = c.primary;
  const s = c.secondary;
  const tier = locked ? 0 : lookTier(level);
  const calm = useReducedMotion();
  const still = calm || !idle;
  // An emote the player asked for plays even on a still figure, but not for players who want less motion.
  const move = !calm && !locked && emote ? (EMOTE_MOVES[emote] ?? null) : null;
  const moveT = { duration: EMOTE_SECONDS, ease: 'easeInOut', ...(emoteLoop ? { repeat: Infinity, repeatDelay: 0.7 } : {}) };
  const moveKey = move ? `${emote}-${emoteKey}` : 'idle';
  const breathe = still ? undefined : { y: [0, -1.8, 0] };
  const sway = (dir) => (still ? undefined : { rotate: [0, dir * 2.5, 0] });
  const loop = (duration, delay = 0) => ({ repeat: Infinity, duration, delay, ease: 'easeInOut' });
  const coat = COATS.has(c.gear);
  const back = facing === 'back';
  const wear = {};
  if (!locked) for (const [slot, id] of Object.entries(outfit ?? {})) if (itemById(id)) wear[slot] = itemById(id);
  const pro = !locked && legendCount(outfit) >= 2;
  const part = { neon, still, uid };

  // Long hair and hoods: behind the body from the front, drawn with the head from behind.
  const hangingHair = (
    <motion.g animate={breathe} transition={loop(3.2)}>
      <g transform={HEAD_AT}>
        <motion.g animate={breathe} transition={loop(3.2, 0.15)}>
          <CharacterHead c={c} part="back" />
        </motion.g>
      </g>
    </motion.g>
  );
  // A coat hangs behind the legs from the front and over them from behind.
  const coatEl = coat && (
    <motion.g animate={still ? undefined : { skewX: [0, 1.5, 0] }} transition={loop(3.2)} style={{ originX: '60px', originY: '96px' }}>
      <path d={COAT} fill={BODY} stroke={p} strokeWidth="1.4" strokeLinejoin="round" />
      <path d={COAT} fill={s} opacity={back ? 0.55 : 0.45} />
      <path d="M31 168 L46 163 L60 168 L74 163 L89 168" fill="none" stroke={p} strokeWidth="1" opacity="0.6" />
      {back && <path d="M60 96 L60 182" stroke={p} strokeWidth="1" opacity="0.5" />}
    </motion.g>
  );
  const legs = (
    <>
      <Limb d="M51 132 L49.5 168 L49 196" width={15} p={p} s={s} />
      <Limb d="M69 132 L70.5 168 L71 196" width={15} p={p} s={s} />
      <path d="M46.5 142 L46 160 M73.5 142 L74 160" stroke={p} strokeWidth={tier >= 1 ? 1.8 : 1} opacity={tier >= 1 ? 1 : 0.7} filter={neon} />
      {tier >= 1 && <path d="M52.5 174 L52 190 M67.5 174 L68 190" stroke={p} strokeWidth="2.2" filter={neon} />}
      {!back && <rect x="43.5" y="163" width="12" height="9" rx="2" fill={`url(#${ids.plate})`} stroke={p} strokeWidth="1.1" />}
      {!back && <rect x="64.5" y="163" width="12" height="9" rx="2" fill={`url(#${ids.plate})`} stroke={p} strokeWidth="1.1" />}
      <path d="M44 129 L76 129 L72 144 L60 149 L48 144 Z" fill={BODY} stroke={p} strokeWidth="1.2" />
      <path d="M44 129 L76 129 L72 144 L60 149 L48 144 Z" fill={s} opacity="0.35" />
      <path d="M40 193 L58 193 L59 206 Q59 211 54 211 L38 211 Q33.5 211 35 206 Z" fill={`url(#${ids.plate})`} stroke={p} strokeWidth="1.4" />
      <path d="M62 193 L80 193 L85 206 Q86.5 211 82 211 L66 211 Q61 211 61 206 Z" fill={`url(#${ids.plate})`} stroke={p} strokeWidth="1.4" />
      <path d="M36.5 208.5 L57.5 208.5 M62.5 208.5 L84 208.5" stroke={p} strokeWidth="1.5" filter={neon} />
    </>
  );

  return (
    <svg
      viewBox="0 0 120 220"
      height={height}
      width={(height * 120) / 220}
      className={className}
      role="img"
      aria-label={title ?? `${c.name}${locked ? ' (locked)' : ''}`}
      style={locked ? { filter: 'grayscale(1) brightness(0.55)' } : undefined}
      overflow="visible"
    >
      <defs>
        <filter id={ids.neon} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={ids.soft} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" />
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
        <radialGradient id={ids.aura} cx="0.5" cy="0.55" r="0.5">
          <stop offset="0" stopColor={p} stopOpacity="0.7" />
          <stop offset="0.6" stopColor={p} stopOpacity="0.25" />
          <stop offset="1" stopColor={p} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={ids.fire} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="0.25" stopColor={p} stopOpacity="0.85" />
          <stop offset="1" stopColor={p} stopOpacity="0" />
        </linearGradient>
      </defs>

      <motion.g key={`body-${moveKey}`} animate={move?.body} transition={moveT} style={{ originX: '60px', originY: '212px', transformBox: 'view-box' }}>
      {move?.burst && <EmberBurst loop={emoteLoop} />}

      {/* LV 20+: an aura behind the body */}
      {tier >= 2 && (
        <motion.ellipse
          cx="60"
          cy="118"
          rx={tier >= 5 ? 60 : 52}
          ry={tier >= 5 ? 108 : 98}
          fill={`url(#${ids.aura})`}
          animate={still ? undefined : { opacity: [0.65, 1, 0.65] }}
          transition={loop(2.6)}
        />
      )}
      {/* LV 40+: energy wings, behind you from the front, over your back from behind */}
      {tier >= 3 && !back && <Wings p={p} neon={neon} still={still} loop={loop} />}
      {/* LV 60+: the far half of the orbit ring */}
      {tier >= 4 && <OrbitRing p={p} neon={neon} half="back" still={still} />}
      {/* LV 80+: flames rising around the legs */}
      {tier >= 5 && <Flames fill={`url(#${ids.fire})`} soft={`url(#${ids.soft})`} p={p} still={still} />}

      {pro && <ProEmbers still={still} />}
      {!back && hangingHair}
      {!back && coatEl}
      {legs}
      {wear.legs && <Pants item={wear.legs} back={back} {...part} />}
      {wear.feet && <Shoes item={wear.feet} {...part} />}
      {back && coatEl}

      <motion.g animate={breathe} transition={loop(3.2)}>
        {/* neck and torso */}
        <rect x="54" y="58" width="12" height="16" fill={look.shade} />
        <path d={TORSO} fill={BODY} stroke={p} strokeWidth="1.5" />
        <path d={TORSO} fill={s} opacity="0.4" />
        <path d={TORSO} fill={`url(#${ids.sheen})`} />
        {back ? (
          <>
            {/* the back plate: a spine line and the glyph worn like a jersey number */}
            <path d="M44 79 L76 79 L74 110 L60 118 L46 110 Z" fill={`url(#${ids.plate})`} stroke={p} strokeWidth={tier >= 1 ? 1.6 : 1.1} filter={tier >= 1 ? neon : undefined} />
            <path d="M60 72 L60 79 M60 118 L60 124" stroke={p} strokeWidth="1.2" opacity="0.7" />
            <path d="M48 72 Q60 76 72 72" fill="none" stroke={p} strokeWidth="1.3" opacity="0.8" />
            <text x="60" y="104" textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontWeight="800" fontSize="15" fill={p} filter={neon}>
              {c.glyph}
            </text>
            <rect x="43" y="124.5" width="34" height="7" rx="1" fill={SHELL} stroke={p} strokeWidth="1" />
          </>
        ) : (
          <>
            <path d="M45 81 L75 81 L72 108 L60 116 L48 108 Z" fill={`url(#${ids.plate})`} stroke={p} strokeWidth={tier >= 1 ? 1.6 : 1.1} filter={tier >= 1 ? neon : undefined} />
            <path d="M49 112 L60 119.5 L71 112" fill="none" stroke={p} strokeWidth="0.9" opacity="0.6" />
            <path d="M49 71.5 L60 80 L71 71.5" fill="none" stroke={p} strokeWidth="1.3" opacity="0.8" />
            <circle cx="60" cy="98" r="10" fill={p} opacity="0.12" />
            <text x="60" y="102.5" textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontWeight="800" fontSize="12" fill={p} filter={neon}>
              {c.glyph}
            </text>
            <rect x="43" y="124.5" width="34" height="7" rx="1" fill={SHELL} stroke={p} strokeWidth="1" />
            <rect x="56.5" y="125.5" width="7" height="5" fill={p} filter={neon} />
          </>
        )}
        {wear.top && <TopBody item={wear.top} back={back} glyph={c.glyph} {...part} />}

        {/* arms swing a little, each from its shoulder */}
        <motion.g key={`l-${moveKey}`} style={{ originX: '33px', originY: '82px', transformBox: 'view-box' }} animate={move ? { rotate: move.left } : sway(1)} transition={move ? moveT : loop(3.2)}>
          <Limb d="M33 84 L28.5 110 L27 131" width={12.5} p={p} s={s} />
          <path d="M25 106 L33 109" stroke={p} strokeWidth="2" filter={neon} />
          {tier >= 1 && <path d="M31.5 88 L28.5 104" stroke={p} strokeWidth="2.4" filter={neon} />}
          {wear.top && <Sleeve item={wear.top} side="left" neon={neon} />}
          {back && wear.hand && <Weapon item={wear.hand} x={27} y={135} lean={-16} {...part} />}
          <circle cx="27" cy="135" r="6.5" fill={`url(#${ids.plate})`} stroke={p} strokeWidth="1.3" />
        </motion.g>
        <motion.g key={`r-${moveKey}`} style={{ originX: '87px', originY: '82px', transformBox: 'view-box' }} animate={move ? { rotate: move.right } : sway(-1)} transition={move ? moveT : loop(3.2)}>
          <Limb d="M87 84 L91.5 110 L93 131" width={12.5} p={p} s={s} />
          <path d="M95 106 L87 109" stroke={p} strokeWidth="2" filter={neon} />
          {tier >= 1 && <path d="M88.5 88 L91.5 104" stroke={p} strokeWidth="2.4" filter={neon} />}
          {wear.top && <Sleeve item={wear.top} side="right" neon={neon} />}
          {!back && wear.hand && <Weapon item={wear.hand} x={93} y={135} lean={16} {...part} />}
          <circle cx="93" cy="135" r="6.5" fill={`url(#${ids.plate})`} stroke={p} strokeWidth="1.3" />
        </motion.g>
        {/* shoulder plates: the suit's, hidden under a worn top */}
        {!wear.top && (
          <>
            <path d="M24 84 C24 74 32 71 40 72 L45 78 C44 84 38 88 30 88 Z" fill={`url(#${ids.plate})`} stroke={p} strokeWidth="1.4" />
            <path d="M96 84 C96 74 88 71 80 72 L75 78 C76 84 82 88 90 88 Z" fill={`url(#${ids.plate})`} stroke={p} strokeWidth="1.4" />
            <path d="M27 80 L40 76 M93 80 L80 76" stroke={p} strokeWidth="1.2" opacity="0.8" filter={neon} />
          </>
        )}

        {/* head, a little bigger than the portrait's, on the figure's centre line */}
        <g transform={HEAD_AT}>
          <motion.g animate={breathe} transition={loop(3.2, 0.15)}>
            {back && <CharacterHead c={c} part="back" />}
            <CharacterHead c={c} neon={neon} part={back ? 'rear' : 'front'} />
            {!back && wear.eyes && <Glasses item={wear.eyes} {...part} />}
            {wear.head && <Hat item={wear.head} back={back} {...part} />}
          </motion.g>
        </g>
      </motion.g>

      {tier >= 3 && back && <Wings p={p} neon={neon} still={still} loop={loop} />}
      {tier >= 4 && <OrbitRing p={p} neon={neon} half="front" still={still} />}
      </motion.g>
    </svg>
  );
}

/** The legend emote's fire: rings of flame bursting out from the feet, and embers rising. */
function EmberBurst({ loop }) {
  const t = (delay) => ({ duration: EMOTE_SECONDS * 0.7, delay, ease: 'easeOut', ...(loop ? { repeat: Infinity, repeatDelay: 0.7 + EMOTE_SECONDS * 0.3 } : {}) });
  return (
    <g>
      {[0, 0.25, 0.5].map((d) => (
        <motion.ellipse key={d} cx="60" cy="205" fill="none" stroke={d === 0.25 ? '#ffd27a' : '#ff5a1f'} strokeWidth="3" initial={{ rx: 8, ry: 3, opacity: 0.9 }} animate={{ rx: 80, ry: 24, opacity: 0 }} transition={t(d)} />
      ))}
      <motion.ellipse cx="60" cy="120" rx="58" ry="100" fill="#ff5a1f" initial={{ opacity: 0 }} animate={{ opacity: [0, 0.35, 0] }} transition={t(0)} />
      {[18, 38, 60, 82, 102].map((x, i) => (
        <motion.circle key={x} cx={x} r={i % 2 ? 2 : 2.8} fill={i % 2 ? '#ffd27a' : '#ff7a1a'} initial={{ cy: 205, opacity: 0 }} animate={{ cy: [205, 40 + i * 9], opacity: [0, 1, 0] }} transition={t(0.1 * i)} />
      ))}
    </g>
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

const WING = 'M42 84 C26 58 8 58 1 80 C9 79 14 83 15 89 C7 91 3 99 5 108 C13 101 20 100 24 104 C20 110 20 118 24 124 C30 112 36 104 44 100 Z';

function Wings({ p, neon, still, loop }) {
  return (
    <g>
      {[1, -1].map((dir) => (
        <g key={dir} transform={dir === -1 ? 'translate(120 0) scale(-1 1)' : undefined}>
          <motion.g style={{ originX: '42px', originY: '88px' }} animate={still ? undefined : { rotate: [0, -5, 0] }} transition={loop(2.8)}>
            <path d={WING} fill={p} opacity="0.28" />
            <path d={WING} fill="none" stroke={p} strokeWidth="1.3" filter={neon} />
            <path d="M40 88 C30 76 18 72 8 78 M38 94 C30 90 20 92 12 100 M38 99 C32 102 27 108 25 116" fill="none" stroke={p} strokeWidth="0.9" opacity="0.7" />
          </motion.g>
        </g>
      ))}
    </g>
  );
}

function OrbitRing({ p, neon, half, still }) {
  // One ellipse, split at its widest points: the back half is drawn behind the body, the front half over it.
  const d = half === 'back' ? 'M14 126 A46 9 0 0 1 106 126' : 'M106 126 A46 9 0 0 1 14 126';
  return (
    <g>
      <path d={d} fill="none" stroke={p} strokeWidth="2" filter={neon} opacity={half === 'back' ? 0.55 : 0.95} />
      {half === 'front' && !still && (
        <motion.circle r="2.6" fill="#fff" filter={neon} animate={{ cx: [14, 60, 106], cy: [126, 135, 126] }} transition={{ repeat: Infinity, duration: 2.2, ease: 'linear' }} />
      )}
    </g>
  );
}

const FLAMES = [
  [24, 40, 0],
  [34, 62, 0.3],
  [45, 50, 0.6],
  [60, 34, 0.9],
  [75, 52, 0.15],
  [86, 64, 0.45],
  [96, 42, 0.75],
];

function Flames({ fill, soft, p, still }) {
  return (
    <g>
      <ellipse cx="60" cy="205" rx="44" ry="10" fill={p} opacity="0.5" filter={soft} />
      {FLAMES.map(([x, h, delay]) => (
        <motion.path
          key={x}
          d={`M${x - 9} 212 C${x - 11} ${212 - h * 0.45} ${x - 3} ${212 - h * 0.7} ${x} ${212 - h} C${x + 3} ${212 - h * 0.7} ${x + 11} ${212 - h * 0.45} ${x + 9} 212 Z`}
          fill={fill}
          style={{ originX: `${x}px`, originY: '212px' }}
          animate={still ? undefined : { scaleY: [1, 1.25, 0.9, 1], opacity: [0.85, 1, 0.75, 0.85] }}
          transition={{ repeat: Infinity, duration: 1.1, delay, ease: 'easeInOut' }}
        />
      ))}
    </g>
  );
}
