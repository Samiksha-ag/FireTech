// Practice: no timer, no XP, no rank. Answer, read why, move on. A question
// you get right here leaves your "Retry my mistakes" list.
import { useEffect, useRef } from 'react';
import { ARENAS, PRACTICE } from '@firetech/shared/constants';
import { motion, useReducedMotion } from 'framer-motion';
import GameScreen from '../../components/GameScreen.jsx';
import QuizQuestion from '../../components/QuizQuestion.jsx';
import { arenaLook } from '../modes/arenaLook.js';
import { topicName } from '../../lib/topicName.js';

const arenaName = (id) => ARENAS.find((a) => a.id === id)?.name.replace(' Arena', '') ?? id;
const DIFF = {
  easy: 'border-success/50 bg-success/15 text-success',
  medium: 'border-warn/50 bg-warn/15 text-warn',
  hard: 'border-danger/50 bg-danger/15 text-danger',
};
const FIRE = 'linear-gradient(100deg, #ff5a1f, #ffb400)';

export default function PracticeScreen({ me = null, profile = null, practice, actions, onClose }) {
  const p = practice;
  const close = () => {
    actions.closePractice();
    onClose();
  };
  const mistakes = p?.request?.kind === 'mistakes' || p?.done?.kind === 'mistakes';
  const icon = mistakes ? '🔁' : '🎯';

  if (!p || p.pending) {
    return (
      <GameScreen title={mistakes ? 'Retry mistakes' : 'Practice'} icon={icon} me={me} profile={profile} onClose={close}>
        <div className="grid h-full place-items-center">
          <p className="animate-pulse font-display text-sm uppercase tracking-widest text-accent">🔥 Picking your questions…</p>
        </div>
      </GameScreen>
    );
  }
  // Stopped early, or the last reveal has been read.
  if (p.done && (!p.reveal?.done || p.showSummary || !p.question)) {
    return (
      <GameScreen title={mistakes ? 'Retry mistakes' : 'Practice'} icon={icon} me={me} profile={profile} onClose={close}>
        <Summary p={p} actions={actions} onClose={close} />
      </GameScreen>
    );
  }

  const { question, reveal } = p;
  const arena = question.arena ?? p.arena;
  const look = arenaLook(arena);
  const right = reveal?.right ?? p.right;
  return (
    <GameScreen title={mistakes ? 'Retry mistakes' : 'Practice'} icon={icon} me={me} profile={profile} onClose={p.done ? close : actions.quitPractice}>
      <div className="mx-auto max-w-3xl pb-4">
        {/* what you are playing, and how far along */}
        <div className="clip-corner-sm flex flex-wrap items-center gap-2 border px-3 py-2" style={{ borderColor: `${look.hue}55`, background: `linear-gradient(100deg, ${look.from}aa, #15151bf0 60%)` }}>
          <span aria-hidden className="grid size-8 shrink-0 place-items-center border-2 bg-ink/60 font-display" style={{ borderColor: look.hue, color: look.hue }}>
            {look.icon}
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <h1 className="truncate font-display text-base font-bold uppercase tracking-wider text-white lg:text-lg">{p.title}</h1>
            <p className="truncate text-[11px] text-fg/70">
              {arenaName(arena)} · <span className="text-accent">no timer · no XP</span>
            </p>
          </div>
          <span className={`clip-corner-sm border px-2 py-0.5 font-display text-[11px] font-bold uppercase tracking-wider ${DIFF[question.difficulty] ?? 'border-line text-fg'}`}>{question.difficulty}</span>
          <span className="font-display text-sm font-bold uppercase tracking-wider text-fg/80 lg:text-base">
            Q <span className="text-white">{p.step + 1}</span>/{p.steps}
          </span>
          <span className="clip-corner-sm bg-success/15 px-2 py-0.5 font-display text-sm font-bold text-success">✓ {right}</span>
        </div>
        <ol className="mt-2 flex gap-1" aria-hidden>
          {Array.from({ length: p.steps }, (_, i) => (
            <li
              key={i}
              className="h-1.5 flex-1"
              style={{ background: i < p.step ? FIRE : i === p.step ? look.hue : '#ffffff14', boxShadow: i === p.step ? `0 0 8px ${look.hue}` : 'none' }}
            />
          ))}
        </ol>

        <QuizQuestion question={question} picked={p.picked} reveal={reveal} onPick={actions.answerPractice} hue={look.hue} />

        <div className="mt-3 min-h-14" aria-live="polite">
          {reveal && <Reveal reveal={reveal} onNext={reveal.done ? actions.showPracticeSummary : actions.nextPractice} />}
        </div>
      </div>
    </GameScreen>
  );
}

/** Right or wrong, big, then why, then on to the next one. */
function Reveal({ reveal, onNext }) {
  const calm = useReducedMotion();
  const ok = reveal.correct;
  const box = useRef(null);
  // On a short screen the verdict lands below the options: bring it into view.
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
      <div className="flex flex-wrap items-center gap-2">
        <span className={`font-display text-2xl font-bold uppercase italic tracking-wider lg:text-3xl ${ok ? 'text-success' : 'text-danger'}`} style={{ textShadow: `0 0 14px ${ok ? '#4ade8088' : '#f8717188'}` }}>
          {ok ? '✓ Right!' : '✗ Not quite'}
        </span>
        {ok && <span className="font-display text-sm font-bold uppercase text-success">· off your list</span>}
        {reveal.topic && <span className="ml-auto border border-line bg-ink/70 px-1.5 py-0.5 text-[11px] capitalize text-fg/75">{topicName(reveal.topic)}</span>}
      </div>
      {reveal.explanation && (
        <div className="clip-corner-sm mt-2 border-l-4 border-accent bg-accent/[0.07] px-3 py-2 text-sm text-fg/90">
          <p className="mb-0.5 font-display text-[10px] font-bold uppercase tracking-widest text-accent">💡 Why</p>
          {reveal.explanation}
        </div>
      )}
      <button
        type="button"
        onClick={onNext}
        className="clip-corner-sm mt-3 w-full py-2.5 font-display text-base font-bold uppercase tracking-wider text-ink hover:brightness-110"
        style={{ background: FIRE }}
      >
        {reveal.done ? 'See summary 🏁' : 'Next question ▸'}
      </button>
    </motion.div>
  );
}

function Summary({ p, actions, onClose }) {
  const calm = useReducedMotion();
  const { done } = p;
  const perfect = done.total > 0 && done.right === done.total;
  const pct = done.total ? Math.round((100 * done.right) / done.total) : 0;
  const r = 44;
  const c = 2 * Math.PI * r;
  const message =
    done.total === 0
      ? 'Nothing answered this time.'
      : perfect
        ? 'Every one right. Those questions are off your mistakes list.'
        : done.kind === 'mistakes'
          ? 'The ones you got right are off your list. The rest will be waiting next time.'
          : 'Right answers here also clear them from your mistakes list.';

  return (
    <motion.div
      initial={calm ? false : { opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      className="clip-corner relative mx-auto mt-2 max-w-xl overflow-hidden border-2 border-accent/50 p-4 text-center lg:mt-6 lg:p-6"
      style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 120%, #ff5a1f55, transparent 70%), linear-gradient(160deg, #ffb40022, #121216 60%)', boxShadow: '0 0 40px -16px #ffb400' }}
    >
      <p className="font-display text-xs font-bold uppercase tracking-[0.3em] text-accent">{perfect ? '🏆 Perfect run' : 'Practice done'}</p>
      <h2 className="mt-0.5 font-display text-xl font-bold uppercase tracking-wider text-white lg:text-2xl">
        {done.title}
        {done.arena && done.kind === 'chapter' ? <span className="text-fg/60"> · {arenaName(done.arena)}</span> : null}
      </h2>

      <div className="relative mx-auto mt-3 size-28 lg:size-36" role="img" aria-label={`${done.right} of ${done.total} right`}>
        <svg viewBox="0 0 100 100" className="size-full -rotate-90">
          <defs>
            <linearGradient id="practice-ring" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ff5a1f" />
              <stop offset="100%" stopColor="#ffb400" />
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r={r} fill="none" stroke="#ffffff1a" strokeWidth="8" />
          <circle cx="50" cy="50" r={r} fill="none" stroke={perfect ? '#4ade80' : 'url(#practice-ring)'} strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
        </svg>
        <span className="absolute inset-0 grid place-items-center leading-none">
          <span>
            <span className="block font-display text-4xl font-bold text-white lg:text-5xl">{done.right}</span>
            <span className="font-display text-sm text-fg/60">/ {done.total}</span>
          </span>
        </span>
      </div>

      <p className="mt-3 text-sm text-fg/85">{message}</p>
      {done.kind === 'chapter' && done.total > 0 && (
        <p className={`clip-corner-sm mx-auto mt-2 inline-block border px-3 py-1 text-sm font-bold ${done.passed ? 'border-success/60 bg-success/15 text-success' : 'border-line bg-ink/60 text-fg/75'}`} role="status">
          {done.passed ? '✓ Chapter passed: it counts on your learning track.' : `Get ${Math.round(PRACTICE.PASS_RATIO * 100)}% of a whole session right to pass this chapter.`}
        </p>
      )}
      {done.missed.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
          <span className="font-display text-[11px] font-bold uppercase tracking-widest text-danger">🔥 Revise</span>
          {done.missed.map((t) => (
            <span key={t} className="clip-corner-sm border border-danger/50 bg-danger/15 px-2 py-0.5 text-[11px] capitalize text-fg">
              {topicName(t)}
            </span>
          ))}
        </div>
      )}
      <div className="mt-5 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => (p.request ? actions.startPractice(p.request) : onClose())}
          className="clip-corner-sm border-2 border-accent/70 bg-ink/60 py-3 font-display font-bold uppercase tracking-wider text-accent hover:bg-accent/10"
        >
          🔁 Again
        </button>
        <button type="button" onClick={onClose} className="clip-corner-sm py-3 font-display font-bold uppercase tracking-wider text-ink hover:brightness-110" style={{ background: FIRE }}>
          Done ✓
        </button>
      </div>
    </motion.div>
  );
}
