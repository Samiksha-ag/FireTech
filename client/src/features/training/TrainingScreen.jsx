import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ARENAS } from '@firetech/shared/constants';
import GameScreen from '../../components/GameScreen.jsx';
import { arenaLook } from '../modes/arenaLook.js';
import { topicLook } from '../modes/topicLook.js';
import { LESSON_FILES, hasLessons, trainingChapters, loadRead, markRead } from './trainingText.js';

/**
 * Training: learn the concepts before you battle. Pick an arena, then a chapter
 * card; its lesson opens as cards, one idea each, with an everyday example and
 * what to remember. Nothing to answer here.
 */
export default function TrainingScreen({ me, profile, arena: startArena = 'dsa', onClose }) {
  const [arena, setArena] = useState(hasLessons(startArena) ? startArena : 'dsa');
  const [lessons, setLessons] = useState({}); // arena → its lessons, once loaded
  const [open, setOpen] = useState(null); // the chapter being read
  const [read, setRead] = useState(loadRead);

  useEffect(() => {
    if (!hasLessons(arena) || lessons[arena]) return undefined;
    let live = true;
    LESSON_FILES[arena]().then((m) => live && setLessons((l) => ({ ...l, [arena]: m.default })));
    return () => {
      live = false;
    };
  }, [arena, lessons]);

  const chapters = trainingChapters(arena);
  const book = lessons[arena];
  const ready = hasLessons(arena);

  return (
    <GameScreen title="Training" icon="📖" me={me} profile={profile} onClose={open ? () => setOpen(null) : onClose}>
      <p className="mb-2 text-xs text-fg/75 lg:text-sm">Learn each topic in simple words with real-life examples. No questions here: read, then test yourself in a match.</p>
      <div className="flex gap-1.5 overflow-x-auto pb-1" role="radiogroup" aria-label="Arena">
        {ARENAS.map((a) => {
          const look = arenaLook(a.id);
          const on = a.id === arena;
          return (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                setArena(a.id);
                setOpen(null);
              }}
              className="clip-corner-sm shrink-0 border px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider lg:text-sm"
              style={on ? { background: look.hue, borderColor: look.hue, color: '#0d0d10' } : { borderColor: `${look.hue}66`, color: look.hue, background: '#0d0d10aa' }}
            >
              {look.icon} {a.name.replace(' Arena', '')}
              {!hasLessons(a.id) && <span className="ml-1 opacity-70">· soon</span>}
            </button>
          );
        })}
      </div>

      <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 lg:gap-3">
        {chapters.map((c, i) => {
          const look = topicLook(arena, c, i);
          const done = read.includes(`${arena}:${c.key}`);
          const lesson = book?.[c.key];
          const locked = !ready;
          return (
            <li key={c.key}>
              <button
                type="button"
                disabled={locked || (ready && !book)}
                onClick={() => lesson && setOpen(c)}
                className="clip-corner group relative h-[104px] w-full overflow-hidden border-2 text-left transition-[filter] enabled:hover:brightness-125 disabled:cursor-not-allowed lg:h-[132px]"
                style={{ borderColor: done ? '#4ade80' : `${look.hue}66`, background: `linear-gradient(150deg, ${look.hue}66 0%, ${look.hue}22 45%, #121216 100%)`, opacity: locked ? 0.55 : 1 }}
              >
                <span aria-hidden className="absolute inset-0 opacity-20" style={{ backgroundImage: `radial-gradient(${look.hue} 1px, transparent 1.5px)`, backgroundSize: '12px 12px' }} />
                <span aria-hidden className="absolute -right-1 bottom-0 text-[54px] leading-none opacity-35 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 lg:text-[76px]" style={{ filter: `drop-shadow(0 0 12px ${look.hue})` }}>
                  {look.icon}
                </span>
                <span className="absolute left-0 top-1.5 bg-ink/80 px-1.5 py-0.5 font-display text-[9px] font-bold uppercase tracking-wider lg:text-[10px]" style={{ color: look.stage.hue }}>
                  {look.stage.name}
                </span>
                {done && <span className="absolute right-1.5 top-1.5 bg-success px-1.5 font-display text-[9px] font-bold uppercase text-ink lg:text-[10px]">✓ Read</span>}
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-2 pb-1.5 pt-6 lg:px-3 lg:pb-2.5">
                  <span className="block pr-6 font-display text-[13px] font-bold uppercase leading-tight tracking-wide text-white lg:text-lg" style={{ textShadow: `0 0 10px ${look.hue}` }}>
                    {c.title}
                  </span>
                  <span className="mt-0.5 block truncate pr-6 text-[9px] text-fg/70 lg:text-[11px]">
                    {locked ? '🔒 Lessons coming soon' : lesson ? `${lesson.cards.length} cards · ${look.covers}` : 'Loading…'}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <AnimatePresence>
        {open && book?.[open.key] && (
          <Lesson
            key={open.key}
            chapter={open}
            lesson={book[open.key]}
            hue={topicLook(arena, open, chapters.findIndex((c) => c.key === open.key)).hue}
            onDone={() => {
              setRead(markRead(arena, open.key));
              setOpen(null);
            }}
            onClose={() => setOpen(null)}
          />
        )}
      </AnimatePresence>
    </GameScreen>
  );
}

/** One chapter's lesson: a card at a time, with ‹ › and dots; the last card marks the chapter read. */
function Lesson({ chapter, lesson, hue, onDone, onClose }) {
  const [at, setAt] = useState(0);
  const calm = useReducedMotion();
  const card = lesson.cards[at];
  const last = at === lesson.cards.length - 1;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight') setAt((i) => Math.min(i + 1, lesson.cards.length - 1));
      else if (e.key === 'ArrowLeft') setAt((i) => Math.max(i - 1, 0));
      else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lesson, onClose]);

  return (
    <motion.div className="fixed inset-0 z-50 grid place-items-center bg-ink/85 p-2 backdrop-blur-sm lg:p-6" role="dialog" aria-modal="true" aria-label={chapter.title} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="clip-corner relative flex max-h-full w-full max-w-2xl flex-col overflow-hidden border-2 bg-panel" style={{ borderColor: `${hue}aa`, boxShadow: `0 0 40px -10px ${hue}` }}>
        <header className="flex items-center gap-2 border-b border-line px-3 py-2 lg:px-5 lg:py-3" style={{ background: `linear-gradient(100deg, ${hue}44, transparent 70%)` }}>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-sm font-bold uppercase tracking-wider lg:text-lg">{chapter.title}</p>
            <p className="truncate text-[10px] text-fg/70 lg:text-xs">{lesson.intro}</p>
          </div>
          <span className="shrink-0 font-mono text-xs text-muted">
            {at + 1} / {lesson.cards.length}
          </span>
          <button type="button" onClick={onClose} aria-label="Close lesson" className="grid size-8 shrink-0 place-items-center border border-line text-lg text-fg/80 hover:border-accent hover:text-accent">
            ×
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <AnimatePresence mode="wait" initial={false}>
            <motion.article
              key={at}
              initial={calm ? false : { opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={calm ? undefined : { opacity: 0, x: -24 }}
              transition={{ duration: 0.18 }}
              className="space-y-2.5 p-3 lg:space-y-3.5 lg:p-6"
            >
              <h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase tracking-wide lg:text-3xl">
                <span aria-hidden className="grid size-9 shrink-0 place-items-center text-xl lg:size-12 lg:text-3xl" style={{ background: `${hue}33` }}>
                  {card.icon}
                </span>
                {card.title}
              </h2>
              <p className="text-sm leading-relaxed text-fg/90 lg:text-base">{card.idea}</p>
              <div className="clip-corner-sm border-l-4 bg-ink/60 px-3 py-2 text-sm leading-relaxed lg:text-base" style={{ borderColor: '#ffb400' }}>
                <p className="mb-0.5 font-display text-[10px] font-bold uppercase tracking-widest text-accent lg:text-xs">🌍 Real life</p>
                {card.example}
              </div>
              {card.points?.length > 0 && (
                <div className="clip-corner-sm border border-cyan/40 bg-cyan/5 px-3 py-2">
                  <p className="mb-1 font-display text-[10px] font-bold uppercase tracking-widest text-cyan lg:text-xs">📌 Remember</p>
                  <ul className="list-disc space-y-0.5 pl-4 text-sm leading-snug text-fg/85 lg:text-base">
                    {card.points.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                </div>
              )}
            </motion.article>
          </AnimatePresence>
        </div>

        <footer className="flex items-center gap-2 border-t border-line bg-ink/70 px-3 py-2 lg:px-5">
          <button type="button" onClick={() => setAt((i) => Math.max(i - 1, 0))} disabled={at === 0} className="clip-corner-sm border border-line px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider disabled:opacity-40 lg:text-sm">
            ‹ Back
          </button>
          <div className="flex flex-1 justify-center gap-1.5" aria-hidden>
            {lesson.cards.map((c, i) => (
              <span key={c.title} className="size-2 rounded-full transition-colors" style={{ background: i === at ? hue : '#ffffff30' }} />
            ))}
          </div>
          {last ? (
            <button type="button" onClick={onDone} className="clip-corner-sm px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-ink lg:text-sm" style={{ background: 'linear-gradient(100deg, #4ade80, #14e0c8)' }}>
              ✓ Done
            </button>
          ) : (
            <button type="button" onClick={() => setAt((i) => i + 1)} className="clip-corner-sm px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-ink lg:text-sm" style={{ background: `linear-gradient(100deg, ${hue}, #ffb400)` }}>
              Next ›
            </button>
          )}
        </footer>
      </div>
    </motion.div>
  );
}
