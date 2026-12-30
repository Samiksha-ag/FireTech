import { motion, useReducedMotion } from 'framer-motion';
import CodeBlock from '../../components/CodeBlock.jsx';
import { topicName } from '../../lib/topicName.js';

/**
 * The learning half of the game: every question you faced, what you picked,
 * the right answer and why. Misses open by default; hits stay folded.
 * `title` null leaves out the heading (the Notes page has its own per match).
 */
export default function BattleNotes({ notes, title = '📘 Battle Notes', summary = true }) {
  const reduce = useReducedMotion();
  if (!notes.length) return null;

  const right = notes.filter((n) => n.correct).length;
  const revise = [...new Set(notes.filter((n) => !n.correct && n.topic).map((n) => n.topic))];
  const strong = [...new Set(notes.filter((n) => n.correct && n.topic).map((n) => n.topic))].filter((t) => !revise.includes(t));

  return (
    <section className={title ? 'mt-6' : ''} aria-label={title ?? 'Questions'}>
      {title && (
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-display font-bold uppercase tracking-widest">{title}</h2>
          <span className="font-mono text-sm tabular-nums text-muted">
            <span className="text-success">{right}</span> / {notes.length} right
          </span>
        </div>
      )}

      {summary && (revise.length > 0 || strong.length > 0) && (
        <div className="clip-corner-sm mt-2 space-y-1.5 border border-line bg-panel p-3 text-xs">
          {revise.length > 0 && (
            <TopicRow label="Revise" tone="text-danger border-danger/50 bg-danger/10" topics={revise} />
          )}
          {strong.length > 0 && <TopicRow label="Strong" tone="text-success border-success/50 bg-success/10" topics={strong} />}
        </div>
      )}

      <ol className={`${title ? 'mt-2' : ''} space-y-1.5 lg:space-y-2`}>
        {notes.map((n, i) => (
          <motion.li
            key={n.roundIndex}
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 + i * 0.04 }}
          >
            <details
              open={!n.correct}
              className={`clip-corner-sm group relative border ${n.correct ? 'border-success/25 bg-success/[0.04]' : 'border-danger/45 bg-danger/[0.06]'}`}
            >
              <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${n.correct ? 'bg-success/70' : 'bg-danger'}`} />
              <summary className="flex cursor-pointer list-none items-center gap-2 py-2 pl-3.5 pr-3 text-sm hover:bg-fg/[0.03]">
                <span aria-hidden className={`grid size-6 shrink-0 place-items-center text-xs font-black ${n.correct ? 'bg-success/20 text-success' : 'bg-danger/20 text-danger'}`}>
                  {n.correct ? '✓' : '✗'}
                </span>
                <span className="sr-only">{n.correct ? 'Correct' : 'Missed'}</span>
                <span className="shrink-0 bg-ink/80 px-1.5 py-0.5 font-display text-[10px] font-bold uppercase tracking-wider text-fg/70">Q{n.roundIndex + 1}</span>
                <span className="min-w-0 flex-1 truncate">{n.question.prompt}</span>
                {n.topic && <span className="hidden shrink-0 border border-line bg-ink/70 px-1.5 py-0.5 text-[10px] capitalize text-fg/70 sm:inline">{topicName(n.topic)}</span>}
                <span aria-hidden className="text-muted transition-transform group-open:rotate-90">›</span>
              </summary>
              <div className="border-t border-line/70 pb-3 pl-3.5 pr-3 pt-2 text-sm">
                <p className="font-semibold leading-snug">{n.question.prompt}</p>
                {n.question.codeBlock && (
                  <CodeBlock
                    code={n.question.codeBlock}
                    language={n.question.language}
                    label={n.question.codeLabel}
                    numbered={n.question.format === 'debugging'}
                    compact
                    className="mt-2"
                  />
                )}
                <ul className="mt-2 space-y-1">
                  {[...n.question.options].sort((x, y) => (y.id === n.correctOptionId) - (x.id === n.correctOptionId)).map((o) => {
                    const isAnswer = o.id === n.correctOptionId;
                    const isPick = o.id === n.picked;
                    if (!isAnswer && !isPick) return null;
                    return (
                      <li
                        key={o.id}
                        className={`flex items-start gap-2 border px-2 py-1 ${isAnswer ? 'border-success/50 bg-success/10' : 'border-danger/50 bg-danger/10'}`}
                      >
                        <span className={`shrink-0 text-[10px] font-display font-bold uppercase tracking-wider ${isAnswer ? 'text-success' : 'text-danger'}`}>
                          {isAnswer ? (isPick ? '✓ You + answer' : '✓ Answer') : '✗ You'}
                        </span>
                        <span className="font-mono text-[13px]">{o.text}</span>
                      </li>
                    );
                  })}
                  {!n.picked && <li className="text-xs text-danger">✗ No answer in time</li>}
                </ul>
                {n.explanation && (
                  <div className="clip-corner-sm mt-2 border-l-4 border-accent bg-accent/[0.07] px-3 py-2 text-fg/90">
                    <p className="mb-0.5 font-display text-[10px] font-bold uppercase tracking-widest text-accent">💡 Why</p>
                    {n.explanation}
                  </div>
                )}
                {n.author && <p className="mt-1.5 text-[11px] text-muted">✍ Question by @{n.author} · from the community</p>}
              </div>
            </details>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}

function TopicRow({ label, tone, topics }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-14 text-[10px] font-bold uppercase tracking-widest text-muted">{label}</span>
      {topics.map((t) => (
        <span key={t} className={`border px-1.5 py-0.5 font-mono ${tone}`}>
          #{t}
        </span>
      ))}
    </div>
  );
}
