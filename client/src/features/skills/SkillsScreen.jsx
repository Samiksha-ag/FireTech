// Skill map: how often you get each topic right, from your recent matches,
// laid out along each arena's chapters, with what to work on next.
import { useEffect } from 'react';
import { ARENAS, CURRICULUM, SKILLS_MIN_ANSWERS, learningLevel } from '@firetech/shared/constants';

const arenaName = (id) => ARENAS.find((a) => a.id === id)?.name.replace(' Arena', '') ?? id;
const pretty = (topic) => topic.replace(/-/g, ' ');
const pct = (t) => Math.round((100 * t.right) / t.total);
const barColor = (p) => (p >= 80 ? 'bg-success' : p >= 50 ? 'bg-warn' : 'bg-danger');

/** Topics with enough answers to judge, weakest first. */
export function focusTopics(arenas, limit = 3) {
  return arenas
    .flatMap((a) => a.topics.filter((t) => t.total >= SKILLS_MIN_ANSWERS).map((t) => ({ ...t, arena: a.arena })))
    .filter((t) => pct(t) < 70)
    .sort((x, y) => pct(x) - pct(y) || y.total - x.total)
    .slice(0, limit);
}

function TopicBar({ t }) {
  const p = pct(t);
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_5rem_3.5rem] items-center gap-2 text-xs">
      <span className="truncate capitalize">{pretty(t.topic)}</span>
      <span className="h-1.5 bg-ink" aria-hidden>
        <span className={`block h-full ${barColor(p)}`} style={{ width: `${p}%` }} />
      </span>
      <span className="text-right font-mono tabular-nums text-muted">
        {t.right}/{t.total}
      </span>
    </li>
  );
}

function ArenaMap({ arena, topics, mistakes = 0, level, onPractise }) {
  const byTopic = new Map(topics.map((t) => [t.topic, t]));
  const total = topics.reduce((n, t) => n + t.total, 0);
  const right = topics.reduce((n, t) => n + t.right, 0);
  const chapters = (CURRICULUM[arena] ?? []).filter((c) => c.topics.some((t) => byTopic.has(t)));
  return (
    <section className="clip-corner-sm mt-4 border border-line bg-panel p-3">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-lg font-bold uppercase tracking-wider">{arenaName(arena)}</h2>
        <span className="font-mono text-sm tabular-nums text-muted">
          {total ? Math.round((100 * right) / total) : 0}% · {total} answers
        </span>
      </div>
      {onPractise && mistakes > 0 && (
        <button
          type="button"
          onClick={() => onPractise({ kind: 'mistakes', arena })}
          className="clip-corner-sm mt-2 w-full border border-danger/50 bg-danger/10 py-1.5 text-xs font-bold uppercase tracking-wider text-danger"
        >
          🔁 Retry my mistakes ({mistakes})
        </button>
      )}
      <ol className="mt-2 space-y-2">
        {chapters.map((c) => (
          <li key={c.title}>
            <div className="flex items-baseline justify-between gap-2 text-[11px] font-bold uppercase tracking-widest text-muted">
              <span>
                {c.title} {c.level > level && <span className="normal-case tracking-normal">· opens at LV {c.level}</span>}
              </span>
              {onPractise && c.level <= level && (
                <button type="button" onClick={() => onPractise({ kind: 'chapter', arena, chapter: c.level })} className="normal-case tracking-normal text-accent underline">
                  Practise
                </button>
              )}
            </div>
            <ul className="mt-1 space-y-1">
              {c.topics
                .filter((t) => byTopic.has(t))
                .map((t) => (
                  <TopicBar key={t} t={byTopic.get(t)} />
                ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function SkillsScreen({ skills, profile, onLoad, onBack, onOpenNotes, onPractise = null }) {
  useEffect(() => {
    onLoad();
  }, [onLoad]);
  const arenas = skills?.arenas ?? [];
  const focus = focusTopics(arenas);
  const level = profile?.level.level ?? 0;

  return (
    <main className="mx-auto max-w-xl px-4 lg:max-w-3xl pb-24 pt-5 xl:pb-10">
      <header className="flex items-center gap-3">
        <button type="button" onClick={onBack} className="clip-corner-sm border border-line px-3 py-1 text-sm font-bold uppercase" aria-label="Back to home">
          ← Back
        </button>
        <h1 className="font-display text-2xl font-bold uppercase tracking-wider">
          Skill <span className="text-accent">map</span>
        </h1>
      </header>

      {!skills || (skills.pending && !arenas.length) ? (
        <p className="mt-6 text-sm text-muted">Loading…</p>
      ) : !arenas.length ? (
        <p className="clip-corner mt-6 border border-line bg-panel p-4 text-sm text-muted">
          Play a few matches and this map fills in: how often you get each topic right, chapter by chapter, and what to practise next.
        </p>
      ) : (
        <>
          <p className="mt-3 text-xs text-muted">From your last {skills.matches} match{skills.matches === 1 ? '' : 'es'}.</p>
          <section className="clip-corner-sm mt-3 border border-accent/50 bg-accent/5 p-3 text-sm">
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-accent">Work on next</h2>
            {focus.length ? (
              <ul className="mt-1 space-y-1">
                {focus.map((t) => (
                  <li key={`${t.arena}/${t.topic}`}>
                    <b className="capitalize">{pretty(t.topic)}</b> <span className="text-muted">in {arenaName(t.arena)}</span> ·{' '}
                    <span className="font-mono text-danger">{pct(t)}%</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-muted">Nothing below 70% with at least {SKILLS_MIN_ANSWERS} answers. Keep climbing.</p>
            )}
            {focus.length > 0 && onOpenNotes && (
              <button type="button" onClick={onOpenNotes} className="mt-2 text-xs text-accent underline">
                Revise your mistakes in Battle Notes →
              </button>
            )}
          </section>
          {arenas.map((a) => (
            <ArenaMap key={a.arena} arena={a.arena} topics={a.topics} mistakes={a.mistakes} level={learningLevel(level, profile?.placements, a.arena)} onPractise={onPractise} />
          ))}
        </>
      )}
    </main>
  );
}
