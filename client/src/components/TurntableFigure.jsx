import { useEffect, useRef, useState } from 'react';
import CharacterFigure from './CharacterFigure.jsx';
import { settleAngle, spinStep } from './turntable.js';

/**
 * Your character on a turntable: drag (or swipe) sideways to spin it all the
 * way round, and it keeps turning a little after you let go. Two faces, front
 * and back, flip in 3D, so the back view shows the moment it turns away.
 * Double-tap or the ⟲ button faces it forward again. Arrow keys turn it too.
 */
export default function TurntableFigure({ characterId, level = 0, outfit = null, emote = null, emoteKey = 0, emoteLoop = false, className = '' }) {
  const acting = { emote, emoteKey, emoteLoop };
  const [angle, setAngle] = useState(0);
  const drag = useRef(null); // { x, angle, t, v }
  const spin = useRef(null);
  const live = useRef(0);
  live.current = angle;

  const stopSpin = () => {
    if (spin.current) cancelAnimationFrame(spin.current);
    spin.current = null;
  };
  useEffect(() => stopSpin, []);

  function coast(velocity) {
    stopSpin();
    let v = velocity;
    let last = performance.now();
    const step = (now) => {
      const next = spinStep(live.current, v, now - last);
      last = now;
      v = next.velocity;
      setAngle(next.angle);
      spin.current = next.done ? null : requestAnimationFrame(step);
    };
    spin.current = requestAnimationFrame(step);
  }

  function face() {
    stopSpin();
    const from = live.current;
    const to = settleAngle(from);
    const start = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - start) / 450);
      const ease = 1 - (1 - k) ** 3;
      setAngle(from + (to - from) * ease);
      spin.current = k < 1 ? requestAnimationFrame(step) : null;
    };
    spin.current = requestAnimationFrame(step);
  }

  return (
    <div
      className={`relative cursor-grab touch-none select-none outline-none active:cursor-grabbing ${className}`}
      style={{ perspective: '900px' }}
      role="slider"
      tabIndex={0}
      aria-label="Turn your character. Drag sideways or use the arrow keys."
      aria-valuemin={0}
      aria-valuemax={359}
      aria-valuenow={Math.round(((angle % 360) + 360) % 360)}
      onPointerDown={(e) => {
        stopSpin();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, angle: live.current, t: performance.now(), v: 0, lastX: e.clientX };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const now = performance.now();
        const dt = Math.max(1, now - d.t);
        d.v = ((e.clientX - d.lastX) * 0.7) / dt; // degrees per ms
        d.lastX = e.clientX;
        d.t = now;
        setAngle(d.angle + (e.clientX - d.x) * 0.7);
      }}
      onPointerUp={() => {
        const d = drag.current;
        drag.current = null;
        if (d && Math.abs(d.v) > 0.05) coast(d.v);
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
      onDoubleClick={face}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          stopSpin();
          setAngle((a) => a + (e.key === 'ArrowLeft' ? -30 : 30));
        }
      }}
    >
      <div className="relative h-full" style={{ transformStyle: 'preserve-3d', transform: `rotateY(${angle}deg)` }}>
        <div className="flex h-full justify-center" style={{ backfaceVisibility: 'hidden' }}>
          <CharacterFigure characterId={characterId} level={level} outfit={outfit} {...acting} className="h-full w-auto drop-shadow-[0_8px_18px_rgba(0,0,0,0.6)]" />
        </div>
        <div className="absolute inset-0 flex justify-center" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
          <CharacterFigure characterId={characterId} level={level} outfit={outfit} {...acting} facing="back" className="h-full w-auto drop-shadow-[0_8px_18px_rgba(0,0,0,0.6)]" />
        </div>
      </div>
      {Math.abs(settleAngle(angle) - angle) > 1 && (
        <button
          type="button"
          onClick={face}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute right-0 top-1/3 grid size-8 place-items-center border border-line bg-ink/70 text-sm text-muted hover:text-fg"
          aria-label="Face forward"
          title="Face forward"
        >
          ⟲
        </button>
      )}
    </div>
  );
}
