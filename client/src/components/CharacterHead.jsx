import { lookFor } from './characterLook.js';

const SHELL = '#121b28';
const DARK = '#0a0e14';
const FACE = 'M35 40 C35 26 43 21 50 21 C57 21 65 26 65 40 L65 47 C65 58 58 66 50 66 C42 66 35 58 35 47 Z';

/**
 * A character's head as a person: face, eyes in the character's colour, hair
 * and head gear. Drawn on a 100 × 100 head centred at (50, 45). Long hair and
 * hoods hang behind the body, so draw part="back" before the body and
 * part="front" after it. Seen from behind (the lobby turntable), part="rear"
 * is the back of the head, and part="back" is drawn over the body instead.
 */
export default function CharacterHead({ c, neon, part = 'front' }) {
  const look = lookFor(c.id);
  const p = c.primary;
  if (part === 'back') return <Back c={c} look={look} p={p} />;
  if (part === 'rear') return <Rear c={c} look={look} p={p} neon={neon} />;
  return (
    <g>
      <ellipse cx="34.5" cy="47" rx="2.8" ry="4.6" fill={look.shade} />
      <ellipse cx="65.5" cy="47" rx="2.8" ry="4.6" fill={look.shade} />
      <path d={FACE} fill={look.skin} />
      <path d="M58 26 C64 30 65 38 65 47 C65 57 59 64 52 66 C58 60 61 52 61 44 C61 36 60 30 58 26 Z" fill={look.shade} opacity="0.45" />
      <Face c={c} look={look} p={p} neon={neon} />
      <Hair look={look} p={p} neon={neon} />
      <Gear c={c} look={look} p={p} neon={neon} />
    </g>
  );
}

function Face({ c, look, p, neon }) {
  const masked = c.gear === 'hood';
  return (
    <g>
      {/* brows */}
      <path d="M39.5 41.2 Q43.5 39.2 47 40.6 M53 40.6 Q56.5 39.2 60.5 41.2" fill="none" stroke={look.style === 'mohawk' ? DARK : look.hair} strokeWidth="1.5" strokeLinecap="round" />
      {/* eyes */}
      {[43.3, 56.7].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="46.2" rx="3.3" ry="2.5" fill="#f8fafc" />
          <circle cx={x} cy="46.4" r="1.9" fill={p} filter={c.gear === 'halo' ? neon : undefined} />
          <circle cx={x} cy="46.4" r="0.9" fill="#05070a" />
          <circle cx={x + 0.7} cy="45.6" r="0.55" fill="#fff" />
          <path d={`M${x - 3.5} 45.6 Q${x} 43 ${x + 3.5} 45.6`} fill="none" stroke="#1a1012" strokeWidth={look.lashes ? 1.3 : 0.8} strokeLinecap="round" />
        </g>
      ))}
      {!masked && (
        <>
          <path d="M50 48.5 L49 53 L51.2 53.2" fill="none" stroke={look.shade} strokeWidth="0.9" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M46.3 57.2 Q50 59.8 53.7 57.2" fill="none" stroke="#6b2f26" strokeWidth="1.1" strokeLinecap="round" />
          {look.lashes && (
            <g fill="#f472b6" opacity="0.22">
              <ellipse cx="40" cy="53" rx="2.6" ry="1.5" />
              <ellipse cx="60" cy="53" rx="2.6" ry="1.5" />
            </g>
          )}
        </>
      )}
    </g>
  );
}

function Back({ c, look, p }) {
  if (c.gear === 'hood') {
    return <path d="M23 74 C20 44 30 14 50 12 C70 14 80 44 77 74 C69 63 62 59 50 59 C38 59 31 63 23 74 Z" fill={DARK} stroke={p} strokeWidth="1.4" />;
  }
  const rim = { stroke: p, strokeWidth: 0.8, strokeOpacity: 0.6 };
  switch (look.style) {
    case 'long':
      return <path d="M31 44 C29 22 41 15 50 15 C60 15 71 22 69 44 L71 76 L61 73 L60 52 L40 52 L39 73 L29 76 Z" fill={look.hair} {...rim} />;
    case 'bob':
      return <path d="M32 44 C30 23 41 17 50 17 C59 17 70 23 68 44 L69 61 L61 62 L60 50 L40 50 L39 62 L31 61 Z" fill={look.hair} {...rim} />;
    case 'ponytail':
      return <path d="M60 24 C74 26 78 40 74 58 C72 66 66 72 62 76 C66 66 68 56 66 46 C65 38 63 31 60 24 Z" fill={look.hair} {...rim} />;
    default:
      return null;
  }
}

function Hair({ look, p, neon }) {
  const rim = { stroke: p, strokeWidth: 0.8, strokeOpacity: 0.55 };
  const h = look.hair;
  switch (look.style) {
    case 'short':
      return <path d="M34 42 C32 24 42 17 51 17.5 C61 18 68 25 66 42 C64 35 62 31 58 29 C55 33 49 33 44 31 C40 33 36 37 34 42 Z" fill={h} {...rim} />;
    case 'spiky':
      return <path d="M34 42 C31 31 33 22 38 19 L37 13 L43 17 L46 10 L50 16 L55 9 L57 16 L63 12 L62 19 C67 23 69 32 66 42 C64 35 61 31 57 29 C53 33 47 33 43 30 C39 33 36 37 34 42 Z" fill={h} {...rim} />;
    case 'long':
    case 'bob':
      return <path d="M34 41 C34 25 44 19.5 51 20 C60 20.5 66 27 66 41 C62 32 55 28 47 31 C42 33 37 36 34 41 Z" fill={h} {...rim} />;
    case 'ponytail':
      return <path d="M34 41 C33 25 43 19 51 19.5 C60 20 67 26 66 41 C63 33 57 29 50 29.5 C43 30 37 35 34 41 Z" fill={h} {...rim} />;
    case 'bun':
      return (
        <g>
          <circle cx="50" cy="15" r="7" fill={h} {...rim} />
          <path d="M34 41 C33 25 43 19 51 19.5 C60 20 67 26 66 41 C63 33 57 29 50 29.5 C43 30 37 35 34 41 Z" fill={h} {...rim} />
          <path d="M44 18 Q50 21 56 18" fill="none" stroke={p} strokeWidth="1.5" filter={neon} />
        </g>
      );
    case 'mohawk':
      return (
        <g>
          <path d="M35 40 C35 29 41 23 46 22 L54 22 C59 23 65 29 65 40 C62 33 58 29 50 29 C42 29 38 33 35 40 Z" fill={look.shade} opacity="0.7" />
          <path d="M44 31 L44.5 13 L48.5 25 L51 8 L54 24 L58 12 L56.5 31 C52 29 48 29 44 31 Z" fill={h} filter={neon} />
        </g>
      );
    default:
      return null;
  }
}

function Gear({ c, look, p, neon }) {
  const s = c.secondary;
  switch (c.gear) {
    case 'helmet':
      return (
        <g>
          <path d="M31 50 C29 26 39 17 50 17 C61 17 71 26 69 50 L65.5 50 L65.5 40 C61 31 39 31 34.5 40 L34.5 50 Z" fill={SHELL} stroke={p} strokeWidth="1.4" />
          <path d="M35.5 34.5 Q50 28 64.5 34.5 L63.5 39 Q50 33.5 36.5 39 Z" fill={p} opacity="0.9" filter={neon} />
          <path d="M50 17 L50 25" stroke={p} strokeWidth="2" />
          <circle cx="33" cy="48" r="4.2" fill={SHELL} stroke={p} strokeWidth="1.2" />
          <circle cx="67" cy="48" r="4.2" fill={SHELL} stroke={p} strokeWidth="1.2" />
          <circle cx="33" cy="48" r="1.5" fill={p} filter={neon} />
          <circle cx="67" cy="48" r="1.5" fill={p} filter={neon} />
        </g>
      );
    case 'hood':
      return (
        <g>
          <path d="M32 60 C28 36 37 20 50 19 C63 20 72 36 68 60 L64.5 60 C66 42 61 29 50 29 C39 29 34 42 35.5 60 Z" fill={DARK} stroke={p} strokeWidth="1.4" />
          <path d="M37.5 51.5 Q50 49 62.5 51.5 L61.5 60 Q50 68 38.5 60 Z" fill={SHELL} stroke={p} strokeWidth="1.1" />
          <path d="M41 56 L59 56 M43 59.5 L57 59.5" stroke={p} strokeWidth="0.9" opacity="0.8" filter={neon} />
        </g>
      );
    case 'headset':
      return (
        <g>
          <path d="M31 47 C31 19 69 19 69 47" fill="none" stroke={p} strokeWidth="2.6" />
          <rect x="27" y="40" width="8.5" height="13" rx="3.5" fill={SHELL} stroke={p} strokeWidth="1.2" />
          <rect x="64.5" y="40" width="8.5" height="13" rx="3.5" fill={SHELL} stroke={p} strokeWidth="1.2" />
          <path d="M31 53 C31 61 38 63 44 62" fill="none" stroke={p} strokeWidth="1.5" />
          <circle cx="44.5" cy="62" r="1.9" fill={p} filter={neon} />
        </g>
      );
    case 'cap':
      return (
        <g>
          <path d="M33 37 C33 22 67 22 67 37 Z" fill={s} stroke={p} strokeWidth="1.2" />
          <path d="M30 37 L72 37 L82 40.5 L30 40.5 Z" fill={p} opacity="0.95" />
          <circle cx="50" cy="30" r="2" fill={p} filter={neon} />
        </g>
      );
    case 'visor':
      return (
        <g>
          <path d="M31.5 41 Q50 36 68.5 41 L66.5 50.5 Q50 54 33.5 50.5 Z" fill={p} opacity="0.38" />
          <path d="M31.5 41 Q50 36 68.5 41 L66.5 50.5 Q50 54 33.5 50.5 Z" fill="none" stroke={p} strokeWidth="1.3" filter={neon} />
          <path d="M36 43 Q45 40.5 54 41.5" fill="none" stroke="#fff" strokeWidth="1" opacity="0.6" />
        </g>
      );
    case 'mohawk':
      return (
        <g>
          <rect x="52.5" y="43.5" width="8.5" height="5.5" rx="1" fill={SHELL} stroke={p} strokeWidth="1" />
          <rect x="54" y="45" width="5.5" height="2.5" fill={p} filter={neon} />
          <rect x="24" y="50" width="11" height="1.6" fill={p} opacity="0.7" />
          <rect x="66" y="37" width="12" height="1.6" fill={p} opacity="0.7" />
        </g>
      );
    case 'halo':
      return <ellipse cx="50" cy="11" rx="15" ry="4" fill="none" stroke={p} strokeWidth="2.2" filter={neon} />;
    case 'antenna':
      return (
        <g>
          <path d="M34 33 Q50 27 66 33" fill="none" stroke={SHELL} strokeWidth="3.5" />
          <line x1="58" y1="29" x2="62" y2="12" stroke={p} strokeWidth="1.5" />
          <circle cx="62.5" cy="10.5" r="3" fill={p} filter={neon} />
          {[43, 57].map((x) => (
            <g key={x}>
              <circle cx={x} cy="33" r="5" fill={SHELL} stroke={p} strokeWidth="1.3" />
              <circle cx={x} cy="33" r="3" fill={p} opacity="0.55" />
            </g>
          ))}
        </g>
      );
    default:
      return null;
  }
}

/** The back of the head: ears, hair (or a shaved head) and the gear's strap, shell or band. */
function Rear({ c, look, p, neon }) {
  const rim = { stroke: p, strokeWidth: 0.8, strokeOpacity: 0.55 };
  const shaved = look.style === 'mohawk';
  return (
    <g>
      <ellipse cx="34.5" cy="47" rx="2.8" ry="4.6" fill={look.shade} />
      <ellipse cx="65.5" cy="47" rx="2.8" ry="4.6" fill={look.shade} />
      <path d={FACE} fill={shaved ? look.shade : look.hair} {...(shaved ? {} : rim)} />
      {!shaved && <path d="M40 30 C45 26 55 26 60 30 M38 40 C45 36 55 36 62 40" fill="none" stroke="#000" strokeOpacity="0.18" strokeWidth="1.2" />}
      {/* the nape: a little skin between the hair and the collar */}
      {!['long', 'bob'].includes(look.style) && <path d="M42 60 C45 64 55 64 58 60 L57 66 C54 67 46 67 43 66 Z" fill={look.shade} />}
      {look.style === 'spiky' && <path d="M36 32 L33 22 L40 26 L42 16 L48 23 L52 13 L56 22 L62 16 L62 26 L68 24 L64 33 Z" fill={look.hair} {...rim} />}
      {look.style === 'bun' && <circle cx="50" cy="17" r="7" fill={look.hair} {...rim} />}
      {shaved && <path d="M45 21 C47 18 53 18 55 21 L56 60 C53 62 47 62 44 60 Z" fill={look.hair} filter={neon} />}
      <RearGear c={c} p={p} neon={neon} />
    </g>
  );
}

function RearGear({ c, p, neon }) {
  switch (c.gear) {
    case 'helmet':
      return (
        <g>
          <path d="M31 50 C29 26 39 17 50 17 C61 17 71 26 69 50 C69 56 64 60 50 60 C36 60 31 56 31 50 Z" fill={SHELL} stroke={p} strokeWidth="1.4" />
          <path d="M50 17 L50 58" stroke={p} strokeWidth="2" filter={neon} />
          <path d="M36 50 Q50 55 64 50" fill="none" stroke={p} strokeWidth="1" opacity="0.7" />
        </g>
      );
    case 'hood':
      return <path d="M32 60 C28 36 37 19 50 18 C63 19 72 36 68 60 C62 63 38 63 32 60 Z" fill={DARK} stroke={p} strokeWidth="1.4" />;
    case 'headset':
      return (
        <g>
          <path d="M31 47 C31 19 69 19 69 47" fill="none" stroke={p} strokeWidth="2.6" />
          <rect x="27" y="40" width="8.5" height="13" rx="3.5" fill={SHELL} stroke={p} strokeWidth="1.2" />
          <rect x="64.5" y="40" width="8.5" height="13" rx="3.5" fill={SHELL} stroke={p} strokeWidth="1.2" />
        </g>
      );
    case 'cap':
      return (
        <g>
          <path d="M33 37 C33 22 67 22 67 37 Z" fill={c.secondary} stroke={p} strokeWidth="1.2" />
          <path d="M34 37 L66 37 L66 40 L34 40 Z" fill={c.secondary} stroke={p} strokeWidth="1" />
          <path d="M45 37.5 Q50 34 55 37.5" fill="none" stroke={p} strokeWidth="1.2" />
        </g>
      );
    case 'visor':
      return <path d="M32 44 Q50 49 68 44" fill="none" stroke={p} strokeWidth="2.2" filter={neon} />;
    case 'halo':
      return <ellipse cx="50" cy="11" rx="15" ry="4" fill="none" stroke={c.primary} strokeWidth="2.2" filter={neon} />;
    case 'antenna':
      return (
        <g>
          <path d="M34 33 Q50 39 66 33" fill="none" stroke={SHELL} strokeWidth="3.5" />
          <line x1="42" y1="31" x2="38" y2="12" stroke={p} strokeWidth="1.5" />
          <circle cx="37.5" cy="10.5" r="3" fill={p} filter={neon} />
        </g>
      );
    default:
      return null;
  }
}
