// Learning tracks: pick a goal, then follow its chapters across arenas. A step
// is done when you pass its practice (70% of a whole session) or a placement
// test already took you past it. Locked steps say how to open them.
import { TRACKS, trackById, trackProgress } from '@firetech/shared/constants';
import GameScreen from '../../components/GameScreen.jsx';
import TracksTab, { Following, TrackTile, lookOf } from '../home/TrackCard.jsx';
import { arenaLook } from '../modes/arenaLook.js';
import { arenaName, canPlaceFor, languageFor } from './trackUi.js';

export default function TracksScreen({ me = null, profile, arenas, onChoose, onPractise = null, onPlacement = null, onBack }) {
  const track = trackById(profile?.track);
  const who = profile && { level: profile.level.level, placements: profile.placements, chapters: profile.chapters };
  const progress = track && trackProgress(track, who);

  return (
    <GameScreen title="Tracks" icon="🎯" me={me} profile={profile} onClose={onBack}>
      {!profile ? (
        <p className="p-3 text-sm text-muted">Loading…</p>
      ) : !track ? (
        <TracksTab profile={profile} arenas={arenas} onOpen={() => {}} onChoose={onChoose} onPractise={onPractise} />
      ) : (
        <div className="space-y-4 lg:space-y-5">
          <Following track={track} progress={progress} arenas={arenas} onChoose={onChoose} onPractise={onPractise} />

          <section aria-label="Steps">
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h3 className="font-display text-sm font-bold uppercase tracking-widest lg:text-base">Steps</h3>
              <span className="font-mono text-xs text-muted">
                <span className="text-success">{progress.done}</span>/{progress.steps.length} done
              </span>
            </div>
            <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:gap-3 xl:grid-cols-3">
              {progress.steps.map((s, i) => (
                <Step key={`${s.arena}:${s.level}`} step={s} index={i} isNext={s === progress.next} hue={lookOf(track.id).hue} profile={profile} arenas={arenas} onPractise={onPractise} onPlacement={onPlacement} />
              ))}
            </ol>
          </section>

          <section aria-label="Switch track">
            <h3 className="mb-2 font-display text-sm font-bold uppercase tracking-widest lg:text-base">Switch track</h3>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:gap-3 xl:grid-cols-3">
              {TRACKS.map((t) => (
                <TrackTile key={t.id} track={t} progress={trackProgress(t, who)} current={t.id === track.id} onChoose={onChoose} />
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-muted">Chapters you passed stay passed on every track.</p>
          </section>
        </div>
      )}
    </GameScreen>
  );
}

/** One step of the track as a card: its number, chapter, arena, where it stands, and Practise (or how to open it). */
function Step({ step, index, isNext, hue, profile, arenas, onPractise, onPlacement }) {
  const language = languageFor(step.arena, arenas);
  const look = arenaLook(step.arena);
  const done = step.state === 'done';
  const locked = step.state === 'locked';
  const edge = done ? '#4ade80' : isNext ? hue : locked ? '#ffffff1a' : `${hue}99`;
  return (
    <li
      className={`clip-corner-sm relative flex flex-col border p-2.5 lg:p-3 ${locked && !isNext ? 'opacity-55' : ''}`}
      style={{ borderColor: isNext ? hue : done ? '#4ade8066' : '#ffffff1f', background: done ? 'linear-gradient(135deg, #4ade801a, #121216f0 60%)' : isNext ? `linear-gradient(135deg, ${hue}26, #121216f0 60%)` : '#111115e6' }}
    >
      <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ background: edge }} />
      <div className="flex items-center justify-between gap-2 pl-1.5">
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted lg:text-[11px]">Step {index + 1}</span>
        <span className={`text-[10px] font-bold uppercase tracking-wider lg:text-[11px] ${done ? 'text-success' : locked ? 'text-muted' : 'text-accent'}`}>
          {done ? '✓ Done' : locked ? `🔒 LV ${step.opensAt}` : isNext ? '▸ Up next' : 'Open'}
        </span>
      </div>
      <h4 className="mt-1 pl-1.5 font-display text-base font-bold uppercase leading-tight tracking-wide text-white lg:text-lg">{step.title}</h4>
      <span className="mt-1 self-start border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide lg:text-[11px]" style={{ marginLeft: 6, borderColor: `${look.hue}55`, color: look.hue }}>
        {look.icon} {arenaName(step.arena)}
      </span>
      {locked && isNext && <p className="mt-1.5 pl-1.5 text-[11px] text-muted">Play {arenaName(step.arena)} matches to level up, or prove you already know it with a placement test.</p>}
      <div className="mt-auto flex items-center justify-between gap-2 pl-1.5 pt-2">
        <span className="text-[11px] text-muted">
          {done ? (step.by === 'placement' ? 'Passed by placement test' : 'Passed in practice') : locked ? `Opens at LV ${step.opensAt} in this arena` : 'Pass its practice to tick it off'}
        </span>
        {!locked && onPractise && (
          <button
            type="button"
            onClick={() => onPractise({ kind: 'chapter', arena: step.arena, chapter: step.level, language })}
            aria-label={`Practise ${step.title}`}
            className={`clip-corner-sm shrink-0 px-2.5 py-1 font-display text-[11px] font-bold uppercase tracking-wider lg:text-xs ${done ? 'border border-line bg-ink/70 text-fg hover:border-accent' : 'text-ink hover:brightness-110'}`}
            style={done ? undefined : { background: hue }}
          >
            {done ? 'Again' : 'Practise ▸'}
          </button>
        )}
        {locked && isNext && onPlacement && canPlaceFor(step, profile) && (
          <button type="button" onClick={() => onPlacement({ arena: step.arena, language })} className="clip-corner-sm shrink-0 bg-accent px-2.5 py-1 font-display text-[11px] font-bold uppercase tracking-wider text-ink lg:text-xs">
            🎯 Placement
          </button>
        )}
      </div>
    </li>
  );
}
