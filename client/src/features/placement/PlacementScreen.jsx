// Placement test: one question per chapter, climbing. A right answer passes the
// chapter; two misses end the test. The server keeps the key and the clock, so
// this screen only shows what it is told.
import { useState } from 'react';
import { ARENAS, PLACEMENT } from '@firetech/shared/constants';
import CodeBlock from '../../components/CodeBlock.jsx';
import CountdownRing from '../../components/CountdownRing.jsx';
import OptionCard from '../../components/OptionCard.jsx';

const arenaName = (id) => ARENAS.find((a) => a.id === id)?.name ?? id;
const DIFF_STYLE = { easy: 'text-success', medium: 'text-warn', hard: 'text-danger' };

function Lives({ strikes }) {
  const left = PLACEMENT.STRIKES - strikes;
  return (
    <span className="font-mono text-sm" aria-label={`${left} of ${PLACEMENT.STRIKES} lives left`}>
      {Array.from({ length: PLACEMENT.STRIKES }, (_, i) => (
        <span key={i} aria-hidden className={i < left ? 'text-danger' : 'text-muted/40'}>
          ♥
        </span>
      ))}
    </span>
  );
}

function Result({ done, onClose }) {
  const raised = done.level > done.previous;
  const days = Math.round(done.retakeInMs / (24 * 3600_000));
  return (
    <div className="clip-corner mt-5 border border-line bg-panel p-5 text-center">
      <div className="text-xs font-bold uppercase tracking-widest text-muted">{arenaName(done.arena)}</div>
      {raised ? (
        <>
          <div className="mt-2 font-display text-4xl font-bold uppercase tracking-wider text-accent">LV {done.level}</div>
          <p className="mt-2 text-sm">
            You passed up to <b>{done.chapter}</b>. Every chapter up to level {done.level} is now open in this arena, and your matches here start at that level.
          </p>
        </>
      ) : (
        <>
          <div className="mt-2 font-display text-3xl font-bold uppercase tracking-wider">Learning path unchanged</div>
          <p className="mt-2 text-sm text-muted">
            No new chapter this time, and that's fine: play matches here and the Battle Notes after each one explain every question. Levelling up opens chapters too.
          </p>
        </>
      )}
      <p className="mt-3 text-xs text-muted">
        No XP, coins or rank change from a placement test. You can retake it in {days} days.
      </p>
      <button type="button" onClick={onClose} className="clip-corner-sm mt-5 w-full bg-accent py-3 font-display font-bold uppercase tracking-wider text-ink">
        Back to home
      </button>
    </div>
  );
}

export default function PlacementScreen({ placement, actions, onClose }) {
  const [showResult, setShowResult] = useState(false);
  const p = placement;

  const close = () => {
    actions.closePlacement();
    onClose();
  };

  if (!p || p.pending) {
    return (
      <main className="mx-auto max-w-xl px-4 pt-5">
        <p className="text-sm text-muted">Preparing your placement test…</p>
      </main>
    );
  }
  // A finished test shows its result once the last reveal is read; one stopped early shows it at once.
  if (p.done && (showResult || !p.question || !p.reveal?.done)) {
    return (
      <main className="mx-auto max-w-xl px-4 pb-24 pt-5">
        <h1 className="font-display text-2xl font-bold uppercase tracking-wider">
          Placement <span className="text-accent">result</span>
        </h1>
        <Result done={p.done} onClose={close} />
      </main>
    );
  }

  const { question, reveal } = p;
  const locked = Boolean(p.picked) || Boolean(reveal);
  const isCode = question.format === 'output-prediction' || question.format === 'debugging';
  const optionState = (id) => {
    if (reveal) {
      if (id === reveal.correctOptionId) return 'correct';
      if (id === reveal.picked) return 'wrong';
      return 'dim';
    }
    return id === p.picked ? 'locked' : 'idle';
  };

  return (
    <main className="mx-auto max-w-xl px-4 pb-24 pt-5 xl:pb-10">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-bold uppercase tracking-widest text-muted">Placement test · {arenaName(p.arena)}</div>
          <h1 className="truncate font-display text-xl font-bold uppercase tracking-wider">
            {p.chapter.title} <span className="text-sm text-muted">LV {p.chapter.level}</span>
          </h1>
        </div>
        {!p.done && (
          <button type="button" onClick={actions.quitPlacement} className="shrink-0 text-xs text-muted underline hover:text-fg">
            Stop here
          </button>
        )}
      </header>

      <div className="mt-3 flex items-center gap-3">
        <CountdownRing deadlineAt={p.deadlineAt} windowMs={PLACEMENT.ANSWER_MS} frozen={locked} tick={!locked} />
        <div className="flex-1 text-sm">
          <div>
            Chapter {p.step + 1} of {p.steps} · <span className={`capitalize ${DIFF_STYLE[question.difficulty] ?? ''}`}>{question.difficulty}</span>
          </div>
          <div className="text-xs text-muted">
            {p.passedLevel ? `Passed up to LV ${p.passedLevel}` : 'Answer right to climb'} · <Lives strikes={reveal?.strikes ?? p.strikes} />
          </div>
        </div>
      </div>
      <ol className="mt-2 flex gap-1" aria-hidden>
        {Array.from({ length: p.steps }, (_, i) => (
          <li key={i} className={`h-1.5 flex-1 ${i < p.step || (i === p.step && reveal?.correct) ? 'bg-accent' : i === p.step ? 'bg-accent/40' : 'bg-ink'}`} />
        ))}
      </ol>

      <div className="clip-corner mt-3 border border-line bg-panel p-4">
        <p className="text-[15px] font-semibold leading-snug">{question.prompt}</p>
        {question.codeBlock && (
          <CodeBlock code={question.codeBlock} language={question.language} label={question.codeLabel} numbered={question.format === 'debugging'} className="mt-3" />
        )}
      </div>

      <div className="mt-3 space-y-2">
        {question.options.map((o, i) => (
          <OptionCard key={o.id} index={i} option={o} code={isCode} state={optionState(o.id)} disabled={locked} onPick={actions.answerPlacement} />
        ))}
      </div>

      <div className="mt-3 min-h-14" aria-live="polite">
        {!reveal && p.picked && <p className="text-center text-sm text-muted">Checking…</p>}
        {reveal && (
          <div className={`clip-corner-sm border p-3 text-sm ${reveal.correct ? 'border-success/50 bg-success/10' : 'border-danger/50 bg-danger/10'}`}>
            <div className={`font-display font-bold uppercase tracking-wider ${reveal.correct ? 'text-success' : 'text-danger'}`}>
              {reveal.correct ? `✓ Chapter passed` : reveal.picked ? '✗ Not this time' : '✗ Out of time'}
            </div>
            {reveal.explanation && <p className="mt-1 text-fg/85">{reveal.explanation}</p>}
            <button
              type="button"
              onClick={reveal.done ? () => setShowResult(true) : actions.nextPlacement}
              className="clip-corner-sm mt-3 w-full bg-accent py-2.5 font-display font-bold uppercase tracking-wider text-ink"
            >
              {reveal.done ? 'See result' : 'Next chapter →'}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
