import { motion, useReducedMotion } from 'framer-motion';
import CodeBlock from '../../components/CodeBlock.jsx';

/**
 * The learning half of the game: every question you faced, what you picked,
 * the right answer and why. Misses open by default; hits stay folded.
 */
export default function BattleNotes({ notes, title = '📘 Battle Notes', summary = true }) {
  const reduce = useReducedMotion();
  if (!notes.length) return null;

  const right = notes.filter((n) => n.correct).length;
  const revise = [...new Set(notes.filter((n) => !n.correct && n.topic).map((n) => n.topic))];
  const strong = [...new Set(notes.filter((n) => n.correct && n.topic).map((n) => n.topic))].filter((t) => !revise.includes(t));

  return (
    <section className="mt-6" aria-labelledby="notes-title">
      <div className="flex items-baseline justify-between">
        <h2 id="notes-title" className="text-sm font-display font-bold uppercase tracking-widest">
          {title}
        </h2>
        <span className="font-mono text-sm tabular-nums text-muted">
          <span className="text-success">{right}</span> / {notes.length} right
        </span>
      </div>

      {summary && (revise.length > 0 || strong.length > 0) && (
        <div className="clip-corner-sm mt-2 space-y-1.5 border border-line bg-panel p-3 text-xs">
          {revise.length > 0 && (
            <TopicRow label="Revise" tone="text-danger border-danger/50 bg-danger/10" topics={revise} />
          )}
          {strong.length > 0 && <TopicRow label="Strong" tone="text-success border-success/50 bg-success/10" topics={strong} />}
        </div>
      )}

      <ol className="mt-2 space-y-2">
        {notes.map((n, i) => (
          <motion.li
            key={n.roundIndex}
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 + i * 0.04 }}
          >
            <details open={!n.correct} className={`clip-corner-sm group border bg-panel ${n.correct ? 'border-line' : 'border-danger/50'}`}>
              <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm">
                <span aria-hidden className={`font-black ${n.correct ? 'text-success' : 'text-danger'}`}>
                  {n.correct ? '✓' : '✗'}
                </span>
                <span className="sr-only">{n.correct ? 'Correct' : 'Missed'}</span>
                <span className="font-mono text-[11px] text-muted">R{n.roundIndex + 1}</span>
                <span className="min-w-0 flex-1 truncate">{n.question.prompt}</span>
                {n.topic && <span className="shrink-0 font-mono text-[10px] text-muted">#{n.topic}</span>}
                <span aria-hidden className="text-muted transition-transform group-open:rotate-90">›</span>
              </summary>
              <div className="border-t border-line px-3 pb-3 pt-2 text-sm">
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
                  <p className="mt-2 border-l-2 border-accent pl-2.5 text-fg/85">
                    <span className="mr-1 text-[10px] font-display font-bold uppercase tracking-widest text-accent">Why</span>
                    {n.explanation}
                  </p>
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
