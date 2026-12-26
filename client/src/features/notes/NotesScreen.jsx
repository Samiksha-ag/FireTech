// Saved Battle Notes: every question from your past matches, with your answer,
// the right one and why. Built for revision: misses first, and the topics you
// keep missing across every match loaded so far.
import { useEffect, useState } from 'react';
import { ARENAS } from '@firetech/shared/constants';
import BattleNotes from '../results/BattleNotes.jsx';

const arenaName = (id) => ARENAS.find((a) => a.id === id)?.name.replace(' Arena', '') ?? id;
const when = (ms) => new Date(ms).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Topics by how often you missed them, most first. */
export function weakTopics(matches, limit = 8) {
  const missed = new Map();
  for (const m of matches) for (const n of m.notes) if (!n.correct && n.topic) missed.set(n.topic, (missed.get(n.topic) ?? 0) + 1);
  return [...missed.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit);
}

export default function NotesScreen({ saved, onLoad, onBack, onRetry = null }) {
  const [mistakesOnly, setMistakesOnly] = useState(false);
  useEffect(() => {
    onLoad(null); // the newest page, every time: you may have just played
  }, [onLoad]);

  const matches = saved?.matches ?? [];
  const weak = weakTopics(matches);
  const total = matches.reduce((n, m) => n + m.notes.length, 0);
  const right = matches.reduce((n, m) => n + m.notes.filter((x) => x.correct).length, 0);

  return (
    <main className="mx-auto max-w-xl px-4 lg:max-w-3xl pb-24 pt-5 xl:pb-10">
      <header className="flex items-center gap-3">
        <button type="button" onClick={onBack} className="clip-corner-sm border border-line px-3 py-1 text-sm font-bold uppercase" aria-label="Back to home">
          ← Back
        </button>
        <h1 className="font-display text-2xl font-bold uppercase tracking-wider">
          Battle <span className="text-accent">Notes</span>
        </h1>
      </header>

      {!saved || (saved.pending && !matches.length) ? (
        <p className="mt-6 text-sm text-muted">Loading…</p>
      ) : !matches.length ? (
        <p className="clip-corner mt-6 border border-line bg-panel p-4 text-sm text-muted">
          Every question you answer in a match lands here, with the right answer and why. Play a match, then come back to revise.
        </p>
      ) : (
        <>
          <section className="clip-corner-sm mt-5 border border-line bg-panel p-3 text-sm">
            <div className="flex items-baseline justify-between">
              <span className="font-bold">
                {matches.length} match{matches.length === 1 ? '' : 'es'} loaded
              </span>
              <span className="font-mono tabular-nums text-muted">
                <span className="text-success">{right}</span> / {total} right
              </span>
            </div>
            {weak.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[10px] font-bold uppercase tracking-widest text-muted">Revise</span>
                {weak.map(([topic, n]) => (
                  <span key={topic} className="border border-danger/50 bg-danger/10 px-1.5 py-0.5 font-mono text-danger">
                    #{topic} ×{n}
                  </span>
                ))}
              </div>
            )}
            {onRetry && (
              <button type="button" onClick={onRetry} className="clip-corner-sm mt-3 w-full border border-danger/50 bg-danger/10 py-1.5 text-xs font-bold uppercase tracking-wider text-danger">
                🔁 Retry my mistakes (no timer, no XP)
              </button>
            )}
            <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs">
              <input type="checkbox" checked={mistakesOnly} onChange={(e) => setMistakesOnly(e.target.checked)} className="accent-[var(--color-accent)]" />
              Mistakes only
            </label>
          </section>

          {matches.map((m) => {
            const notes = mistakesOnly ? m.notes.filter((n) => !n.correct) : m.notes;
            if (!notes.length) return null;
            return (
              <BattleNotes
                key={m.matchId}
                notes={notes}
                summary={false}
                title={`${arenaName(m.arena)} · ${{ solo: 'Solo', duo: 'Duo', squad: 'Squad', war: 'College War' }[m.mode] ?? m.mode} · ${when(m.endedAt)}`}
              />
            );
          })}

          {saved.next && (
            <button
              type="button"
              disabled={saved.pending}
              onClick={() => onLoad(saved.next)}
              className="clip-corner-sm mt-6 w-full border border-line py-3 font-bold uppercase disabled:opacity-40"
            >
              {saved.pending ? 'Loading…' : 'Older matches'}
            </button>
          )}
        </>
      )}
    </main>
  );
}
