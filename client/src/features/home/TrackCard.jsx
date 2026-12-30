// Learn → Tracks: the track you follow (its progress and next step), and every
// track as a card you can follow.
import { TRACKS, PRACTICE, trackById, trackProgress } from '@firetech/shared/constants';
import { arenaName, languageFor } from '../tracks/trackUi.js';
import { arenaLook } from '../modes/arenaLook.js';

const TRACK_LOOK = {
  'from-zero': { icon: '🌱', hue: '#facc15' },
  placements: { icon: '🎓', hue: '#22d3ee' },
  'web-dev': { icon: '🌐', hue: '#4ade80' },
  'ai-ml': { icon: '🤖', hue: '#f472b6' },
  'debug-pro': { icon: '🐞', hue: '#fb7185' },
};
export const lookOf = (id) => TRACK_LOOK[id] ?? { icon: '🧭', hue: '#ffb400' };
const STEP_DOT = { done: 'bg-success', open: '', locked: 'bg-fg/15' };

export default function TracksTab({ profile, arenas, onOpen, onChoose = null, onPractise = null }) {
  const who = { level: profile.level.level, placements: profile.placements, chapters: profile.chapters };
  const track = trackById(profile?.track);

  return (
    <div className="space-y-3 lg:space-y-4">
      {track ? (
        <Following track={track} progress={trackProgress(track, who)} arenas={arenas} onOpen={onOpen} onChoose={onChoose} onPractise={onPractise} />
      ) : (
        <div className="clip-corner-sm border border-accent/50 bg-accent/5 px-3 py-2.5 text-xs lg:px-4 lg:py-3 lg:text-sm">
          🧭 <b>Not sure where to start?</b>{' '}
          <span className="text-fg/75">
            Pick a track below. Each one is a path of chapters across arenas, from the basics up. Pass a chapter&apos;s practice with {Math.round(PRACTICE.PASS_RATIO * 100)}% to tick it off.
          </span>
        </div>
      )}

      <section aria-label="All tracks">
        <h3 className="mb-2 font-display text-sm font-bold uppercase tracking-widest lg:text-base">{track ? 'Switch track' : 'Choose a track'}</h3>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:gap-3 xl:grid-cols-3">
          {TRACKS.map((t) => (
            <TrackTile key={t.id} track={t} progress={trackProgress(t, who)} current={t.id === track?.id} onChoose={onChoose} onOpen={onOpen} />
          ))}
        </ul>
        {track && <p className="mt-2 text-[11px] text-muted">Chapters you passed stay passed on every track.</p>}
      </section>
    </div>
  );
}

/** The track you follow: a big card with its progress, every step as a dot, and the next step to practise. */
export function Following({ track, progress, arenas, onOpen = null, onChoose, onPractise }) {
  const look = lookOf(track.id);
  const { done, steps, next } = progress;
  const pct = Math.round((100 * done) / steps.length);
  return (
    <section
      aria-label="Your track"
      className="clip-corner relative overflow-hidden border p-3 lg:p-5"
      style={{ borderColor: `${look.hue}80`, background: `linear-gradient(110deg, ${look.hue}33, #15151bf0 55%, #0d0d10f5)` }}
    >
      <span aria-hidden className="pointer-events-none absolute -right-2 -top-4 text-[90px] leading-none opacity-15 lg:text-[130px]">
        {look.icon}
      </span>
      <div className="relative flex items-start gap-3 lg:gap-4">
        <span aria-hidden className="clip-corner-sm grid size-12 shrink-0 place-items-center border-2 bg-ink/70 text-2xl lg:size-16 lg:text-3xl" style={{ borderColor: look.hue }}>
          {look.icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-bold uppercase tracking-widest text-muted lg:text-xs">Your track</div>
          <h2 className="font-display text-xl font-bold uppercase leading-tight tracking-wider text-white lg:text-3xl">{track.name}</h2>
          <p className="mt-0.5 line-clamp-2 text-xs text-fg/75 lg:text-sm">{track.goal}</p>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-display text-2xl font-bold leading-none lg:text-4xl" style={{ color: look.hue }}>
            {pct}%
          </div>
          <div className="font-mono text-[11px] text-muted lg:text-xs">
            {done}/{steps.length} steps
          </div>
        </div>
      </div>

      <ol className="relative mt-3 flex gap-1 lg:mt-4" aria-label={`${done} of ${steps.length} steps done`}>
        {steps.map((s) => (
          <li
            key={`${s.arena}:${s.level}`}
            title={`${s.title} · ${arenaName(s.arena)}`}
            className={`h-2 min-w-0 flex-1 lg:h-2.5 ${STEP_DOT[s.state]} ${s === next ? 'animate-pulse' : ''}`}
            style={s.state === 'open' ? { background: look.hue, opacity: 0.6 } : undefined}
          />
        ))}
      </ol>

      <div className="relative mt-3 flex flex-wrap items-center gap-2 lg:mt-4">
        {next ? (
          <div className="clip-corner-sm flex min-w-0 flex-1 items-center gap-2 border border-line bg-ink/70 px-2.5 py-1.5 lg:px-3 lg:py-2">
            <span aria-hidden className="text-base lg:text-lg">
              {arenaLook(next.arena).icon}
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-[10px] font-bold uppercase tracking-widest text-muted">Next step</span>
              <span className="block truncate text-sm font-semibold text-white lg:text-base">{next.title}</span>
              <span className="block truncate text-[11px] text-muted">
                {arenaName(next.arena)}
                {next.state === 'locked' && ` · opens at LV ${next.opensAt}`}
              </span>
            </span>
            {next.state === 'open' && onPractise && (
              <button
                type="button"
                onClick={() => onPractise({ kind: 'chapter', arena: next.arena, chapter: next.level, language: languageFor(next.arena, arenas) })}
                className="clip-corner-sm shrink-0 px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-ink hover:brightness-110 lg:text-sm"
                style={{ background: look.hue }}
              >
                Practise ▸
              </button>
            )}
          </div>
        ) : (
          <span className="flex-1 text-sm font-bold text-success">🏁 Track complete! Pick another one and keep going.</span>
        )}
        {onOpen && (
          <button type="button" onClick={onOpen} className="clip-corner-sm shrink-0 border border-line bg-ink/70 px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider hover:border-accent lg:text-sm">
            All steps ›
          </button>
        )}
        {onChoose && (
          <button type="button" onClick={() => onChoose(null)} className="shrink-0 text-[11px] text-muted underline hover:text-fg">
            Stop following
          </button>
        )}
      </div>
    </section>
  );
}

/** One track you could follow: its goal, the arenas it walks through, how far you already are, and Follow. */
export function TrackTile({ track, progress, current, onChoose, onOpen = null }) {
  const look = lookOf(track.id);
  const arenaIds = [...new Set(track.steps.map((s) => s.arena))];
  const pct = Math.round((100 * progress.done) / progress.steps.length);
  return (
    <li
      className="clip-corner-sm relative flex flex-col border p-2.5 lg:p-3"
      style={{ borderColor: current ? look.hue : `${look.hue}40`, background: `linear-gradient(140deg, ${look.hue}1c, #121216f0 55%)` }}
    >
      <div className="flex items-start gap-2.5">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center border bg-ink/70 text-xl lg:size-12 lg:text-2xl" style={{ borderColor: `${look.hue}99` }}>
          {look.icon}
        </span>
        <div className="min-w-0 flex-1">
          <h4 className="font-display text-base font-bold uppercase leading-tight tracking-wide text-white lg:text-lg">{track.name}</h4>
          <span className="font-mono text-[10px] text-muted lg:text-[11px]">{track.steps.length} steps</span>
        </div>
      </div>
      <p className="mt-1.5 line-clamp-3 text-[11px] text-fg/75 lg:text-xs">{track.goal}</p>
      <ul className="mt-2 flex flex-wrap gap-1" aria-label="Arenas">
        {arenaIds.map((a) => {
          const al = arenaLook(a);
          return (
            <li key={a} className="border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide lg:text-[11px]" style={{ borderColor: `${al.hue}55`, color: al.hue }}>
              {al.icon} {arenaName(a)}
            </li>
          );
        })}
      </ul>
      <div className="mt-auto pt-2.5">
        <div className="flex items-center justify-between text-[10px] text-muted lg:text-[11px]">
          <span>
            {progress.done}/{progress.steps.length} done
          </span>
          <span>{pct}%</span>
        </div>
        <div className="mt-0.5 h-1.5 bg-ink">
          <div className="h-full" style={{ width: `${pct}%`, background: look.hue }} />
        </div>
        <div className="mt-2 flex justify-end">
          {current ? (
            <button type="button" onClick={onOpen ?? undefined} className="clip-corner-sm border border-success/60 bg-success/15 px-3 py-1 font-display text-[11px] font-bold uppercase tracking-wider text-success lg:text-xs">
              ✓ Following
            </button>
          ) : (
            onChoose && (
              <button
                type="button"
                onClick={() => onChoose(track.id)}
                className="clip-corner-sm px-3 py-1 font-display text-[11px] font-bold uppercase tracking-wider text-ink hover:brightness-110 lg:text-xs"
                style={{ background: look.hue }}
              >
                Follow ▸
              </button>
            )
          )}
        </div>
      </div>
    </li>
  );
}
