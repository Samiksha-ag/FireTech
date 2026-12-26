// Learning tracks: pick a goal, then follow its chapters across arenas. A step
// is done when you pass its practice (70% of a whole session) or a placement
// test already took you past it. Locked steps say how to open them.
import { TRACKS, PRACTICE, trackById, trackProgress } from '@firetech/shared/constants';
import { arenaName, canPlaceFor, languageFor } from './trackUi.js';

const STATE_STYLE = {
  done: 'border-success/60 bg-success/10',
  open: 'border-accent bg-accent/10',
  locked: 'border-line bg-panel opacity-70',
};

function Picker({ current, onChoose }) {
  return (
    <ul className="mt-4 space-y-2">
      {TRACKS.map((t) => (
        <li key={t.id}>
          <button
            type="button"
            onClick={() => onChoose(t.id)}
            aria-pressed={current === t.id}
            className={`clip-corner-sm w-full border-2 px-4 py-3 text-left ${current === t.id ? 'border-accent bg-accent/10' : 'border-line bg-panel hover:border-accent/60'}`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-display text-lg font-bold uppercase tracking-wider">{t.name}</span>
              <span className="shrink-0 text-[11px] text-muted">{t.steps.length} steps</span>
            </div>
            <p className="mt-0.5 text-xs text-muted">{t.goal}</p>
            <p className="mt-1 text-[11px] text-muted">{[...new Set(t.steps.map((s) => arenaName(s.arena)))].join(' · ')}</p>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Step({ step, index, isNext, profile, arenas, onPractise, onPlacement }) {
  const language = languageFor(step.arena, arenas);
  return (
    <li className={`clip-corner-sm border px-3 py-2 ${STATE_STYLE[step.state]} ${isNext ? 'ring-1 ring-accent' : ''}`}>
      <div className="flex items-start gap-3">
        <span aria-hidden className={`w-6 shrink-0 font-mono text-sm font-bold ${step.state === 'done' ? 'text-success' : 'text-muted'}`}>
          {step.state === 'done' ? '✓' : step.state === 'locked' ? '🔒' : index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">{step.title}</div>
          <div className="text-[11px] text-muted">
            {arenaName(step.arena)}
            {step.state === 'done' && (step.by === 'placement' ? ' · passed by placement test' : ' · passed in practice')}
            {step.state === 'locked' && ` · opens at LV ${step.opensAt} in this arena`}
          </div>
          {step.state === 'locked' && isNext && (
            <p className="mt-1 text-[11px] text-muted">Play {arenaName(step.arena)} matches to level up, or prove you already know it with a placement test.</p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {step.state !== 'locked' && onPractise && (
            <button
              type="button"
              onClick={() => onPractise({ kind: 'chapter', arena: step.arena, chapter: step.level, language })}
              className="text-[11px] font-bold uppercase tracking-wider text-accent underline"
              aria-label={`Practise ${step.title}`}
            >
              {step.state === 'done' ? 'Again' : 'Practise'}
            </button>
          )}
          {step.state === 'locked' && isNext && onPlacement && canPlaceFor(step, profile) && (
            <button type="button" onClick={() => onPlacement({ arena: step.arena, language })} className="text-[11px] font-bold uppercase tracking-wider text-accent underline">
              🎯 Placement test
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

export default function TracksScreen({ profile, arenas, onChoose, onPractise = null, onPlacement = null, onBack }) {
  const track = trackById(profile?.track);
  const progress = track && trackProgress(track, { level: profile.level.level, placements: profile.placements, chapters: profile.chapters });

  return (
    <main className="mx-auto max-w-xl px-4 lg:max-w-3xl pb-24 pt-5">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold uppercase tracking-wider">
          Learning <span className="text-accent">tracks</span>
        </h1>
        <button type="button" onClick={onBack} className="text-xs text-muted underline hover:text-fg">
          ← Home
        </button>
      </div>

      {!track ? (
        <>
          <p className="mt-2 text-sm text-muted">
            Pick a goal. Each track is a path of chapters across arenas, from the basics up. Pass a chapter&apos;s practice with {Math.round(PRACTICE.PASS_RATIO * 100)}% to tick it off.
          </p>
          <Picker current={null} onChoose={onChoose} />
        </>
      ) : (
        <>
          <section className="clip-corner mt-4 border border-line bg-panel p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-display text-xl font-bold uppercase tracking-wider text-accent">{track.name}</div>
                <p className="mt-0.5 text-xs text-muted">{track.goal}</p>
              </div>
              <div className="shrink-0 text-right font-mono text-sm">
                {progress.done}/{progress.steps.length}
              </div>
            </div>
            <div className="mt-3 h-2 bg-ink" role="progressbar" aria-valuemin={0} aria-valuemax={progress.steps.length} aria-valuenow={progress.done} aria-label="Track progress">
              <div className="h-full bg-accent" style={{ width: `${(100 * progress.done) / progress.steps.length}%` }} />
            </div>
            {!progress.next && <p className="mt-3 text-sm font-bold text-success">Track complete! Pick another one and keep going.</p>}
          </section>

          <ol className="mt-4 space-y-1.5">
            {progress.steps.map((s, i) => (
              <Step key={`${s.arena}:${s.level}`} step={s} index={i} isNext={s === progress.next} profile={profile} arenas={arenas} onPractise={onPractise} onPlacement={onPlacement} />
            ))}
          </ol>

          <section className="mt-8">
            <h2 className="text-xs font-bold uppercase tracking-widest text-muted">Switch track</h2>
            <p className="mt-1 text-[11px] text-muted">Chapters you passed stay passed on every track.</p>
            <Picker current={track.id} onChoose={onChoose} />
            <button type="button" onClick={() => onChoose(null)} className="mt-3 text-xs text-muted underline hover:text-fg">
              Stop following a track
            </button>
          </section>
        </>
      )}
    </main>
  );
}
