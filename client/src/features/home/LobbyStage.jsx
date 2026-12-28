import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { characterById, legendCount } from '@firetech/shared/constants';
import CharacterFigure from '../../components/CharacterFigure.jsx';
import TurntableFigure from '../../components/TurntableFigure.jsx';
import RankBadge from '../../components/RankBadge.jsx';

// Fixed spots for the floating sparks, so the stage looks the same on every render.
const SPARKS = [
  [8, 70, 0], [16, 40, 1.8], [27, 82, 0.6], [35, 30, 2.6], [44, 64, 1.2], [52, 22, 3.1], [58, 78, 0.3],
  [66, 46, 2.2], [73, 26, 1.5], [81, 72, 2.9], [89, 38, 0.9], [94, 60, 2.4], [22, 18, 3.4], [70, 88, 1.1],
];

/**
 * The lobby: your character on a glowing stage, party members beside you and
 * open seats that invite friends. While searching, rings pulse under your feet.
 * `bare` drops the frame and fills its parent (the full-screen lobby, whose
 * scenery sits behind it); there your own character turns on a turntable.
 * `seatActions` makes teammates tappable: { menuFor(uid) → seatMenu items, onPick(item, slot) }.
 */
export default function LobbyStage({ slots, searching = false, onInvite = null, className = '', bare = false, rating = null, voice = null, seatActions = null, selfExtra = null }) {
  const calm = useReducedMotion();
  const self = slots.find((s) => s.self);
  const hue = characterById(self?.characterId).primary;

  if (bare) {
    return (
      <section aria-label="Lobby" className={`absolute ${className}`}>
        {slots.map((slot) => (
          <Seat key={slot.uid} slot={slot} searching={searching && slot.self} calm={calm} onInvite={onInvite} bare rating={slot.self ? rating : null} voice={voice} seatActions={seatActions} extra={slot.self ? selfExtra : null} />
        ))}
        <AnimatePresence>
          {searching && (
            <motion.p
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="absolute inset-x-0 top-0 text-center font-display text-sm font-bold uppercase tracking-[0.3em]"
              style={{ color: hue }}
            >
              Searching…
            </motion.p>
          )}
        </AnimatePresence>
      </section>
    );
  }

  return (
    <section
      aria-label="Lobby"
      className={`clip-corner relative h-[340px] overflow-hidden border border-line sm:h-[440px] lg:h-[clamp(440px,calc(100vh-250px),660px)] ${className}`}
      style={{ background: `radial-gradient(ellipse 70% 60% at 50% 62%, ${hue}38, transparent 70%), linear-gradient(180deg, #1a1512 0%, #0a0a0c 100%)` }}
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

// The far city: towers of servers with lit windows, the same on every render.
const TOWERS = Array.from({ length: 34 }, (_, i) => {
  const r = (n) => (Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1;
  const w = 26 + Math.abs(r(1)) * 34;
  const h = 70 + Math.abs(r(2)) * 190;
  return { x: i * 48 + Math.abs(r(3)) * 14 - 20, w, h, lit: Math.abs(r(4)) };
});

// Molten Forge: windows glow like embers and gold, with a few teal screens.
const WINDOW_HUES = ['#ffb400', '#ff5a1f', '#14e0c8', '#ffd27a'];
const FORGE = '#ff7a1a'; // the floor grid and the light beams
// Glowing cracks in the stage floor, like cooling lava.
const CRACKS = 'M0 40 L120 52 L180 34 L300 60 L420 44 M1600 46 L1460 58 L1390 38 L1260 64 L1150 48 M520 110 L640 96 L700 122 M900 118 L1000 98 L1120 120 M200 150 L360 170 M1240 160 L1420 146';

/** The full-screen lobby's world: a forge city at night under an ember sky, molten cracks in the floor, a ring in your colour behind you. */
export function LobbyScenery({ hue, calm }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{
        background: `radial-gradient(ellipse 55% 50% at 50% 58%, ${hue}2e, transparent 70%), radial-gradient(ellipse 95% 28% at 50% 61%, #ff5a1f55, transparent 70%), linear-gradient(180deg, #08080b 0%, #121014 30%, #2a140a 53%, #3a1a08 60%, #120d0b 68%, #0a0a0c 100%)`,
      }}
    >
      {/* an ember sun sinking behind the city */}
      <div className="absolute left-[70%] top-[24%] size-[22vh] rounded-full" style={{ background: 'radial-gradient(circle at 50% 50%, #ffe2a3 0%, #ffb400 35%, #ff5a1f 62%, #ff5a1f00 72%)', boxShadow: '0 0 120px #ff5a1f88' }} />
      {/* teal hologram screens floating over the city */}
      {[[14, 22, 7], [86, 30, 5], [31, 14, 4]].map(([x, y, w]) => (
        <motion.div
          key={x}
          className="absolute border border-[#14e0c8aa]"
          style={{ left: `${x}%`, top: `${y}%`, width: `${w}vw`, height: `${w * 0.55}vw`, background: 'linear-gradient(180deg, #14e0c826, #14e0c808)', boxShadow: '0 0 24px #14e0c844' }}
          animate={calm ? undefined : { opacity: [0.55, 0.9, 0.55] }}
          transition={{ repeat: Infinity, duration: 3 + x / 30, ease: 'easeInOut' }}
        >
          <div className="mx-[12%] mt-[14%] h-px bg-[#14e0c8]" />
          <div className="mx-[12%] mt-[10%] h-px w-1/2 bg-[#14e0c8aa]" />
          <div className="mx-[12%] mt-[10%] h-px w-1/3 bg-[#ffb400aa]" />
        </motion.div>
      ))}
      <svg className="absolute inset-x-0 bottom-[38%] h-[48%] w-full" viewBox="0 0 1600 300" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="lobby-tower" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#24201f" />
            <stop offset="1" stopColor="#0e0c0d" />
          </linearGradient>
        </defs>
        {TOWERS.map((t, i) => {
          const glow = WINDOW_HUES[i % WINDOW_HUES.length];
          return (
            <g key={i} opacity={0.6 + (i % 3) * 0.13}>
              <rect x={t.x} y={300 - t.h} width={t.w} height={t.h} fill="url(#lobby-tower)" />
              <rect x={t.x} y={300 - t.h} width={t.w} height="2" fill={glow} opacity="0.6" />
              {Array.from({ length: Math.floor(t.h / 22) }, (_, j) =>
                (j + i) % 3 === 0 || t.lit > 0.7 ? <rect key={j} x={t.x + 5} y={300 - t.h + 10 + j * 22} width={t.w - 10} height="3" fill={glow} opacity={0.2 + ((j * 7 + i) % 5) * 0.07} /> : null,
              )}
            </g>
          );
        })}
        <rect x="0" y="295" width="1600" height="5" fill="#ff5a1f" opacity="0.6" />
      </svg>
      {/* lava cracks across the floor */}
      <svg className="absolute inset-x-0 bottom-0 h-[38%] w-full" viewBox="0 0 1600 200" preserveAspectRatio="none">
        <motion.path d={CRACKS} fill="none" stroke="#ff7a1a" strokeWidth="2.5" strokeLinecap="round" style={{ filter: 'drop-shadow(0 0 6px #ff5a1f)' }} animate={calm ? undefined : { opacity: [0.35, 0.8, 0.35] }} transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }} />
      </svg>
      {/* the ring behind your character */}
      <motion.div
        className="absolute left-1/2 top-[44%] aspect-square h-[62%] -translate-x-1/2 -translate-y-1/2"
        style={{ borderRadius: '50%', border: `2px solid ${hue}66`, boxShadow: `0 0 60px ${hue}44, inset 0 0 60px ${hue}22` }}
        animate={calm ? undefined : { rotate: 360 }}
        transition={{ repeat: Infinity, duration: 40, ease: 'linear' }}
      >
        <div className="absolute inset-[6%]" style={{ borderRadius: '50%', border: '1px dashed #ffb40055' }} />
      </motion.div>
      <StageBackdrop hue={FORGE} calm={calm} />
      <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 85% 80% at 50% 50%, transparent 55%, #050506d9 100%)' }} />
    </div>
  );
}

function Seat({ slot, searching, calm, onInvite, bare = false, rating = null, voice = null, seatActions = null, extra = null }) {
  const [lifted, setLifted] = useState(false); // a teammate's open menu goes above everyone
  const height = `${(bare ? 72 : 78) * slot.scale}%`;
  const place = { left: `${slot.x}%`, bottom: bare ? '15%' : '8%', height, zIndex: lifted ? 6 : slot.self ? 3 : 2 };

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
  if (bare && slot.self) {
    return (
      <div className="absolute flex -translate-x-1/2 flex-col items-center justify-end" style={place}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={c.id}
            className="relative min-h-0 flex-1"
            initial={calm ? false : { opacity: 0, y: 24, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          >
            <TurntableFigure characterId={c.id} level={slot.level} outfit={slot.outfit} emote={slot.emote?.style ?? null} emoteKey={slot.emote?.key ?? 0} className="h-full" />
            <EmoteBubble emote={slot.emote} />
          </motion.div>
        </AnimatePresence>
        <Platform hue={c.primary} pulse={searching} calm={calm} />
        {/* the nameplate under your feet, with your mic and speaker beside it */}
        <div className="absolute -bottom-[17%] flex items-center gap-1 whitespace-nowrap">
          <div className="clip-corner-sm flex items-center gap-1.5 border bg-ink/80 px-2 py-0.5 backdrop-blur" style={{ borderColor: `${c.primary}99` }}>
            {rating != null && <RankBadge rating={rating} size={18} />}
            {slot.leader && <LeaderFlag />}
            {legendCount(slot.outfit) > 0 && <ProChip />}
            <span className="font-display text-sm font-bold uppercase tracking-wide">{slot.username}</span>
            <span className="font-mono text-[10px]" style={{ color: c.primary }}>
              LV {slot.level}
            </span>
          </div>
          {voice && <VoiceButtons voice={voice} />}
          {extra}
        </div>

      </div>
    );
  }
  const tappable = Boolean(seatActions && !slot.self);
  return (
    <div className="absolute flex -translate-x-1/2 flex-col items-center justify-end" style={place}>
      {tappable ? <TeammateMenu slot={slot} seatActions={seatActions} onOpen={setLifted} /> : null}
      <div className="mb-1 whitespace-nowrap text-center leading-tight">
        <div className={`flex items-center justify-center gap-1 font-display font-bold uppercase tracking-wide ${slot.self ? 'text-sm sm:text-base' : 'text-[11px] sm:text-xs'}`}>
          {slot.leader && <LeaderFlag />}
          {legendCount(slot.outfit) > 0 && <ProChip />}
          {slot.username}
          {!slot.self && <MicBadge state={voice?.micOf(slot.uid) ?? null} />}
        </div>
        {!slot.self && voice?.state.on && <LinkNote status={voice.linkOf(slot.uid)} />}
        <div className="font-mono text-[10px] text-muted">
          LV {slot.level}
          {slot.self && <span style={{ color: c.primary }}> · YOU</span>}
        </div>
        {slot.ready != null && (
          <div className="mt-0.5 flex justify-center">
            <ReadyTag ready={slot.ready} />
          </div>
        )}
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
          <CharacterFigure characterId={c.id} level={slot.level} outfit={slot.outfit} emote={slot.emote?.style ?? null} emoteKey={slot.emote?.key ?? 0} className="h-full w-auto drop-shadow-[0_8px_18px_rgba(0,0,0,0.6)]" />
          <EmoteBubble emote={slot.emote} />
        </motion.div>
      </AnimatePresence>
      <Platform hue={c.primary} pulse={searching} calm={calm} />
    </div>
  );
}

const MENU_LABEL = { inspect: '🔍 Inspect', add: '➕ Add friend', accept: '✅ Accept friend', sent: 'Request sent', lead: '👑 Make leader', kick: '🚫 Kick out' };
const MENU_SURE = { lead: 'Tap again: make leader', kick: 'Tap again to kick' };

/**
 * Tap a teammate: their profile and a friend request (if you aren't friends).
 * The leader also gets Make leader and Kick out (both ask once more, so a stray tap does nothing).
 * The tap target covers the teammate's name and figure.
 */
function TeammateMenu({ slot, seatActions, onOpen }) {
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  const box = useRef(null);
  useEffect(() => onOpen(open), [open, onOpen]);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !box.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', away);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const pick = (item) => {
    if (MENU_SURE[item] && sure !== item) return setSure(item); // handing over or kicking asks once more
    setOpen(false);
    seatActions.onPick(item, slot);
  };

  return (
    <div ref={box} className="absolute inset-0 z-10">
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          setSure(false);
        }}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`${slot.username}: options`}
        className="absolute inset-0 cursor-pointer"
      />
      {open && (
        <div role="menu" aria-label={slot.username} className="clip-corner-sm absolute bottom-[calc(100%+4px)] left-1/2 w-40 -translate-x-1/2 short:bottom-auto short:left-auto short:right-[calc(100%+4px)] short:top-[18%] short:translate-x-0 border border-accent/50 bg-panel/95 py-1 text-sm shadow-xl backdrop-blur">
          <p className="truncate border-b border-line px-3 pb-1 font-display text-xs font-bold uppercase tracking-wider text-muted">{slot.username}</p>
          {seatActions.menuFor(slot.uid).map((item) =>
            item === 'sent' ? (
              <p key={item} className="px-3 py-1.5 text-xs text-muted">
                {MENU_LABEL.sent}
              </p>
            ) : (
              <button
                key={item}
                type="button"
                role="menuitem"
                onClick={() => pick(item)}
                className={`block w-full px-3 py-1.5 text-left hover:bg-panel-2 ${item === 'kick' ? 'text-danger' : item === 'lead' ? 'text-accent' : ''}`}
              >
                {sure === item ? MENU_SURE[item] : MENU_LABEL[item]}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}

/** Wears a Legend piece: only players with a high level and hundreds of matches can. */
function ProChip() {
  return (
    <span className="shrink-0 px-1 font-display text-[9px] font-black uppercase leading-4 tracking-wider text-ink" style={{ background: 'linear-gradient(100deg, #ff5a1f, #ffb400)' }} title="Pro: wears Legend gear">
      🔥 Pro
    </span>
  );
}

/** The emote's name over the character's head while it plays (and the only sign of it with reduced motion). */
function EmoteBubble({ emote }) {
  return (
    <AnimatePresence>
      {emote && (
        <motion.span
          key={emote.key}
          initial={{ opacity: 0, y: 8, scale: 0.8 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6 }}
          className="pointer-events-none absolute -top-2 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap border border-accent/70 bg-ink/85 px-2 py-0.5 font-display text-[11px] font-bold uppercase tracking-wider text-accent backdrop-blur"
        >
          {emote.icon} {emote.name}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

/** A party member's Ready state under their name (none for the leader). */
function ReadyTag({ ready }) {
  if (ready == null) return null;
  return ready ? (
    <span className="bg-success px-1 font-display text-[10px] font-bold uppercase tracking-wider text-ink">✓ Ready</span>
  ) : (
    <span className="border border-line bg-ink/70 px-1 font-display text-[10px] font-bold uppercase tracking-wider text-muted">Not ready</span>
  );
}

/** The party leader's gold flag. */
function LeaderFlag() {
  return (
    <svg viewBox="0 0 14 16" className="h-3.5 w-auto shrink-0" role="img" aria-label="Party leader">
      <title>Party leader</title>
      <path d="M2 1v14" stroke="#ffb400" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M3 2h9l-2.5 3L12 8H3z" fill="#ffb400" />
    </svg>
  );
}

/** A teammate's mic: green while it is on, struck out while it is off, nothing when they aren't in voice. */
function MicBadge({ state }) {
  if (!state) return null;
  return (
    <span
      className={`grid size-4 place-items-center text-[9px] ${state === 'on' ? 'bg-success text-ink' : 'bg-ink/80 text-danger'}`}
      title={state === 'on' ? 'Mic on' : 'Mic off'}
      aria-label={state === 'on' ? 'Mic on' : 'Mic off'}
    >
      <MicIcon off={state !== 'on'} />
    </span>
  );
}

function MicIcon({ off = false }) {
  return (
    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
      <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
      {off && <path d="M3 3l18 18" strokeWidth="2.6" />}
    </svg>
  );
}

function SpeakerIcon({ off = false }) {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" />
      {off ? <path d="m22 9-6 6M16 9l6 6" /> : <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />}
    </svg>
  );
}

/** Whether the voice call to a teammate got through, under their name. */
function LinkNote({ status }) {
  if (!status || status === 'connected') return null;
  return (
    <div className={`text-[9px] font-bold uppercase tracking-wider ${status === 'failed' ? 'text-danger' : 'text-warn'}`}>
      {status === 'failed' ? "🔇 Voice can't connect" : 'Connecting voice…'}
    </div>
  );
}

/**
 * Your mic and speaker for the party's voice: green when on. When voice can't
 * start, a tap says why (phones have no tooltips) instead of doing nothing.
 */
function VoiceButtons({ voice }) {
  const { state: v, blocked, onTap } = voice;
  const [why, setWhy] = useState(null);
  const micOn = v.on && !v.muted;
  const speakerOn = v.on && !v.speakerOff;
  const message = why ?? (v.error && !v.on ? v.error : v.joining ? 'Joining voice… allow the microphone if the browser asks.' : null);

  useEffect(() => {
    if (!why) return undefined;
    const t = setTimeout(() => setWhy(null), 3500);
    return () => clearTimeout(t);
  }, [why]);

  const tap = (button) => (blocked ? setWhy(blocked) : onTap(button));
  const style = (on) =>
    `grid size-7 place-items-center border backdrop-blur disabled:opacity-60 ${on ? 'border-success bg-success/25 text-success' : blocked ? 'border-line bg-ink/80 text-fg/40' : 'border-line bg-ink/80 text-fg/70 hover:text-fg'}`;
  return (
    <span className="relative flex items-center gap-1" role="group" aria-label="Party voice">
      {message && (
        <span role="status" className={`clip-corner-sm absolute bottom-[calc(100%+6px)] right-0 w-max max-w-60 border bg-ink/95 px-2 py-1 text-[10px] leading-tight ${v.error && !why ? 'border-danger/60 text-danger' : 'border-line text-fg/85'}`}>
          {message}
        </span>
      )}
      <button
        type="button"
        disabled={v.joining}
        onClick={() => tap('mic')}
        aria-pressed={micOn}
        aria-label={micOn ? 'Mic on. Turn it off' : 'Mic off. Turn it on to talk to your party'}
        title={blocked ?? (v.joining ? 'Joining voice…' : micOn ? 'Mic on' : 'Mic off: tap to talk')}
        className={style(micOn)}
      >
        <MicIcon off={!micOn} />
      </button>
      <button
        type="button"
        disabled={v.joining}
        onClick={() => tap('speaker')}
        aria-pressed={speakerOn}
        aria-label={speakerOn ? 'Hearing your party. Stop hearing them' : 'Not hearing your party. Tap to hear them'}
        title={blocked ?? (speakerOn ? 'Hearing your party' : 'Tap to hear your party')}
        className={style(speakerOn)}
      >
        <SpeakerIcon off={!speakerOn} />
      </button>
    </span>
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
