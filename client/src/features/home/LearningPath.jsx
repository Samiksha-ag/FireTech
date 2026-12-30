import { LEARNING_TIERS, PLACEMENT, CURRICULUM, tierForLevel, nextTier, topicKeyOf } from '@firetech/shared/constants';
import { arenaLook } from '../modes/arenaLook.js';
import { topicLook } from '../modes/topicLook.js';
import { subjectOf } from '../training/subjects.js';

const DIFF = {
  easy: { label: 'Easy', cls: 'border-success/50 bg-success/10 text-success' },
  medium: { label: 'Medium', cls: 'border-warn/50 bg-warn/10 text-warn' },
  hard: { label: 'Hard', cls: 'border-danger/50 bg-danger/10 text-danger' },
};
const ACRONYMS = new Set(['oop', 'dbms', 'sql', 'os', 'ai', 'ml', 'api', 'cdn', 'xss', 'ci', 'cd', 'http', 'dns', 'tcp', 'udp', 'llm', 'rag']);
const pretty = (topic) => topic.split('-').map((w) => (ACRONYMS.has(w) ? w.toUpperCase() : w)).join(' ');

/**
 * Where the player is on the learning path of one arena: a card for their tier
 * (which sets how hard the rounds get, with the ladder of tiers), then one card
 * per chapter: open ones to practise, the next one to unlock, and the rest
 * still locked. Levelling up opens chapters, and a placement test lets a
 * student who already knows the basics skip ahead in this arena.
 */
export default function LearningPath({ arena, level, realLevel = level, placement = null, onPlacement = null, onOpenSkills = null, onPractise = null }) {
  const look = arenaLook(arena);
  const retakeAt = placement ? placement.at + PLACEMENT.RETAKE_MS : 0;
  const waitDays = Math.ceil((retakeAt - Date.now()) / (24 * 3600_000));
  const canPlace = level < PLACEMENT.MAX_LEVEL && waitDays <= 0;
  const tier = tierForLevel(level);
  const tierIndex = LEARNING_TIERS.indexOf(tier);
  const next = nextTier(level);
  const chapters = CURRICULUM[arena] ?? [];
  const openCount = chapters.filter((c) => c.level <= level).length;
  const nextChapter = chapters.find((c) => c.level > level) ?? null;

  return (
    <div className="space-y-3 lg:space-y-4">
      {/* the tier card */}
      <section
        aria-label="Your tier"
        className="clip-corner relative overflow-hidden border p-3 lg:p-5"
        style={{ borderColor: `${look.hue}66`, background: `linear-gradient(110deg, ${look.from}cc, ${look.to}ee 55%, #0d0d10f2)` }}
      >
        <span aria-hidden className="pointer-events-none absolute -right-4 -top-6 font-display text-[110px] font-bold leading-none opacity-10 lg:text-[160px]" style={{ color: look.hue }}>
          {look.icon}
        </span>
        <div className="relative flex flex-wrap items-center gap-3 lg:gap-5">
          <div className="clip-corner-sm grid size-14 shrink-0 place-items-center border-2 bg-ink/70 text-center lg:size-20" style={{ borderColor: look.hue }}>
            <span className="leading-none">
              <span className="block font-mono text-[9px] text-muted lg:text-[11px]">TIER</span>
              <span className="font-display text-2xl font-bold lg:text-4xl" style={{ color: look.hue }}>
                {tierIndex + 1}
              </span>
              <span className="font-mono text-[10px] text-muted lg:text-xs">/{LEARNING_TIERS.length}</span>
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <h2 className="font-display text-2xl font-bold uppercase leading-none tracking-wider text-white lg:text-4xl">{tier.name}</h2>
              <span className="clip-corner-sm bg-accent px-1.5 py-0.5 font-mono text-[11px] font-bold text-ink lg:text-xs">LV {level}</span>
              {level > realLevel && <span className="text-[11px] font-bold uppercase text-accent">placed</span>}
            </div>
            <p className="mt-1 text-xs text-fg/80 lg:text-sm">{tier.blurb}</p>
            <p className="mt-0.5 text-[11px] text-muted lg:text-xs">{next ? `Next: ${next.name} at LV ${next.minLevel}` : 'You are on the top tier.'}</p>
          </div>
          {(onPlacement || onOpenSkills) && (
            <div className="flex shrink-0 gap-1.5 lg:flex-col lg:gap-2">
              {onPlacement && canPlace && (
                <button type="button" onClick={onPlacement} className="clip-corner-sm border border-accent bg-accent px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-ink hover:brightness-110 lg:text-sm">
                  🎯 Placement test
                </button>
              )}
              {onPlacement && level < PLACEMENT.MAX_LEVEL && !canPlace && <span className="self-center text-[11px] text-muted">Placement retake in {waitDays} day{waitDays === 1 ? '' : 's'}</span>}
              {onOpenSkills && (
                <button type="button" onClick={onOpenSkills} className="clip-corner-sm border border-line bg-ink/70 px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider hover:border-accent lg:text-sm">
                  📈 Skill map
                </button>
              )}
            </div>
          )}
        </div>

        {/* the ladder of tiers */}
        <ol className="relative mt-3 grid gap-1 lg:mt-4" style={{ gridTemplateColumns: `repeat(${LEARNING_TIERS.length}, minmax(0, 1fr))` }} aria-label={`Tier ${tierIndex + 1} of ${LEARNING_TIERS.length}`}>
          {LEARNING_TIERS.map((t, i) => {
            const on = t.id === tier.id;
            const reached = i <= tierIndex;
            return (
              <li key={t.id} title={`${t.name}: from level ${t.minLevel}`} className="min-w-0">
                <div className="h-1.5 lg:h-2" style={{ background: reached ? look.hue : '#ffffff1a', opacity: on || !reached ? 1 : 0.55, boxShadow: on ? `0 0 10px ${look.hue}` : 'none' }} />
                <div className={`mt-1 hidden truncate text-[10px] uppercase tracking-wide sm:block lg:text-[11px] ${on ? 'font-bold text-white' : 'text-muted'}`}>{t.name}</div>
              </li>
            );
          })}
        </ol>

        {/* how hard the rounds get on this tier */}
        <div className="relative mt-3 flex flex-wrap items-center gap-1.5 text-[11px] lg:text-xs">
          <span className="mr-1 font-bold uppercase tracking-widest text-muted">Rounds</span>
          {[
            ['1–3', tier.ladder[0]],
            ['4–7', tier.ladder[1]],
            ['8–12', tier.ladder[2]],
          ].map(([rounds, d]) => (
            <span key={rounds} className={`clip-corner-sm border px-2 py-0.5 ${DIFF[d].cls}`}>
              <span className="text-fg/70">{rounds}</span> <b>{DIFF[d].label}</b>
            </span>
          ))}
        </div>
        {onPlacement && canPlace && level < 8 && (
          <p className="relative mt-2 text-[11px] text-muted">Already know the basics? The placement test climbs one chapter per right answer (two misses end it), up to LV {PLACEMENT.MAX_LEVEL}. No XP is at stake.</p>
        )}
      </section>

      {/* the chapters */}
      {chapters.length === 0 ? (
        <p className="clip-corner-sm border border-line bg-panel/85 p-3 text-xs text-muted lg:text-sm">
          This arena mixes questions from every other arena. Each one opens with its own arena&apos;s chapters, so what you have unlocked there decides what you meet here, and your answers count on your skill map in that arena.
        </p>
      ) : (
        <section aria-label="Chapters">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h3 className="font-display text-sm font-bold uppercase tracking-widest lg:text-base">Chapters</h3>
            <span className="font-mono text-xs text-muted">
              <span style={{ color: look.hue }}>{openCount}</span>/{chapters.length} open
            </span>
          </div>
          <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:gap-3 xl:grid-cols-3">
            {chapters.map((c, i) => (
              <ChapterCard key={c.level} arena={arena} chapter={c} index={i} state={c.level <= level ? 'open' : c === nextChapter ? 'next' : 'locked'} onPractise={onPractise} />
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

function ChapterCard({ arena, chapter, index, state, onPractise }) {
  const open = state === 'open';
  const next = state === 'next';
  const cl = topicLook(arena, { key: topicKeyOf(chapter), level: chapter.level }, index);
  const subject = subjectOf(arena, chapter.topics[0]);
  const shown = chapter.topics.slice(0, 3);
  const more = chapter.topics.length - shown.length;
  return (
    <li
      className={`clip-corner group relative flex min-h-[124px] flex-col overflow-hidden border-2 p-2.5 transition-[filter,transform] lg:min-h-[156px] lg:p-3 ${open ? 'hover:-translate-y-0.5 hover:brightness-125' : ''} ${state === 'locked' ? 'opacity-60 grayscale-[45%]' : ''}`}
      style={{
        borderColor: open ? `${cl.hue}99` : next ? '#ffb400' : '#ffffff1f',
        background: open
          ? `radial-gradient(ellipse 90% 55% at 50% 125%, #ff5a1f40, transparent 70%), linear-gradient(150deg, ${cl.hue}55 0%, ${cl.hue}1a 45%, #121216 100%)`
          : next
            ? 'radial-gradient(ellipse 90% 60% at 50% 125%, #ff5a1f55, transparent 70%), linear-gradient(150deg, #ffb40033 0%, #16130f 60%)'
            : 'linear-gradient(150deg, #1a1a20, #111115)',
        boxShadow: next ? '0 0 18px -6px #ffb400' : open ? `inset 0 0 22px -12px ${cl.hue}` : 'none',
      }}
    >
      {open && <span aria-hidden className="absolute inset-0 opacity-15" style={{ backgroundImage: `radial-gradient(${cl.hue} 1px, transparent 1.5px)`, backgroundSize: '12px 12px' }} />}
      <span
        aria-hidden
        className="absolute -right-1 top-3 text-[52px] leading-none opacity-35 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 lg:text-[72px]"
        style={{ filter: open ? `drop-shadow(0 0 12px ${cl.hue})` : 'none' }}
      >
        {open ? cl.icon : '🔒'}
      </span>

      <div className="relative flex flex-wrap items-center gap-1">
        <span className="bg-ink/80 px-1.5 py-0.5 font-display text-[9px] font-bold uppercase tracking-wider lg:text-[10px]" style={{ color: cl.stage.hue }}>
          {cl.stage.name}
        </span>
        {subject && (
          <span className="px-1.5 py-0.5 font-display text-[9px] font-bold uppercase tracking-wider text-ink lg:text-[10px]" style={{ background: subject.hue }}>
            {subject.icon} {subject.short}
          </span>
        )}
        <span className="font-mono text-[9px] text-fg/60 lg:text-[10px]">CH {index + 1}</span>
      </div>

      <h4 className="relative mt-1.5 pr-10 font-display text-[15px] font-bold uppercase leading-tight tracking-wide text-white lg:text-lg" style={{ textShadow: open ? `0 0 10px ${cl.hue}` : 'none' }}>
        {chapter.title}
      </h4>
      <ul className="relative mt-1.5 flex flex-wrap gap-1 pr-8" aria-label="Topics">
        {shown.map((t) => (
          <li key={t} className="bg-ink/70 px-1.5 py-0.5 text-[10px] capitalize text-fg/80 lg:text-[11px]">
            {pretty(t)}
          </li>
        ))}
        {more > 0 && <li className="px-1 py-0.5 text-[10px] text-fg/60 lg:text-[11px]">+{more}</li>}
      </ul>

      <div className="relative mt-auto flex items-center justify-between gap-2 pt-2">
        {open ? (
          <span className="font-display text-[10px] font-bold uppercase tracking-wider text-success lg:text-[11px]">✓ Unlocked</span>
        ) : (
          <span className={`font-display text-[10px] font-bold uppercase tracking-wider lg:text-[11px] ${next ? 'text-accent' : 'text-muted'}`}>
            {next ? `🔥 Up next · LV ${chapter.level}` : `Opens at LV ${chapter.level}`}
          </span>
        )}
        {open && onPractise && (
          <button
            type="button"
            onClick={() => onPractise(chapter.level)}
            aria-label={`Practise ${chapter.title}`}
            className="clip-corner-sm shrink-0 px-2.5 py-1 font-display text-[11px] font-bold uppercase tracking-wider text-ink hover:brightness-110 lg:text-xs"
            style={{ background: `linear-gradient(100deg, #ff5a1f, #ffb400)`, color: '#0d0d10' }}
          >
            Practise ▸
          </button>
        )}
      </div>
    </li>
  );
}
