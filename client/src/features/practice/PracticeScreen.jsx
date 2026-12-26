// Practice: no timer, no XP, no rank. Answer, read why, move on. A question
// you get right here leaves your "Retry my mistakes" list.
import { ARENAS, PRACTICE } from '@firetech/shared/constants';
import QuizQuestion from '../../components/QuizQuestion.jsx';

const arenaName = (id) => ARENAS.find((a) => a.id === id)?.name.replace(' Arena', '') ?? id;
const pretty = (topic) => topic.replace(/-/g, ' ');
const DIFF_STYLE = { easy: 'text-success', medium: 'text-warn', hard: 'text-danger' };

function Summary({ p, actions, onClose }) {
  const { done } = p;
  const perfect = done.total > 0 && done.right === done.total;
  return (
    <main className="mx-auto max-w-xl px-4 lg:max-w-3xl pb-24 pt-5">
      <h1 className="font-display text-2xl font-bold uppercase tracking-wider">
        Practice <span className="text-accent">done</span>
      </h1>
      <div className="clip-corner mt-5 border border-line bg-panel p-5 text-center">
        <div className="text-xs font-bold uppercase tracking-widest text-muted">
          {done.title}
          {done.arena && done.kind === 'chapter' ? ` · ${arenaName(done.arena)}` : ''}
        </div>
        <div className="mt-2 font-display text-5xl font-bold tabular-nums text-accent">
          {done.right}
          <span className="text-2xl text-muted"> / {done.total}</span>
        </div>
        <p className="mt-2 text-sm">
          {done.total === 0
            ? 'Nothing answered this time.'
            : perfect
              ? 'Every one right. Those questions are off your mistakes list.'
              : done.kind === 'mistakes'
                ? 'The ones you got right are off your list. The rest will be waiting next time.'
                : 'Right answers here also clear them from your mistakes list.'}
        </p>
        {done.kind === 'chapter' && done.total > 0 && (
          <p className={`mt-2 text-sm font-bold ${done.passed ? 'text-success' : 'text-muted'}`} role="status">
            {done.passed ? '✓ Chapter passed: it counts on your learning track.' : `Get ${Math.round(PRACTICE.PASS_RATIO * 100)}% of a whole session right to pass this chapter.`}
          </p>
        )}
        {done.missed.length > 0 && (
          <p className="mt-2 text-xs text-muted">
            Revise: {done.missed.map((t) => <span key={t} className="mr-1 font-mono text-danger">#{pretty(t)}</span>)}
          </p>
        )}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => (p.request ? actions.startPractice(p.request) : onClose())}
            className="clip-corner-sm border border-accent/60 py-3 font-display font-bold uppercase tracking-wider text-accent"
          >
            Again
          </button>
          <button type="button" onClick={onClose} className="clip-corner-sm bg-accent py-3 font-display font-bold uppercase tracking-wider text-ink">
            Done
          </button>
        </div>
      </div>
    </main>
  );
}

export default function PracticeScreen({ practice, actions, onClose }) {
  const p = practice;
  const close = () => {
    actions.closePractice();
    onClose();
  };

  if (!p || p.pending) {
    return (
      <main className="mx-auto max-w-xl px-4 lg:max-w-3xl pt-5">
        <p className="text-sm text-muted">Picking your questions…</p>
      </main>
    );
  }
  // Stopped early, or the last reveal has been read.
  if (p.done && (!p.reveal?.done || p.showSummary || !p.question)) return <Summary p={p} actions={actions} onClose={close} />;

  const { question, reveal } = p;
  return (
    <main className="mx-auto max-w-xl px-4 lg:max-w-3xl pb-24 pt-5 xl:pb-10">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-bold uppercase tracking-widest text-muted">
            Practice · {arenaName(question.arena ?? p.arena)} · no timer, no XP
          </div>
          <h1 className="truncate font-display text-xl font-bold uppercase tracking-wider">{p.title}</h1>
        </div>
        {!p.done && (
          <button type="button" onClick={actions.quitPractice} className="shrink-0 text-xs text-muted underline hover:text-fg">
            Stop
          </button>
        )}
      </header>
      <div className="mt-2 flex items-center justify-between text-sm">
        <span>
          Question {p.step + 1} of {p.steps} · <span className={`capitalize ${DIFF_STYLE[question.difficulty] ?? ''}`}>{question.difficulty}</span>
        </span>
        <span className="font-mono tabular-nums text-muted">
          <span className="text-success">{reveal?.right ?? p.right}</span> right
        </span>
      </div>
      <ol className="mt-2 flex gap-1" aria-hidden>
        {Array.from({ length: p.steps }, (_, i) => (
          <li key={i} className={`h-1.5 flex-1 ${i < p.step ? 'bg-accent/70' : i === p.step ? 'bg-accent' : 'bg-ink'}`} />
        ))}
      </ol>

      <QuizQuestion question={question} picked={p.picked} reveal={reveal} onPick={actions.answerPractice} />

      <div className="mt-3 min-h-14" aria-live="polite">
        {reveal && (
          <div className={`clip-corner-sm border p-3 text-sm ${reveal.correct ? 'border-success/50 bg-success/10' : 'border-danger/50 bg-danger/10'}`}>
            <div className={`font-display font-bold uppercase tracking-wider ${reveal.correct ? 'text-success' : 'text-danger'}`}>
              {reveal.correct ? '✓ Right' : '✗ Not quite'}
              {reveal.topic && <span className="ml-2 font-mono text-[11px] normal-case tracking-normal text-muted">#{reveal.topic}</span>}
            </div>
            {reveal.explanation && <p className="mt-1 text-fg/85">{reveal.explanation}</p>}
            <button
              type="button"
              onClick={reveal.done ? actions.showPracticeSummary : actions.nextPractice}
              className="clip-corner-sm mt-3 w-full bg-accent py-2.5 font-display font-bold uppercase tracking-wider text-ink"
            >
              {reveal.done ? 'See summary' : 'Next question →'}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
