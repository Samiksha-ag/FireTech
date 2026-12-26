import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { characterById } from '@firetech/shared/constants';
import CharacterFigure from '../../components/CharacterFigure.jsx';

// Fixed spots for the floating sparks, so the stage looks the same on every render.
const SPARKS = [
  [8, 70, 0], [16, 40, 1.8], [27, 82, 0.6], [35, 30, 2.6], [44, 64, 1.2], [52, 22, 3.1], [58, 78, 0.3],
  [66, 46, 2.2], [73, 26, 1.5], [81, 72, 2.9], [89, 38, 0.9], [94, 60, 2.4], [22, 18, 3.4], [70, 88, 1.1],
];

/**
 * The lobby: your character on a glowing stage, party members beside you and
 * open seats that invite friends. While searching, rings pulse under your feet.
 */
export default function LobbyStage({ slots, searching = false, onInvite = null, className = '' }) {
  const calm = useReducedMotion();
  const self = slots.find((s) => s.self);
  const hue = characterById(self?.characterId).primary;

  return (
    <section
      aria-label="Lobby"
      className={`clip-corner relative h-[340px] overflow-hidden border border-line sm:h-[440px] lg:h-[clamp(440px,calc(100vh-250px),660px)] ${className}`}
      style={{ background: `radial-gradient(ellipse 70% 60% at 50% 62%, ${hue}38, transparent 70%), linear-gradient(180deg, #0b1220 0%, #07090d 100%)` }}
    >
      <StageBackdrop hue={hue} calm={calm} />

      {slots.map((slot) => (
        <Seat key={slot.uid} slot={slot} searching={searching && slot.self} calm={calm} onInvite={onInvite} />
      ))}

      <AnimatePresence>
        {searching && (
          <motion.p
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute inset-x-0 top-3 text-center font-display text-sm font-bold uppercase tracking-[0.3em]"
            style={{ color: hue }}
          >
            Searching…
          </motion.p>
        )}
      </AnimatePresence>
    </section>
  );
}

/** The stage scenery: light from above, a floor grid in perspective and drifting sparks, in one colour. */
export function StageBackdrop({ hue, calm }) {
  return (
    <>
      {/* light beams from above */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-full opacity-60"
        style={{ background: `conic-gradient(from 180deg at 50% -10%, transparent 160deg, ${hue}22 172deg, transparent 180deg, ${hue}18 188deg, transparent 200deg)` }}
      />
      {/* the floor grid, in perspective */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[46%] overflow-hidden" style={{ perspective: '320px' }}>
        <div
          className="absolute -left-1/2 top-0 h-[200%] w-[200%]"
          style={{
            transform: 'rotateX(62deg)',
            transformOrigin: 'top',
            backgroundImage: `linear-gradient(${hue}40 1px, transparent 1px), linear-gradient(90deg, ${hue}40 1px, transparent 1px)`,
            backgroundSize: '36px 36px',
            maskImage: 'linear-gradient(180deg, transparent 0%, #000 30%, #000 60%, transparent 100%)',
          }}
        />
      </div>
      {/* sparks drifting up */}
      {!calm &&
        SPARKS.map(([x, y, delay]) => (
          <motion.span
            key={`${x}-${y}`}
            aria-hidden
            className="pointer-events-none absolute size-1 rounded-full"
            style={{ left: `${x}%`, top: `${y}%`, background: hue, boxShadow: `0 0 6px ${hue}` }}
            animate={{ y: [0, -36, -72], opacity: [0, 0.9, 0] }}
            transition={{ repeat: Infinity, duration: 4.5, delay, ease: 'easeOut' }}
          />
        ))}
    </>
  );
}

function Seat({ slot, searching, calm, onInvite }) {
  const height = `${78 * slot.scale}%`;
  const place = { left: `${slot.x}%`, bottom: '8%', height, zIndex: slot.self ? 3 : 2 };

  if (slot.kind === 'open') {
    return (
      <div className="absolute flex -translate-x-1/2 flex-col items-center justify-end" style={place}>
        <button
          type="button"
          onClick={onInvite ?? undefined}
          disabled={!onInvite}
          className="group flex h-full flex-col items-center justify-end"
          aria-label={slot.invited ? 'Invite sent' : 'Invite a friend'}
        >
          <span className="relative h-full opacity-25 transition-opacity group-hover:opacity-45">
            <CharacterFigure characterId="kernel" idle={false} locked className="h-full w-auto" title="" />
          </span>
          <span className="clip-corner-sm absolute top-[38%] border border-dashed border-fg/40 bg-ink/70 px-2 py-1 font-display text-[11px] font-bold uppercase tracking-wider text-fg/80 group-hover:border-accent group-hover:text-accent">
            {slot.invited ? 'Invited…' : '+ Invite'}
          </span>
        </button>
        <Platform hue="#8392a5" dim />
      </div>
    );
  }

  const c = characterById(slot.characterId);
  return (
    <div className="absolute flex -translate-x-1/2 flex-col items-center justify-end" style={place}>
      <div className="mb-1 whitespace-nowrap text-center leading-tight">
        <div className={`font-display font-bold uppercase tracking-wide ${slot.self ? 'text-sm sm:text-base' : 'text-[11px] sm:text-xs'}`}>
          {slot.leader && <span className="text-warn" title="Party leader">★ </span>}
          {slot.username}
        </div>
        <div className="font-mono text-[10px] text-muted">
          LV {slot.level}
          {slot.self && <span style={{ color: c.primary }}> · YOU</span>}
        </div>
      </div>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={c.id}
          className="relative min-h-0 flex-1"
          initial={calm ? false : { opacity: 0, y: 24, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
        >
          <CharacterFigure characterId={c.id} level={slot.level} className="h-full w-auto drop-shadow-[0_8px_18px_rgba(0,0,0,0.6)]" />
        </motion.div>
      </AnimatePresence>
      <Platform hue={c.primary} pulse={searching} calm={calm} />
    </div>
  );
}

export function Platform({ hue, pulse = false, dim = false, calm = false }) {
  return (
    <div aria-hidden className="pointer-events-none absolute -bottom-[6%] left-1/2 h-[12%] w-[150%] -translate-x-1/2">
      <div
        className="absolute inset-0"
        style={{ borderRadius: '50%', background: `radial-gradient(closest-side, ${hue}${dim ? '30' : '70'}, ${hue}10 70%, transparent)` }}
      />
      <div className="absolute inset-[18%]" style={{ borderRadius: '50%', border: `1.5px solid ${hue}${dim ? '40' : 'aa'}`, boxShadow: dim ? 'none' : `0 0 14px ${hue}` }} />
      {pulse &&
        !calm &&
        [0, 0.7, 1.4].map((delay) => (
          <motion.div
            key={delay}
            className="absolute inset-[18%]"
            style={{ borderRadius: '50%', border: `2px solid ${hue}` }}
            initial={{ scale: 0.8, opacity: 0.9 }}
            animate={{ scale: 1.9, opacity: 0 }}
            transition={{ repeat: Infinity, duration: 2.1, delay, ease: 'easeOut' }}
          />
        ))}
    </div>
  );
}
