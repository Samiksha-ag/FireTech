import { LEARNING_TIERS, tierForLevel, nextTier, learningPath } from '@firetech/shared/constants';

const DIFF_STYLE = { easy: 'text-success', medium: 'text-warn', hard: 'text-danger' };
const pretty = (topic) => topic.replace(/-/g, ' ');

/**
 * Where the player is on the learning path: their tier (which sets how hard
 * the rounds get), and which chapters of this arena their level has opened.
 * Nothing to choose here. Levelling up is the only way forward.
 */
export default function LearningPath({ arena, level }) {
  const tier = tierForLevel(level);
  const next = nextTier(level);
  const { open, next: nextChapter } = learningPath(arena, level);

  return (
    <section className="mt-6" aria-labelledby="path-title">
      <h2 id="path-title" className="text-xs font-bold uppercase tracking-widest text-muted">
        Your learning path
      </h2>
      <div className="clip-corner mt-2 border border-line bg-panel p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="font-display text-2xl font-bold uppercase leading-none tracking-wider text-accent">{tier.name}</div>
            <p className="mt-1 text-xs text-muted">{tier.blurb}</p>
          </div>
          <div className="shrink-0 text-right text-[11px] leading-snug text-muted">
            <div className="font-mono text-fg">LV {level}</div>
            {next ? (
              <div>
                {next.name} at LV {next.minLevel}
              </div>
            ) : (
              <div>Top tier</div>
            )}
          </div>
        </div>

        <ol className="mt-3 grid gap-1"
          style={{ gridTemplateColumns: `repeat(${LEARNING_TIERS.length}, minmax(0, 1fr))` }} aria-label={`Tier ${LEARNING_TIERS.indexOf(tier) + 1} of ${LEARNING_TIERS.length}`}>
          {LEARNING_TIERS.map((t) => (
            <li
              key={t.id}
              title={`${t.name}: from level ${t.minLevel}`}
              className={`h-1.5 ${t.id === tier.id ? 'bg-accent shadow-[0_0_8px_var(--color-accent)]' : t.minLevel <= level ? 'bg-accent/50' : 'bg-ink'}`}
            />
          ))}
        </ol>

        <dl className="mt-3 grid grid-cols-3 gap-1 text-center text-[11px]">
          {[
            ['Rounds 1–3', tier.ladder[0]],
            ['Rounds 4–7', tier.ladder[1]],
            ['Rounds 8–12', tier.ladder[2]],
          ].map(([label, d]) => (
            <div key={label} className="border border-line bg-ink/60 px-1 py-1">
              <dt className="text-muted">{label}</dt>
              <dd className={`font-bold capitalize ${DIFF_STYLE[d]}`}>{d}</dd>
            </div>
          ))}
        </dl>

        {open.length > 0 && (
          <ul className="mt-3 space-y-1.5 text-sm" aria-label="Chapters">
            {open.map((c) => (
              <li key={c.title} className="flex gap-2">
                <span aria-hidden className="text-success">
                  ✓
                </span>
                <span>
                  <b className="font-semibold">{c.title}</b>
                  <span className="text-xs text-muted"> · {c.topics.map(pretty).join(', ')}</span>
                </span>
              </li>
            ))}
            {nextChapter && (
              <li className="flex gap-2 text-muted">
                <span aria-hidden>🔒</span>
                <span>
                  <b className="font-semibold">{nextChapter.title}</b> opens at LV {nextChapter.level}
                </span>
              </li>
            )}
          </ul>
        )}
      </div>
    </section>
  );
}
