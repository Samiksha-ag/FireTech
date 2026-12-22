import { LEARNING_TIERS, PLACEMENT, CURRICULUM, tierForLevel, nextTier, learningPath } from '@firetech/shared/constants';

const DIFF_STYLE = { easy: 'text-success', medium: 'text-warn', hard: 'text-danger' };
const pretty = (topic) => topic.replace(/-/g, ' ');

/**
 * Where the player is on the learning path: their tier (which sets how hard
 * the rounds get), and which chapters of this arena their level has opened.
 * Nothing to choose here: levelling up opens chapters, and a placement test
 * lets a student who already knows the basics skip ahead in this arena.
 */
export default function LearningPath({ arena, level, realLevel = level, placement = null, onPlacement = null, onOpenSkills = null, onPractise = null }) {
  const retakeAt = placement ? placement.at + PLACEMENT.RETAKE_MS : 0;
  const waitDays = Math.ceil((retakeAt - Date.now()) / (24 * 3600_000));
  const canPlace = level < PLACEMENT.MAX_LEVEL && waitDays <= 0;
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
            {level > realLevel && <div className="text-accent">placed</div>}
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

        {(onPlacement || onOpenSkills) && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            {onPlacement && canPlace && (
              <button type="button" onClick={onPlacement} className="clip-corner-sm border border-accent/60 px-2.5 py-1 font-bold uppercase tracking-wider text-accent hover:bg-accent/10">
                🎯 Placement test
              </button>
            )}
            {onPlacement && level < PLACEMENT.MAX_LEVEL && !canPlace && <span className="text-muted">Placement retake in {waitDays} day{waitDays === 1 ? '' : 's'}</span>}
            {onOpenSkills && (
              <button type="button" onClick={onOpenSkills} className="clip-corner-sm border border-line px-2.5 py-1 font-bold uppercase tracking-wider hover:bg-ink">
                📈 Skill map
              </button>
            )}
          </div>
        )}
        {onPlacement && canPlace && level < 8 && (
          <p className="mt-1.5 text-[11px] text-muted">Already know the basics? The placement test climbs one chapter per right answer (two misses end it), up to LV {PLACEMENT.MAX_LEVEL}. No XP is at stake.</p>
        )}

        {!CURRICULUM[arena]?.length && (
          <p className="mt-3 text-xs text-muted">
            This arena mixes questions from every other arena. Each one opens with its own arena&apos;s chapters, so what you have unlocked there decides what you meet here, and your answers count on your skill map in that arena.
          </p>
        )}

        {open.length > 0 && (
          <ul className="mt-3 space-y-1.5 text-sm" aria-label="Chapters">
            {open.map((c) => (
              <li key={c.title} className="flex gap-2">
                <span aria-hidden className="text-success">
                  ✓
                </span>
                <span className="min-w-0 flex-1">
                  <b className="font-semibold">{c.title}</b>
                  <span className="text-xs text-muted"> · {c.topics.map(pretty).join(', ')}</span>
                </span>
                {onPractise && (
                  <button type="button" onClick={() => onPractise(c.level)} className="shrink-0 self-start text-[11px] text-accent underline" aria-label={`Practise ${c.title}`}>
                    Practise
                  </button>
                )}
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
