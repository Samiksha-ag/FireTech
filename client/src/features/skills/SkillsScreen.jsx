// Skill map: how often you get each topic right, from your recent matches,
// laid out along each arena's chapters, with what to work on next.
import { useEffect } from 'react';
import { ARENAS, CURRICULUM, SKILLS_MIN_ANSWERS, learningLevel } from '@firetech/shared/constants';
import GameScreen from '../../components/GameScreen.jsx';
import { arenaLook } from '../modes/arenaLook.js';
import { topicName } from '../../lib/topicName.js';

const arenaName = (id) => ARENAS.find((a) => a.id === id)?.name.replace(' Arena', '') ?? id;
const pretty = topicName;
const pct = (t) => Math.round((100 * t.right) / t.total);
const barColor = (p) => (p >= 80 ? '#4ade80' : p >= 50 ? '#ffb400' : '#f87171');
const FIRE = 'linear-gradient(100deg, #ff5a1f, #ffb400)';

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
    <li className="grid grid-cols-[minmax(0,1fr)_5.5rem_3rem] items-center gap-2 text-xs lg:text-sm">
      <span className="truncate capitalize text-fg/90">{pretty(t.topic)}</span>
      <span className="h-2 bg-ink/80" aria-hidden>
        <span className="block h-full" style={{ width: `${Math.max(p, 4)}%`, background: barColor(p), boxShadow: `0 0 6px ${barColor(p)}88` }} />
      </span>
      <span className="text-right font-mono tabular-nums text-fg/70">
        {t.right}/{t.total}
      </span>
    </li>
  );
}

function ArenaMap({ arena, topics, mistakes = 0, level, onPractise }) {
  const look = arenaLook(arena);
  const byTopic = new Map(topics.map((t) => [t.topic, t]));
  const total = topics.reduce((n, t) => n + t.total, 0);
  const right = topics.reduce((n, t) => n + t.right, 0);
  const score = total ? Math.round((100 * right) / total) : 0;
  const chapters = (CURRICULUM[arena] ?? []).filter((c) => c.topics.some((t) => byTopic.has(t)));
  return (
    <section className="clip-corner overflow-hidden border" style={{ borderColor: `${look.hue}55`, background: '#121216e6' }} aria-label={arenaName(arena)}>
      <header className="flex items-center gap-2.5 px-3 py-2 lg:px-4 lg:py-2.5" style={{ background: `linear-gradient(100deg, ${look.from}cc, ${look.to}aa 55%, transparent)` }}>
        <span aria-hidden className="grid size-9 shrink-0 place-items-center border-2 bg-ink/60 font-display text-lg lg:size-11" style={{ borderColor: look.hue, color: look.hue }}>
          {look.icon}
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <h2 className="truncate font-display text-base font-bold uppercase tracking-wider text-white lg:text-lg">{arenaName(arena)}</h2>
          <p className="text-[11px] text-fg/70">{total} answers</p>
        </div>
        <span className="font-display text-2xl font-bold leading-none lg:text-3xl" style={{ color: barColor(score), textShadow: `0 0 12px ${barColor(score)}66` }}>
          {score}%
        </span>
      </header>
      <div className="p-3 lg:p-4">
        {onPractise && mistakes > 0 && (
          <button
            type="button"
            onClick={() => onPractise({ kind: 'mistakes', arena })}
            className="clip-corner-sm mb-3 w-full py-1.5 font-display text-xs font-bold uppercase tracking-wider text-ink hover:brightness-110 lg:text-sm"
            style={{ background: FIRE }}
          >
            🔁 Retry my mistakes · {mistakes}
          </button>
        )}
        <ol className="space-y-3">
          {chapters.map((c) => (
            <li key={c.title}>
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="font-display text-[11px] font-bold uppercase tracking-widest lg:text-xs" style={{ color: look.hue }}>
                  {c.title} {c.level > level && <span className="font-sans normal-case tracking-normal text-muted">· opens at LV {c.level}</span>}
                </span>
                {onPractise && c.level <= level && (
                  <button
                    type="button"
                    onClick={() => onPractise({ kind: 'chapter', arena, chapter: c.level })}
                    className="clip-corner-sm shrink-0 border px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wider hover:brightness-125 lg:text-[11px]"
                    style={{ borderColor: `${look.hue}88`, color: look.hue }}
                  >
                    Practise ▸
                  </button>
                )}
              </div>
              <ul className="space-y-1">
                {c.topics
                  .filter((t) => byTopic.has(t))
                  .map((t) => (
                    <TopicBar key={t} t={byTopic.get(t)} />
                  ))}
              </ul>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export default function SkillsScreen({ me = null, skills, profile, onLoad, onBack, onOpenNotes, onPractise = null }) {
  useEffect(() => {
    onLoad();
  }, [onLoad]);
  const arenas = skills?.arenas ?? [];
  const focus = focusTopics(arenas);
  const level = profile?.level.level ?? 0;

  return (
    <GameScreen title="Skill map" icon="📈" me={me} profile={profile} onClose={onBack}>
      {!skills || (skills.pending && !arenas.length) ? (
        <p className="p-3 text-sm text-muted">Loading…</p>
      ) : !arenas.length ? (
        <div className="clip-corner relative mx-auto mt-4 max-w-xl overflow-hidden border border-accent/40 p-5 text-center lg:mt-10 lg:p-8" style={{ background: 'radial-gradient(ellipse 80% 70% at 50% 120%, #ff5a1f40, transparent 70%), linear-gradient(160deg, #ffb4001f, #121216 60%)' }}>
          <div aria-hidden className="text-5xl" style={{ filter: 'drop-shadow(0 0 16px #ffb400)' }}>
            📈
          </div>
          <h2 className="mt-2 font-display text-xl font-bold uppercase tracking-wider">Your map is empty</h2>
          <p className="mt-1 text-sm text-fg/75">Play a few matches and this map fills in: how often you get each topic right, chapter by chapter, and what to practise next.</p>
        </div>
      ) : (
        <div className="space-y-3 lg:space-y-4">
          <section
            aria-label="Work on next"
            className="clip-corner relative overflow-hidden border border-accent/45 p-3 lg:p-4"
            style={{ background: 'radial-gradient(ellipse 70% 90% at 100% 0%, #ff5a1f33, transparent 70%), linear-gradient(110deg, #ffb4001f, #15151bf0 50%, #0d0d10f5)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold uppercase tracking-widest text-accent lg:text-base">🎯 Work on next</h2>
              <span className="text-[11px] text-fg/60">From your last {skills.matches} match{skills.matches === 1 ? '' : 'es'}</span>
            </div>
            {focus.length ? (
              <ul className="mt-2 grid gap-1.5 sm:grid-cols-3">
                {focus.map((t) => {
                  const al = arenaLook(t.arena);
                  return (
                    <li key={`${t.arena}/${t.topic}`} className="clip-corner-sm flex items-center gap-2 border border-danger/40 bg-danger/10 px-2.5 py-1.5">
                      <span className="min-w-0 flex-1 leading-tight">
                        <b className="block truncate capitalize text-white">{pretty(t.topic)}</b>
                        <span className="text-[10px] font-bold uppercase tracking-wide" style={{ color: al.hue }}>
                          {al.icon} {arenaName(t.arena)}
                        </span>
                      </span>
                      <span className="font-display text-xl font-bold text-danger">{pct(t)}%</span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-fg/75">🔥 Nothing below 70% with at least {SKILLS_MIN_ANSWERS} answers. Keep climbing.</p>
            )}
            {focus.length > 0 && onOpenNotes && (
              <button type="button" onClick={onOpenNotes} className="clip-corner-sm mt-2 border border-accent/60 bg-ink/60 px-3 py-1 font-display text-xs font-bold uppercase tracking-wider text-accent hover:bg-accent/10">
                🔁 Revise your mistakes in Review ›
              </button>
            )}
          </section>
          <div className="grid gap-3 lg:grid-cols-2 lg:gap-4">
            {arenas.map((a) => (
              <ArenaMap key={a.arena} arena={a.arena} topics={a.topics} mistakes={a.mistakes} level={learningLevel(level, profile?.placements, a.arena)} onPractise={onPractise} />
            ))}
          </div>
        </div>
      )}
    </GameScreen>
  );
}
