// Placement test: one question per chapter, climbing. A right answer passes the
// chapter; two misses end the test. The server keeps the key and the clock, so
// this screen only shows what it is told.
import { useEffect, useRef, useState } from 'react';
import { ARENAS, PLACEMENT } from '@firetech/shared/constants';
import { motion, useReducedMotion } from 'framer-motion';
import GameScreen from '../../components/GameScreen.jsx';
import CountdownRing from '../../components/CountdownRing.jsx';
import QuizQuestion from '../../components/QuizQuestion.jsx';
import { arenaLook } from '../modes/arenaLook.js';

const arenaName = (id) => ARENAS.find((a) => a.id === id)?.name.replace(' Arena', '') ?? id;
const DIFF = {
  easy: 'border-success/50 bg-success/15 text-success',
  medium: 'border-warn/50 bg-warn/15 text-warn',
  hard: 'border-danger/50 bg-danger/15 text-danger',
};
const FIRE = 'linear-gradient(100deg, #ff5a1f, #ffb400)';

function Lives({ strikes }) {
  const left = PLACEMENT.STRIKES - strikes;
  return (
    <span className="text-base leading-none lg:text-lg" aria-label={`${left} of ${PLACEMENT.STRIKES} lives left`}>
      {Array.from({ length: PLACEMENT.STRIKES }, (_, i) => (
        <span key={i} aria-hidden className={i < left ? 'text-danger drop-shadow-[0_0_6px_#f87171]' : 'text-white/15'}>
          ♥
        </span>
      ))}
    </span>
  );
}

function Result({ done, onClose }) {
  const calm = useReducedMotion();
  const raised = done.level > done.previous;
  const days = Math.round(done.retakeInMs / (24 * 3600_000));
  const look = arenaLook(done.arena);
  return (
    <motion.div
      initial={calm ? false : { opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      className="clip-corner relative mx-auto mt-2 max-w-xl overflow-hidden border-2 border-accent/50 p-5 text-center lg:mt-6 lg:p-7"
      style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 120%, #ff5a1f55, transparent 70%), linear-gradient(160deg, #ffb40022, #121216 60%)', boxShadow: '0 0 40px -16px #ffb400' }}
    >
      <p className="font-display text-xs font-bold uppercase tracking-[0.3em]" style={{ color: look.hue }}>
        {look.icon} {arenaName(done.arena)} · placement
      </p>
      {raised ? (
        <>
          <p className="mt-3 font-display text-sm font-bold uppercase tracking-widest text-fg/70">You start at</p>
          <div className="font-display text-6xl font-bold uppercase italic tracking-wider text-accent lg:text-7xl" style={{ textShadow: '0 0 24px #ffb40088' }}>
            LV {done.level}
          </div>
          <p className="mt-3 text-sm text-fg/85">
            You passed up to <b className="text-white">{done.chapter}</b>. Every chapter up to level {done.level} is now open in this arena, and your matches here start at that level.
          </p>
        </>
      ) : (
        <>
          <div aria-hidden className="mt-3 text-5xl">
            🧗
          </div>
          <div className="mt-2 font-display text-2xl font-bold uppercase tracking-wider text-white lg:text-3xl">Path unchanged</div>
          <p className="mt-2 text-sm text-fg/80">No new chapter this time, and that&apos;s fine: play matches here and Review after each one explains every question. Levelling up opens chapters too.</p>
        </>
      )}
      <p className="mt-3 text-xs text-muted">No XP, coins or rank change from a placement test. You can retake it in {days} days.</p>
      <button type="button" onClick={onClose} className="clip-corner-sm mt-5 w-full py-3 font-display font-bold uppercase tracking-wider text-ink hover:brightness-110" style={{ background: FIRE }}>
        Done ✓
      </button>
    </motion.div>
  );
}

/** Passed or not, big, then why, then on to the next chapter. */
function Reveal({ reveal, onNext }) {
  const calm = useReducedMotion();
  const ok = reveal.correct;
  const box = useRef(null);
  useEffect(() => {
    box.current?.scrollIntoView?.({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  }, [calm]);
  return (
    <motion.div
      ref={box}
      initial={calm ? false : { opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.2 }}
      className={`clip-corner relative overflow-hidden border-2 p-3 lg:p-4 ${ok ? 'border-success/60' : 'border-danger/60'}`}
      style={{ background: ok ? 'linear-gradient(120deg, #4ade8022, #121216 60%)' : 'linear-gradient(120deg, #f8717122, #121216 60%)', boxShadow: `0 0 24px -10px ${ok ? '#4ade80' : '#f87171'}` }}
    >
      <span className={`font-display text-2xl font-bold uppercase italic tracking-wider lg:text-3xl ${ok ? 'text-success' : 'text-danger'}`} style={{ textShadow: `0 0 14px ${ok ? '#4ade8088' : '#f8717188'}` }}>
        {ok ? '✓ Chapter passed' : reveal.picked ? '✗ Not this time' : '⏱ Out of time'}
      </span>
      {reveal.explanation && (
        <div className="clip-corner-sm mt-2 border-l-4 border-accent bg-accent/[0.07] px-3 py-2 text-sm text-fg/90">
          <p className="mb-0.5 font-display text-[10px] font-bold uppercase tracking-widest text-accent">💡 Why</p>
          {reveal.explanation}
        </div>
      )}
      <button type="button" onClick={onNext} className="clip-corner-sm mt-3 w-full py-2.5 font-display text-base font-bold uppercase tracking-wider text-ink hover:brightness-110" style={{ background: FIRE }}>
        {reveal.done ? 'See result 🏁' : 'Next chapter ▸'}
      </button>
    </motion.div>
  );
}

export default function PlacementScreen({ me = null, profile = null, placement, actions, onClose }) {
  const [showResult, setShowResult] = useState(false);
  const p = placement;

  const close = () => {
    actions.closePlacement();
    onClose();
  };

  if (!p || p.pending) {
    return (
      <GameScreen title="Placement" icon="🎯" me={me} profile={profile} onClose={close}>
        <div className="grid h-full place-items-center">
          <p className="animate-pulse font-display text-sm uppercase tracking-widest text-accent">🔥 Preparing your placement test…</p>
        </div>
      </GameScreen>
    );
  }
  // A finished test shows its result once the last reveal is read; one stopped early shows it at once.
  if (p.done && (showResult || !p.question || !p.reveal?.done)) {
    return (
      <GameScreen title="Placement" icon="🎯" me={me} profile={profile} onClose={close}>
        <Result done={p.done} onClose={close} />
      </GameScreen>
    );
  }

  const { question, reveal } = p;
  const locked = Boolean(p.picked) || Boolean(reveal);
  const look = arenaLook(p.arena);

  return (
    <GameScreen title="Placement" icon="🎯" me={me} profile={profile} onClose={p.done ? close : actions.quitPlacement}>
      <div className="mx-auto max-w-3xl pb-4">
        <div className="clip-corner-sm flex flex-wrap items-center gap-2 border px-3 py-2" style={{ borderColor: `${look.hue}55`, background: `linear-gradient(100deg, ${look.from}aa, #15151bf0 60%)` }}>
          <CountdownRing deadlineAt={p.deadlineAt} windowMs={PLACEMENT.ANSWER_MS} frozen={locked} tick={!locked} />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-[11px] font-bold uppercase tracking-widest" style={{ color: look.hue }}>
              {look.icon} {arenaName(p.arena)} · placement test
            </p>
            <h1 className="truncate font-display text-base font-bold uppercase tracking-wider text-white lg:text-lg">
              {p.chapter.title} <span className="text-sm text-accent">LV {p.chapter.level}</span>
            </h1>
            <p className="truncate text-[11px] text-fg/70">{p.passedLevel ? `Passed up to LV ${p.passedLevel}` : 'Answer right to climb'}</p>
          </div>
          <span className={`clip-corner-sm border px-2 py-0.5 font-display text-[11px] font-bold uppercase tracking-wider ${DIFF[question.difficulty] ?? 'border-line text-fg'}`}>{question.difficulty}</span>
          <span className="font-display text-sm font-bold uppercase tracking-wider text-fg/80 lg:text-base">
            Ch <span className="text-white">{p.step + 1}</span>/{p.steps}
          </span>
          <Lives strikes={reveal?.strikes ?? p.strikes} />
          {!p.done && (
            <button type="button" onClick={actions.quitPlacement} className="clip-corner-sm border border-line bg-ink/60 px-2 py-1 font-display text-[11px] font-bold uppercase tracking-wider text-fg/75 hover:border-accent/60 hover:text-fg">
              Stop here
            </button>
          )}
        </div>
        <ol className="mt-2 flex gap-1" aria-hidden>
          {Array.from({ length: p.steps }, (_, i) => {
            const passed = i < p.step || (i === p.step && reveal?.correct);
            return (
              <li
                key={i}
                className="h-1.5 flex-1"
                style={{ background: passed ? FIRE : i === p.step ? look.hue : '#ffffff14', boxShadow: i === p.step && !passed ? `0 0 8px ${look.hue}` : 'none' }}
              />
            );
          })}
        </ol>

        <QuizQuestion question={question} picked={p.picked} reveal={reveal} onPick={actions.answerPlacement} hue={look.hue} />

        <div className="mt-3 min-h-14" aria-live="polite">
          {!reveal && p.picked && <p className="animate-pulse text-center font-display text-sm uppercase tracking-widest text-accent">Checking…</p>}
          {reveal && <Reveal reveal={reveal} onNext={reveal.done ? () => setShowResult(true) : actions.nextPlacement} />}
        </div>
      </div>
    </GameScreen>
  );
}
