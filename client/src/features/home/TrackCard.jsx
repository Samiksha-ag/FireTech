// Home: the learning track you follow and its next step, or an invitation to pick one.
import { trackById, trackProgress } from '@firetech/shared/constants';
import { arenaName, languageFor } from '../tracks/trackUi.js';

export default function TrackCard({ profile, arenas, onOpen, onPractise = null }) {
  const track = trackById(profile?.track);
  if (!track) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="clip-corner-sm mt-3 flex w-full items-center justify-between gap-3 border border-accent/60 bg-accent/5 px-3 py-2.5 text-left hover:bg-accent/10"
      >
        <span className="text-sm">
          🧭 <b>Not sure where to start?</b> <span className="text-muted">Pick a learning track: placements, web dev, AI, or from zero.</span>
        </span>
        <span className="shrink-0 font-display text-xs font-bold uppercase text-accent">Choose →</span>
      </button>
    );
  }
  const { done, steps, next } = trackProgress(track, { level: profile.level.level, placements: profile.placements, chapters: profile.chapters });
  return (
    <section className="clip-corner-sm mt-3 border border-accent/60 bg-panel px-3 py-2.5" aria-label="Your learning track">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onOpen} className="min-w-0 text-left">
          <span className="text-[10px] font-bold uppercase tracking-widest text-muted">🧭 Your track</span>
          <span className="block truncate font-display font-bold uppercase tracking-wider text-accent">{track.name}</span>
        </button>
        <span className="shrink-0 font-mono text-xs text-muted">
          {done}/{steps.length}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 bg-ink">
        <div className="h-full bg-accent" style={{ width: `${(100 * done) / steps.length}%` }} />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-xs">
        {next ? (
          <span className="min-w-0 truncate">
            Next: <b>{next.title}</b> <span className="text-muted">· {arenaName(next.arena)}</span>
            {next.state === 'locked' && <span className="text-muted"> · opens at LV {next.opensAt}</span>}
          </span>
        ) : (
          <span className="text-success">Track complete!</span>
        )}
        {next?.state === 'open' && onPractise ? (
          <button
            type="button"
            onClick={() => onPractise({ kind: 'chapter', arena: next.arena, chapter: next.level, language: languageFor(next.arena, arenas) })}
            className="shrink-0 font-bold uppercase tracking-wider text-accent underline"
          >
            Practise
          </button>
        ) : (
          <button type="button" onClick={onOpen} className="shrink-0 font-bold uppercase tracking-wider text-accent underline">
            View
          </button>
        )}
      </div>
    </section>
  );
}
