import { motion } from 'framer-motion';

// Wardrobe pieces drawn over a CharacterFigure (120 × 220). Tops, pants, shoes
// and weapons use the figure's coordinates; hats and glasses use the head's
// own 100 × 100 box, so they move with it. Each piece is tinted by its item's
// colours: [main, trim]. Legend pieces glow and flicker. Original art.

const MIRROR = 'translate(120 0) scale(-1 1)';
const loop = (duration, delay = 0) => ({ repeat: Infinity, duration, delay, ease: 'easeInOut' });
const shade = { fill: '#000', opacity: 0.18 };

// ------------------------------------------------------------------- tops

const BODY = 'M31 76 C41 68 79 68 89 76 L85 104 C83 116 81 124 79 132 L41 132 C39 124 37 116 35 104 Z';
const COAT_LONG = 'M31 76 C41 68 79 68 89 76 L86 104 L93 186 L67 181 L60 188 L53 181 L27 186 L34 104 Z';
const LONG_SLEEVES = new Set(['flannel', 'hoodie', 'bomber', 'varsity', 'forge-coat']);

/** The body of a top, drawn over the suit's torso (under the arms). */
export function TopBody({ item, back = false, neon, still, glyph, uid }) {
  const [m, t] = item.colors;
  const s = item.style;
  const pattern = `oc${uid}`;
  const fill = s === 'flannel' ? `url(#${pattern})` : m;
  return (
    <g>
      {s === 'flannel' && <Checks id={pattern} m={m} t={t} />}
      <path d={s === 'forge-coat' ? COAT_LONG : BODY} fill={fill} stroke="#000" strokeOpacity="0.35" strokeWidth="0.8" />
      <path d="M72 72 C80 74 86 80 85 104 C83 116 81 124 79 132 L70 132 C74 112 75 92 72 72 Z" {...shade} />
      {s === 'tee' || s === 'tee-print' ? (
        <>
          <path d={back ? 'M50 71 Q60 74 70 71' : 'M50 70.5 Q60 80 70 70.5'} fill="none" stroke={t} strokeWidth="1.6" />
          <path d="M41 129.5 L79 129.5" stroke={t} strokeWidth="1" opacity="0.6" />
          {!back && s === 'tee' && (
            <text x="60" y="103" textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontWeight="800" fontSize="11" fill={t}>
              {glyph}
            </text>
          )}
          {!back && s === 'tee-print' && (
            <g fontFamily="ui-monospace, Consolas, monospace" fontWeight="800" fontSize="7.5" fill={t} textAnchor="middle">
              <text x="60" y="95">0110</text>
              <text x="60" y="104">1011</text>
              <text x="60" y="113" opacity="0.6">
                0100
              </text>
            </g>
          )}
        </>
      ) : null}
      {s === 'flannel' && (
        <>
          {!back && <path d="M60 74 L60 131" stroke="#000" strokeOpacity="0.4" strokeWidth="1" />}
          {!back && [86, 98, 110, 122].map((y) => <circle key={y} cx="62" cy={y} r="0.9" fill="#f5f0e6" />)}
          <path d={back ? 'M47 71 Q60 76 73 71' : 'M47 70 L58 80 L60 74 L62 80 L73 70'} fill={m} stroke="#000" strokeOpacity="0.5" strokeWidth="0.8" />
        </>
      )}
      {s === 'hoodie' && (
        <>
          {back ? (
            <path d="M44 70 Q60 64 76 70 L74 96 Q60 102 46 96 Z" fill={m} stroke="#000" strokeOpacity="0.35" strokeWidth="0.8" />
          ) : (
            <>
              <path d="M44 72 Q60 62 76 72 Q60 80 44 72 Z" fill={m} stroke="#000" strokeOpacity="0.4" strokeWidth="0.8" />
              <path d="M55 77 L54 93 M65 77 L66 93" stroke={t} strokeWidth="1.1" strokeLinecap="round" />
              <path d="M46 111 L74 111 L77 128 L43 128 Z" fill="#000" opacity="0.2" />
              <path d="M46 111 L74 111" stroke={t} strokeWidth="0.8" opacity="0.7" />
            </>
          )}
          <path d="M41 128 L79 128" stroke={t} strokeWidth="2" opacity="0.5" />
        </>
      )}
      {s === 'bomber' && (
        <>
          {!back && <path d="M55 71 L65 71 L63.5 129 L56.5 129 Z" fill="#1b1b1f" />}
          {!back && <path d="M55.5 72 L56.8 129 M64.5 72 L63.2 129" stroke={t} strokeWidth="0.9" />}
          <path d="M42 70.5 Q60 66 78 70.5" fill="none" stroke={t} strokeWidth="2.2" />
          <path d="M40.5 127 L79.5 127 M40.8 130 L79.2 130" stroke={t} strokeWidth="1.3" />
          {!back && <rect x="70" y="86" width="6" height="2" fill={t} opacity="0.8" />}
        </>
      )}
      {s === 'varsity' && (
        <>
          <path d="M44 71 Q60 64 76 71" fill="none" stroke={t} strokeWidth="2.4" />
          <path d="M40.5 127 L79.5 127" stroke={t} strokeWidth="2" />
          {!back ? (
            <text x="48" y="101" textAnchor="middle" fontFamily="Rajdhani, sans-serif" fontWeight="900" fontSize="15" fill={t} stroke="#000" strokeOpacity="0.4" strokeWidth="0.5">
              F
            </text>
          ) : (
            <text x="60" y="104" textAnchor="middle" fontFamily="Rajdhani, sans-serif" fontWeight="900" fontSize="9" fill={t} letterSpacing="0.5">
              FIRETECH
            </text>
          )}
          {!back && <path d="M60 72 L60 127" stroke={t} strokeWidth="0.8" strokeDasharray="1.5 3" />}
        </>
      )}
      {s === 'forge-coat' && <ForgeCoatGlow t={t} neon={neon} still={still} back={back} />}
    </g>
  );
}

function Checks({ id, m, t }) {
  return (
    <defs>
      <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill={m} />
        <rect width="8" height="3" fill={t} opacity="0.55" />
        <rect width="3" height="8" fill={t} opacity="0.55" />
        <rect x="5" width="0.6" height="8" fill="#f5f0e6" opacity="0.35" />
      </pattern>
    </defs>
  );
}

const CRACKS = 'M40 90 L46 98 L43 108 L49 118 M80 86 L74 96 L78 106 L72 118 M36 150 L42 162 L38 176 M84 150 L78 164 L82 178 M60 140 L58 156 L62 170';

function ForgeCoatGlow({ t, neon, still, back }) {
  return (
    <g>
      <path d="M43 72 L49 61 L60 68 L71 61 L77 72" fill="#1a1210" stroke={t} strokeWidth="1.4" filter={neon} />
      {!back && <path d="M60 74 L60 132 L56 186 M60 132 L64 186" stroke={t} strokeWidth="0.9" opacity="0.7" />}
      <path d="M34 104 L86 104" stroke={t} strokeWidth="1.4" opacity="0.8" />
      <motion.path d={CRACKS} fill="none" stroke={t} strokeWidth="1.3" strokeLinecap="round" filter={neon} animate={still ? undefined : { opacity: [0.55, 1, 0.55] }} transition={loop(1.6)} />
      <path d="M27 186 L53 181 L60 188 L67 181 L93 186" fill="none" stroke={t} strokeWidth="1.6" filter={neon} />
    </g>
  );
}

/** A sleeve, inside the arm's group so it swings with it. `side` 'left' is the viewer's left arm. */
export function Sleeve({ item, side, neon }) {
  const [m, t] = item.colors;
  const s = item.style;
  const long = LONG_SLEEVES.has(s);
  const sleeveColor = s === 'varsity' ? t : m;
  const cuff = s === 'varsity' ? m : t;
  const d = long ? 'M33 82 L28.5 110 L27.4 126' : 'M33.5 81 L30.8 97';
  return (
    <g transform={side === 'right' ? MIRROR : undefined}>
      <path d={d} fill="none" stroke="#000" strokeOpacity="0.35" strokeWidth={long ? 16.2 : 18.2} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={s === 'forge-coat' ? '#1a1210' : sleeveColor} strokeWidth={long ? 15 : 17} strokeLinecap="round" strokeLinejoin="round" />
      {s === 'flannel' && <path d={d} fill="none" stroke={t} strokeOpacity="0.35" strokeWidth="5" strokeDasharray="2 4" />}
      {long ? (
        <path d="M21.2 125 L33.6 127.4" stroke={cuff} strokeWidth={s === 'forge-coat' ? 2.4 : 3} filter={s === 'forge-coat' ? neon : undefined} />
      ) : (
        <path d="M23.4 95 L38.6 98.8" stroke={cuff} strokeWidth="1.2" />
      )}
      {s === 'varsity' && <path d="M21.6 121.6 L34 124" stroke={m} strokeWidth="1.2" />}
    </g>
  );
}

// ----------------------------------------------------------------- pants

const HIPS = 'M41 126 L79 126 L78.5 146 L60 149 L41.5 146 Z';
const LEG = 'M41 138 L59.6 138 L57.6 168 L56 191 L42.5 191 L41.5 168 Z';
const SHORT_LEG = 'M41 138 L59.6 138 L58.6 158 L41.2 158 Z';

/** Pants over the suit's legs, down to the ankles (shorts stop above the knee). */
export function Pants({ item, back = false, neon, still }) {
  const [m, t] = item.colors;
  const s = item.style;
  const legPath = s === 'shorts' ? SHORT_LEG : LEG;
  return (
    <g>
      {[false, true].map((right) => (
        <g key={String(right)} transform={right ? MIRROR : undefined}>
          <path d={legPath} fill={m} stroke="#000" strokeOpacity="0.35" strokeWidth="0.8" />
          <path d={s === 'shorts' ? 'M52 140 L58.6 140 L58.2 158 L53 158 Z' : 'M52 140 L59.4 140 L57.4 168 L55.9 190 L51 190 Z'} {...shade} />
          {s === 'jeans' && (
            <>
              <path d="M43 140 L43.4 189" stroke={t} strokeWidth="0.7" strokeDasharray="1.6 1.4" />
              <path d="M42.5 186 L56.2 186" stroke={t} strokeWidth="2.4" opacity="0.8" />
            </>
          )}
          {s === 'joggers' && (
            <>
              <path d="M42 140 L42.6 186" stroke={t} strokeWidth="1.6" />
              <path d="M42.6 186.5 L56.2 186.5" stroke="#000" strokeOpacity="0.35" strokeWidth="4" />
            </>
          )}
          {s === 'shorts' && <path d="M41.2 156 L58.7 156" stroke={t} strokeWidth="2" />}
          {s === 'cargo' && (
            <>
              <rect x="40.4" y="150" width="8.5" height="11" rx="1" fill={m} stroke={t} strokeWidth="0.8" />
              <path d="M40.4 153 L48.9 153" stroke={t} strokeWidth="0.8" />
              <path d="M42.5 187 L56.2 187" stroke={t} strokeWidth="1.2" />
            </>
          )}
          {s === 'forge-greaves' && (
            <>
              <path d="M42.6 160 L56.6 160 L56 174 L49.5 178 L43 174 Z" fill="#2a1c16" stroke={t} strokeWidth="1.1" filter={neon} />
              <motion.path d="M45 142 L48 152 L45.5 158 M53 178 L51 188" fill="none" stroke={t} strokeWidth="1.2" filter={neon} animate={still ? undefined : { opacity: [0.5, 1, 0.5] }} transition={loop(1.4)} />
            </>
          )}
        </g>
      ))}
      <path d={HIPS} fill={m} stroke="#000" strokeOpacity="0.35" strokeWidth="0.8" />
      <path d="M41.2 129 L78.8 129" stroke="#000" strokeOpacity="0.4" strokeWidth="2.6" />
      {!back && s !== 'forge-greaves' && <rect x="57.4" y="127.6" width="5.2" height="3" rx="0.6" fill={t} />}
      {back && (s === 'jeans' || s === 'cargo') && (
        <g fill="none" stroke={t} strokeWidth="0.8">
          <path d="M45 134 L54 134 L53.5 142 L45.5 142 Z" />
          <path d="M66 134 L75 134 L74.5 142 L66.5 142 Z" />
        </g>
      )}
      {s === 'forge-greaves' && <path d="M41.2 132 L78.8 132" stroke={t} strokeWidth="1.2" filter={neon} />}
    </g>
  );
}

// ----------------------------------------------------------------- shoes

const SNEAKER = 'M41 197 L57 196.5 L58.6 206 Q59 211 54 211 L37 211 Q33 211 35 205.5 Q37.5 199.5 41 197 Z';
const HIGHTOP = 'M41 188 L57.4 188 L58.6 206 Q59 211 54 211 L37 211 Q33 211 35 205.5 Q38 201 40.6 199 Z';
const SOLE = 'M34.5 207.2 L59 207.2 L59 209.4 Q59 211.6 55 211.6 L37 211.6 Q34 211.6 34.5 207.2 Z';

/** Shoes over the suit's boots. */
export function Shoes({ item, neon, still }) {
  const [m, t] = item.colors;
  const s = item.style;
  const tall = s === 'hightop' || s === 'boot' || s === 'forge-boot';
  return (
    <g>
      {[false, true].map((right) => (
        <g key={String(right)} transform={right ? MIRROR : undefined}>
          <path d={tall ? HIGHTOP : SNEAKER} fill={m} stroke="#000" strokeOpacity="0.45" strokeWidth="0.8" />
          <path d={SOLE} fill={s === 'boot' || s === 'forge-boot' ? '#1a1210' : '#ececec'} />
          {s === 'sneaker' && <path d="M40.5 204 L45.5 200.6 L45 203.6 L51.5 200" fill="none" stroke={t} strokeWidth="1.5" strokeLinejoin="round" />}
          {s === 'sneaker' && <path d="M45 198.5 L52 198 M45.5 200 L51 199.7" stroke="#000" strokeOpacity="0.4" strokeWidth="0.6" />}
          {s === 'hightop' && (
            <>
              <path d="M44 191 L53 194 M53 191 L44 194 M44 195 L53 198 M53 195 L44 198" stroke={t} strokeWidth="0.7" />
              <circle cx="40.6" cy="197" r="2.1" fill={t} />
              <path d="M34.5 207.2 L59 207.2" stroke={t} strokeWidth="0.9" />
            </>
          )}
          {s === 'boot' && (
            <>
              <path d="M44 191 L53 191 M44 194.5 L53 194.5 M44 198 L53 198" stroke={t} strokeWidth="0.9" />
              <path d="M40.8 188 L57.4 188" stroke="#000" strokeOpacity="0.4" strokeWidth="2" />
            </>
          )}
          {s === 'forge-boot' && (
            <>
              <path d="M41.5 192 L57 192 M41 198 L57.5 198" stroke={t} strokeWidth="0.9" opacity="0.8" />
              <motion.path d={SOLE} fill={t} filter={neon} animate={still ? undefined : { opacity: [0.6, 1, 0.6] }} transition={loop(1.2)} />
            </>
          )}
        </g>
      ))}
    </g>
  );
}

// -------------------------------------------------- hats (head coordinates)

/** A hat, in the head's 100 × 100 box. From behind, caps lose their brim. */
export function Hat({ item, back = false, neon, still }) {
  const [m, t] = item.colors;
  switch (item.style) {
    case 'cap':
      return (
        <g>
          <path d="M32.5 36 C32 19 41 13.5 50 13.5 C59 13.5 68 19 67.5 36 Z" fill={m} stroke="#000" strokeOpacity="0.4" strokeWidth="0.8" />
          <path d="M50 13.5 L50 36" stroke="#000" strokeOpacity="0.3" strokeWidth="0.8" />
          <circle cx="50" cy="14.2" r="1.6" fill={t} />
          {back ? (
            <path d="M43 33 L57 33" stroke={t} strokeWidth="2.2" />
          ) : (
            <>
              <text x="50" y="30" textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontWeight="900" fontSize="6.5" fill="#fff">
                {'</>'}
              </text>
              <path d="M28.5 36 Q50 31.5 71.5 36 Q73.5 39.5 69 40.5 Q50 37.5 31 40.5 Q26.5 39.5 28.5 36 Z" fill={t} stroke="#000" strokeOpacity="0.4" strokeWidth="0.6" />
            </>
          )}
        </g>
      );
    case 'beanie':
      return (
        <g>
          <path d="M33 38 C32 18 42 12 50 12 C58 12 68 18 67 38 Z" fill={m} stroke="#000" strokeOpacity="0.4" strokeWidth="0.8" />
          {[40, 45, 50, 55, 60].map((x) => (
            <path key={x} d={`M${x} 16 L${x} 30`} stroke="#000" strokeOpacity="0.18" strokeWidth="1.2" />
          ))}
          <path d="M31.8 30.5 L68.2 30.5 L68.6 39 L31.4 39 Z" fill={m} stroke="#000" strokeOpacity="0.4" strokeWidth="0.8" />
          <path d="M31.6 34.8 L68.4 34.8" stroke={t} strokeWidth="1.6" />
          <circle cx="50" cy="10" r="4.6" fill={t} />
        </g>
      );
    case 'headset':
      return (
        <g>
          <path d="M33 44 C30 16 70 16 67 44" fill="none" stroke={m} strokeWidth="4.2" strokeLinecap="round" />
          <path d="M34.6 40 C33 20 67 20 65.4 40" fill="none" stroke={t} strokeWidth="0.9" filter={neon} />
          {[29.5, 63.5].map((x) => (
            <g key={x}>
              <rect x={x} y="39" width="7" height="15" rx="3" fill={m} stroke="#000" strokeOpacity="0.5" strokeWidth="0.6" />
              <rect x={x + 1.6} y="42" width="3.8" height="9" rx="1.6" fill={t} opacity="0.85" filter={neon} />
            </g>
          ))}
          {!back && <path d="M32 52 Q34 63 45 63" fill="none" stroke={m} strokeWidth="1.6" strokeLinecap="round" />}
          {!back && <circle cx="46" cy="63" r="1.9" fill={t} />}
        </g>
      );
    case 'visor':
      return (
        <g>
          <path d="M33 38 Q50 29 67 38" fill="none" stroke="#15171c" strokeWidth="3" strokeLinecap="round" />
          {!back && (
            <>
              <path d="M29.5 40 Q50 35.5 70.5 40 L69.5 50.5 Q50 46.5 30.5 50.5 Z" fill={m} opacity="0.5" />
              <path d="M29.5 40 Q50 35.5 70.5 40 L69.5 50.5 Q50 46.5 30.5 50.5 Z" fill="none" stroke={t} strokeWidth="1.2" filter={neon} />
              <motion.path d="M33 43 L67 41.6" stroke="#fff" strokeWidth="0.8" animate={still ? undefined : { opacity: [0.2, 0.9, 0.2] }} transition={loop(2.4)} />
            </>
          )}
        </g>
      );
    case 'crown':
      return (
        <g>
          <path d="M34 31 L36 15 L42 24 L46 10 L50 21 L54 10 L58 24 L64 15 L66 31 Z" fill={m} stroke="#7a4a00" strokeWidth="0.8" filter={neon} />
          <path d="M33.6 30 L66.4 30 L65.8 36 L34.2 36 Z" fill={m} stroke="#7a4a00" strokeWidth="0.8" />
          {[42, 50, 58].map((x) => (
            <circle key={x} cx={x} cy="33" r="1.6" fill={t} />
          ))}
          {!still &&
            [36, 46, 54, 64].map((x, i) => (
              <motion.path
                key={x}
                d={`M${x - 1.6} ${x === 46 || x === 54 ? 10 : 15} Q${x} ${x === 46 || x === 54 ? 3 : 8} ${x + 1.6} ${x === 46 || x === 54 ? 10 : 15} Z`}
                fill={t}
                filter={neon}
                animate={{ opacity: [0.3, 1, 0.3], scaleY: [0.8, 1.3, 0.8] }}
                style={{ originX: `${x}px`, originY: `${x === 46 || x === 54 ? 10 : 15}px` }}
                transition={loop(0.9, i * 0.2)}
              />
            ))}
        </g>
      );
    default:
      return null;
  }
}

// ----------------------------------------------- glasses (head coordinates)

const EYES = [43.3, 56.7];
const SHADE_LENS = 'M37 42.6 L49 42.6 L48.6 47.6 Q47.2 51 43 51 Q38.2 51 37.4 47.4 Z';

/** Glasses over the eyes, in the head's box. Not drawn from behind. */
export function Glasses({ item, neon, still, uid }) {
  const [m, t] = item.colors;
  const temples = <path d="M37.6 45 L34.6 44 M62.4 45 L65.4 44" stroke={m} strokeWidth="1.2" />;
  switch (item.style) {
    case 'round':
      return (
        <g>
          {EYES.map((x) => (
            <circle key={x} cx={x} cy="46.2" r="5.2" fill="#fff" fillOpacity="0.1" stroke={m} strokeWidth="1.2" />
          ))}
          <path d="M48.5 45.6 Q50 44.4 51.5 45.6" fill="none" stroke={m} strokeWidth="1" />
          {temples}
        </g>
      );
    case 'square':
      return (
        <g>
          {EYES.map((x) => (
            <rect key={x} x={x - 5.6} y="42.2" width="11.2" height="8" rx="1.4" fill="#fff" fillOpacity="0.08" stroke={m} strokeWidth="1.6" />
          ))}
          <path d="M48.9 45 L51.1 45" stroke={m} strokeWidth="1.4" />
          {temples}
        </g>
      );
    case 'shades':
    case 'shades-rgb': {
      const grad = `og${uid}`;
      return (
        <g>
          {item.style === 'shades-rgb' && (
            <defs>
              <linearGradient id={grad} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor={m} />
                <stop offset="1" stopColor={t} />
              </linearGradient>
            </defs>
          )}
          {[false, true].map((right) => (
            <path key={String(right)} d={SHADE_LENS} transform={right ? 'translate(100 0) scale(-1 1)' : undefined} fill={item.style === 'shades-rgb' ? `url(#${grad})` : m} stroke="#000" strokeWidth="0.9" />
          ))}
          <path d="M49 43.6 L51 43.6" stroke="#000" strokeWidth="1.4" />
          <path d="M39 44.6 L42.5 44.2" stroke={item.style === 'shades-rgb' ? '#fff' : t} strokeWidth="0.9" opacity="0.85" />
          {temples}
        </g>
      );
    }
    case 'forge-visor':
      return (
        <g>
          <path d="M34.6 42 L65.4 42 L64.4 49.6 Q50 52.4 35.6 49.6 Z" fill="#1a1210" stroke={m} strokeWidth="1" />
          <motion.path d="M36.5 44.5 L63.5 44.5 L62.8 48 Q50 50.2 37.2 48 Z" fill={m} filter={neon} animate={still ? undefined : { opacity: [0.65, 1, 0.65] }} transition={loop(1.3)} />
          <path d="M38 45.4 L47 45.2" stroke={t} strokeWidth="0.8" />
        </g>
      );
    default:
      return null;
  }
}

// --------------------------------------------------------------- weapons

/**
 * A weapon held in a fist at (x, y), pointing up and leaning outwards. Drawn
 * before the fist, so the hand closes over the grip.
 */
export function Weapon({ item, x, y, lean, neon, still }) {
  const [m, t] = item.colors;
  return (
    <g transform={`translate(${x} ${y}) rotate(${lean})`}>
      <WeaponShape style={item.style} m={m} t={t} neon={neon} still={still} />
    </g>
  );
}

function WeaponShape({ style, m, t, neon, still }) {
  switch (style) {
    case 'wrench':
      return (
        <g>
          <rect x="-2.3" y="-48" width="4.6" height="58" rx="2.2" fill={m} stroke="#000" strokeOpacity="0.5" strokeWidth="0.6" />
          <path d="M-3.4 -60.5 A7.4 7.4 0 1 0 3.4 -60.5" fill="none" stroke={m} strokeWidth="4.4" />
          <rect x="-2.6" y="-6" width="5.2" height="13" rx="1" fill={t} />
        </g>
      );
    case 'bat':
      return (
        <g>
          <path d="M-2 9 L-2.6 -18 L-5 -58 Q-5 -65 0 -65 Q5 -65 5 -58 L2.6 -18 L2 9 Z" fill={m} stroke="#000" strokeOpacity="0.5" strokeWidth="0.6" />
          <ellipse cx="0" cy="9.5" rx="3.4" ry="1.6" fill={m} stroke="#000" strokeOpacity="0.5" strokeWidth="0.5" />
          <rect x="-2.6" y="-9" width="5.2" height="16" fill={t} />
          <text x="0" y="-38" textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontWeight="900" fontSize="4.6" fill={t} transform="rotate(-90 0 -38)">
            BUG
          </text>
        </g>
      );
    case 'hammer':
      return (
        <g>
          <rect x="-1.9" y="-48" width="3.8" height="58" rx="1.4" fill="#3b2a1e" />
          <rect x="-13" y="-60" width="26" height="13" rx="2" fill={m} stroke="#000" strokeOpacity="0.5" strokeWidth="0.7" />
          <path d="M-13 -55.5 L13 -55.5 M-13 -51.5 L13 -51.5" stroke={t} strokeWidth="1" />
          <rect x="-2.6" y="-6" width="5.2" height="13" rx="1" fill={t} />
        </g>
      );
    case 'blade':
      return (
        <g>
          <rect x="-2" y="-4" width="4" height="13" rx="1" fill="#15171c" />
          <rect x="-8" y="-7" width="16" height="3.4" fill="#2a2d35" stroke={m} strokeWidth="0.6" />
          <path d="M-3.3 -7 L-3.3 -57 L0 -67 L3.3 -57 L3.3 -7 Z" fill={m} opacity="0.8" filter={neon} />
          <path d="M-1 -9 L-1 -56 L0 -61 L1 -56 L1 -9 Z" fill={t} />
          {!still &&
            [-20, -38, -52].map((py, i) => (
              <motion.rect key={py} x="5" y={py} width="2.2" height="2.2" fill={m} animate={{ opacity: [0, 1, 0], x: [4, 8, 10] }} transition={loop(1.6, i * 0.4)} />
            ))}
        </g>
      );
    case 'staff':
      return (
        <g>
          <rect x="-1.6" y="-76" width="3.2" height="96" rx="1.4" fill={m} />
          <path d="M-1.8 -66 L1.8 -66 M-1.8 -10 L1.8 -10" stroke={t} strokeWidth="2" />
          <path d="M-4.5 -76 Q-8 -85 -3 -92 M4.5 -76 Q8 -85 3 -92" fill="none" stroke={m} strokeWidth="1.6" strokeLinecap="round" />
          <motion.circle cx="0" cy="-84" r="5.4" fill={t} filter={neon} animate={still ? undefined : { r: [4.8, 6, 4.8], opacity: [0.8, 1, 0.8] }} transition={loop(1.8)} />
          <circle cx="-1.6" cy="-85.6" r="1.4" fill="#fff" opacity="0.8" />
        </g>
      );
    case 'axe':
      return (
        <g>
          <rect x="-1.9" y="-52" width="3.8" height="62" rx="1.4" fill="#3b2a1e" />
          <path d="M0 -60 C8 -66 16 -62 18 -51 C14 -47 8 -47 2 -49 L-2 -49 C-8 -47 -14 -47 -18 -51 C-16 -62 -8 -66 0 -60 Z" fill={m} stroke="#000" strokeOpacity="0.5" strokeWidth="0.7" />
          <path d="M16 -61 C18.5 -57 18.6 -53 18 -51 M-16 -61 C-18.5 -57 -18.6 -53 -18 -51" fill="none" stroke={t} strokeWidth="1.6" filter={neon} />
          <path d="M0 -58 L-2 -53 L1 -53 L-1 -49" fill="none" stroke={t} strokeWidth="0.9" />
          <rect x="-2.6" y="-6" width="5.2" height="13" rx="1" fill={t} />
        </g>
      );
    case 'forge-sword':
      return (
        <g>
          <rect x="-2.3" y="-3" width="4.6" height="15" rx="1" fill="#1a1210" stroke={t} strokeWidth="0.6" />
          <path d="M-12 -7 L12 -7 L8.5 -1 L-8.5 -1 Z" fill="#1a1210" stroke={t} strokeWidth="1" filter={neon} />
          <path d="M-5.2 -7 L-5.2 -70 L0 -86 L5.2 -70 L5.2 -7 Z" fill={m} stroke={t} strokeWidth="1" filter={neon} />
          <motion.path d="M-1.5 -11 L-1.5 -68 L0 -77 L1.5 -68 L1.5 -11 Z" fill={t} filter={neon} animate={still ? undefined : { opacity: [0.6, 1, 0.6] }} transition={loop(1.1)} />
          <text x="0" y="-24" textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontWeight="900" fontSize="4" fill="#ffd27a" transform="rotate(-90 0 -24)">
            {'{ }'}
          </text>
          {!still &&
            [0, 1, 2, 3].map((i) => (
              <motion.circle key={i} cx={i % 2 ? 4 : -4} cy="-30" r="1.1" fill={t} filter={neon} animate={{ cy: [-20 - i * 12, -60 - i * 8], opacity: [0, 1, 0] }} transition={loop(1.8, i * 0.45)} />
            ))}
        </g>
      );
    default:
      return null;
  }
}

/** Two or more legend pieces: embers drift up around the player, a pro's mark. */
export function ProEmbers({ still }) {
  if (still) return null;
  return (
    <g>
      {[18, 34, 86, 102, 26, 94].map((x, i) => (
        <motion.circle key={i} cx={x} r={1.3} fill="#ffb400" animate={{ cy: [200 - (i % 3) * 20, 60 - (i % 2) * 20], opacity: [0, 0.95, 0] }} transition={{ repeat: Infinity, duration: 3 + (i % 3) * 0.6, delay: i * 0.5, ease: 'easeOut' }} />
      ))}
    </g>
  );
}
