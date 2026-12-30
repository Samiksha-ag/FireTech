import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ARENAS } from '@firetech/shared/constants';
import GameScreen from '../../components/GameScreen.jsx';
import { arenaLook } from '../modes/arenaLook.js';
import { topicLook } from '../modes/topicLook.js';
import { LESSON_FILES, trainingChapters, loadRead, markRead, readId, chapterProgress } from './trainingText.js';
import { subjectsOf } from './subjects.js';

/**
 * Training: learn the concepts before you battle. Pick an arena, tap a chapter
 * card to see its topic cards, tap a topic to read its notes: plain words,
 * real-life examples, small code samples, what to remember and the usual
 * mistakes. Nothing to answer here. Core CS is split by subject instead (DBMS,
 * networks, OS, OOP…), each a card with its own topics.
 */
export default function TrainingScreen({ me, profile, arena: startArena = 'dsa', onClose }) {
  const [arena, setArena] = useState(LESSON_FILES[startArena] ? startArena : 'dsa');
  const [notes, setNotes] = useState({}); // arena → its notes, once loaded
  const [chapterKey, setChapterKey] = useState(null); // the chapter whose topics are shown
  const [topic, setTopic] = useState(null); // the topic whose notes are open
  const [read, setRead] = useState(loadRead);

  useEffect(() => {
    if (notes[arena]) return undefined;
    let live = true;
    LESSON_FILES[arena]().then((m) => live && setNotes((n) => ({ ...n, [arena]: m.default })));
    return () => {
      live = false;
    };
  }, [arena, notes]);

  const subjects = subjectsOf(arena);
  const chapters = subjects ? subjects.map((s) => ({ key: s.key, title: s.name, level: 0, topics: s.topics })) : trainingChapters(arena);
  const book = notes[arena];
  const at = chapters.findIndex((c) => c.key === chapterKey);
  const chapter = chapters[at] ?? null;
  const look = chapter ? (subjects ? { icon: subjects[at].icon, hue: subjects[at].hue } : topicLook(arena, chapter, at)) : null;

  const back = topic ? () => setTopic(null) : chapter ? () => setChapterKey(null) : onClose;

  return (
    <GameScreen title="Training" icon="📖" me={me} profile={profile} onClose={back}>
      <div className="flex gap-1.5 overflow-x-auto pb-1" role="radiogroup" aria-label="Arena">
        {ARENAS.filter((a) => LESSON_FILES[a.id]).map((a) => {
          const al = arenaLook(a.id);
          const on = a.id === arena;
          return (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                setArena(a.id);
                setChapterKey(null);
                setTopic(null);
              }}
              className="clip-corner-sm shrink-0 border px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider lg:text-sm"
              style={on ? { background: al.hue, borderColor: al.hue, color: '#0d0d10' } : { borderColor: `${al.hue}66`, color: al.hue, background: '#0d0d10aa' }}
            >
              {al.icon} {a.name.replace(' Arena', '')}
            </button>
          );
        })}
      </div>

      {!book ? (
        <p className="mt-6 text-center text-sm text-muted">Loading notes…</p>
      ) : chapter ? (
        <ChapterTopics arena={arena} chapter={chapter} look={look} book={book} read={read} backLabel={subjects ? '‹ Subjects' : '‹ Chapters'} onBack={() => setChapterKey(null)} onOpen={setTopic} />
      ) : subjects ? (
        <SubjectCards arena={arena} subjects={subjects} read={read} onOpen={setChapterKey} />
      ) : (
        <>
          <p className="mb-2 mt-1 text-xs text-fg/75 lg:text-sm">Tap a chapter, then a topic, to read its notes: simple words, real-life examples and small code samples. No questions here.</p>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 lg:gap-3">
            {chapters.map((c, i) => {
              const cl = topicLook(arena, c, i);
              const done = chapterProgress(arena, c, read);
              const all = done === c.topics.length;
              return (
                <li key={c.key}>
                  <button
                    type="button"
                    onClick={() => setChapterKey(c.key)}
                    className="clip-corner group relative h-[104px] w-full overflow-hidden border-2 text-left transition-[filter] hover:brightness-125 lg:h-[132px]"
                    style={{ borderColor: all ? '#4ade80' : `${cl.hue}66`, background: `linear-gradient(150deg, ${cl.hue}66 0%, ${cl.hue}22 45%, #121216 100%)` }}
                  >
                    <span aria-hidden className="absolute inset-0 opacity-20" style={{ backgroundImage: `radial-gradient(${cl.hue} 1px, transparent 1.5px)`, backgroundSize: '12px 12px' }} />
                    <span aria-hidden className="absolute -right-1 bottom-0 text-[54px] leading-none opacity-35 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 lg:text-[76px]" style={{ filter: `drop-shadow(0 0 12px ${cl.hue})` }}>
                      {cl.icon}
                    </span>
                    <span className="absolute left-0 top-1.5 bg-ink/80 px-1.5 py-0.5 font-display text-[9px] font-bold uppercase tracking-wider lg:text-[10px]" style={{ color: cl.stage.hue }}>
                      {cl.stage.name}
                    </span>
                    {done > 0 && (
                      <span className={`absolute right-1.5 top-1.5 px-1.5 font-display text-[9px] font-bold uppercase lg:text-[10px] ${all ? 'bg-success text-ink' : 'bg-ink/80 text-success'}`}>
                        {all ? '✓ Read' : `${done}/${c.topics.length}`}
                      </span>
                    )}
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-2 pb-1.5 pt-6 lg:px-3 lg:pb-2.5">
                      <span className="block pr-6 font-display text-[13px] font-bold uppercase leading-tight tracking-wide text-white lg:text-lg" style={{ textShadow: `0 0 10px ${cl.hue}` }}>
                        {c.title}
                      </span>
                      <span className="mt-0.5 block truncate pr-6 text-[9px] text-fg/70 lg:text-[11px]">
                        {c.topics.length} {c.topics.length === 1 ? 'topic' : 'topics'} · {c.topics.map((t) => book[t]?.title ?? t).join(' · ')}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <AnimatePresence>
        {chapter && topic && book?.[topic] && (
          <Notes
            key={topic}
            note={book[topic]}
            chapter={chapter}
            index={chapter.topics.indexOf(topic)}
            hue={look.hue}
            read={read.includes(readId(arena, topic))}
            onGo={setTopic}
            onRead={() => setRead(markRead(arena, topic))}
            onClose={() => setTopic(null)}
          />
        )}
      </AnimatePresence>
    </GameScreen>
  );
}

/** Core CS by subject: one big card per subject (DBMS, CN, OS…), with how much of it you have read. */
function SubjectCards({ arena, subjects, read, onOpen }) {
  return (
    <>
      <p className="mb-2 mt-1 text-xs text-fg/75 lg:text-sm">Pick a subject, then a topic, to read its notes: simple words, real-life examples and small code samples. Everything placements ask, subject by subject.</p>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 lg:gap-3">
        {subjects.map((s) => {
          const done = s.topics.filter((t) => read.includes(readId(arena, t))).length;
          const all = done === s.topics.length;
          const pct = Math.round((100 * done) / s.topics.length);
          return (
            <li key={s.key}>
              <button
                type="button"
                onClick={() => onOpen(s.key)}
                aria-label={`${s.name}: ${s.topics.length} topics, ${done} read`}
                className="clip-corner group relative flex h-[128px] w-full flex-col overflow-hidden border-2 p-2 text-left transition-[filter,transform] hover:-translate-y-0.5 hover:brightness-125 lg:h-[184px] lg:p-3"
                style={{
                  borderColor: all ? '#4ade80' : `${s.hue}88`,
                  background: `radial-gradient(ellipse 90% 60% at 50% 120%, #ff5a1f55, transparent 70%), linear-gradient(150deg, ${s.hue}77 0%, ${s.hue}22 45%, #121216 100%)`,
                  boxShadow: `inset 0 0 24px -12px ${s.hue}`,
                }}
              >
                <span aria-hidden className="absolute inset-0 opacity-20" style={{ backgroundImage: `radial-gradient(${s.hue} 1px, transparent 1.5px)`, backgroundSize: '12px 12px' }} />
                <span
                  aria-hidden
                  className="absolute -right-2 top-1 text-[58px] leading-none opacity-40 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 lg:text-[92px]"
                  style={{ filter: `drop-shadow(0 0 14px ${s.hue})` }}
                >
                  {s.icon}
                </span>
                <span className="relative font-display text-2xl font-bold uppercase leading-none tracking-wider text-white lg:text-4xl" style={{ textShadow: `0 0 14px ${s.hue}` }}>
                  {s.short}
                </span>
                <span className="relative mt-0.5 block pr-8 text-[10px] font-semibold uppercase leading-tight tracking-wide lg:text-xs" style={{ color: s.hue }}>
                  {s.name}
                </span>
                <span className="relative mt-1 hidden line-clamp-2 pr-4 text-[11px] leading-snug text-fg/75 lg:block">{s.blurb}</span>
                <span className="relative mt-auto">
                  <span className="flex items-center justify-between font-display text-[10px] font-bold uppercase tracking-wider lg:text-xs">
                    <span className="text-fg/80">{s.topics.length} topics</span>
                    <span className={all ? 'bg-success px-1.5 text-ink' : 'text-success'}>{all ? '✓ Done' : `${done}/${s.topics.length} read`}</span>
                  </span>
                  <span className="mt-1 block h-1.5 bg-ink/80">
                    <span className="block h-full" style={{ width: `${pct}%`, background: all ? '#4ade80' : `linear-gradient(90deg, #ff5a1f, ${s.hue})` }} />
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** A chapter opened: one card per topic in it. */
function ChapterTopics({ arena, chapter, look, book, read, backLabel = '‹ Chapters', onBack, onOpen }) {
  return (
    <section className="mt-1">
      <div className="mb-2 flex items-center gap-2">
        <button type="button" onClick={onBack} className="clip-corner-sm shrink-0 border border-line bg-ink/70 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider hover:border-accent hover:text-accent lg:text-sm">
          {backLabel}
        </button>
        <h2 className="min-w-0 truncate font-display text-base font-bold uppercase tracking-wide lg:text-2xl" style={{ color: look.hue, textShadow: `0 0 12px ${look.hue}66` }}>
          {look.icon} {chapter.title}
        </h2>
        <span className="ml-auto shrink-0 font-mono text-[11px] text-muted lg:text-xs">
          {chapterProgress(arena, chapter, read)}/{chapter.topics.length} read
        </span>
      </div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 lg:gap-3">
        {chapter.topics.map((t, i) => {
          const note = book[t];
          if (!note) return null;
          const done = read.includes(readId(arena, t));
          return (
            <li key={t}>
              <button
                type="button"
                onClick={() => onOpen(t)}
                className="clip-corner group relative flex h-[112px] w-full flex-col overflow-hidden border-2 p-2 text-left transition-[filter] hover:brightness-125 lg:h-[168px] lg:p-3"
                style={{ borderColor: done ? '#4ade80' : `${look.hue}77`, background: `linear-gradient(160deg, ${look.hue}44 0%, #16161b 70%)` }}
              >
                <span className="flex items-start gap-2">
                  <span aria-hidden className="grid size-9 shrink-0 place-items-center text-xl lg:size-12 lg:text-3xl" style={{ background: `${look.hue}33` }}>
                    {note.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="font-mono text-[9px] text-muted lg:text-[11px]">TOPIC {i + 1}</span>
                    <span className="block font-display text-[13px] font-bold uppercase leading-tight tracking-wide text-white lg:text-lg">{note.title}</span>
                  </span>
                </span>
                <span className="mt-1 line-clamp-2 min-h-0 text-[10px] leading-snug text-fg/75 lg:mt-2 lg:text-xs">{note.summary}</span>
                <span className="mt-auto flex shrink-0 items-center justify-between pt-1 font-display text-[9px] font-bold uppercase tracking-wider lg:text-[11px]">
                  <span style={{ color: look.hue }}>Read notes ›</span>
                  {done && <span className="bg-success px-1.5 text-ink">✓ Read</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Text with `inline code` marked by backticks and **key words** marked by double stars. */
function Rich({ text }) {
  return String(text)
    .split(/(`[^`]+`|\*\*[^*]+\*\*)/)
    .map((part, i) => {
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return (
          <code key={i} className="rounded bg-ink px-1 py-px font-mono text-[0.9em] text-cyan">
            {part.slice(1, -1)}
          </code>
        );
      }
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <b key={i} className="font-semibold text-white">
            {part.slice(2, -2)}
          </b>
        );
      }
      return part;
    });
}

const paras = (text) => (Array.isArray(text) ? text : text ? [text] : []);

/** One topic's notes, full screen and scrolling; ‹ › move through the chapter's topics. */
function Notes({ note, chapter, index, hue, read, onGo, onRead, onClose }) {
  const calm = useReducedMotion();
  const prev = chapter.topics[index - 1] ?? null;
  const next = chapter.topics[index + 1] ?? null;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight' && next) onGo(next);
      else if (e.key === 'ArrowLeft' && prev) onGo(prev);
      else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, onGo, onClose]);

  return (
    <motion.div className="fixed inset-0 z-50 grid place-items-center bg-ink/85 backdrop-blur-sm lg:p-6" role="dialog" aria-modal="true" aria-label={note.title} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="relative flex h-full w-full max-w-3xl flex-col overflow-hidden border-2 bg-panel lg:clip-corner lg:max-h-full" style={{ borderColor: `${hue}aa`, boxShadow: `0 0 40px -10px ${hue}` }}>
        <header className="flex items-center gap-2 border-b border-line px-3 py-1.5 lg:px-5 lg:py-3" style={{ background: `linear-gradient(100deg, ${hue}44, transparent 70%)` }}>
          <span aria-hidden className="grid size-9 shrink-0 place-items-center text-xl lg:size-12 lg:text-3xl" style={{ background: `${hue}33` }}>
            {note.icon}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-mono text-[9px] uppercase text-muted lg:text-[11px]">
              {chapter.title} · topic {index + 1} of {chapter.topics.length}
            </p>
            <h2 className="truncate font-display text-base font-bold uppercase tracking-wide lg:text-2xl">{note.title}</h2>
          </div>
          {read && <span className="shrink-0 bg-success px-1.5 font-display text-[10px] font-bold uppercase text-ink">✓ Read</span>}
          <button type="button" onClick={onClose} aria-label="Close notes" className="grid size-8 shrink-0 place-items-center border border-line text-lg text-fg/80 hover:border-accent hover:text-accent">
            ×
          </button>
        </header>

        <motion.article
          initial={calm ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 text-sm leading-relaxed text-fg/90 lg:space-y-4 lg:p-6 lg:text-base"
        >
          <p className="clip-corner-sm border px-3 py-2 font-medium text-white" style={{ borderColor: `${hue}66`, background: `${hue}18` }}>
            <Rich text={note.summary} />
          </p>

          {note.sections.map((s) => (
            <section key={s.heading} className="space-y-1.5">
              <h3 className="font-display text-sm font-bold uppercase tracking-wider lg:text-lg" style={{ color: hue }}>
                {s.heading}
              </h3>
              {paras(s.text).map((p) => (
                <p key={p}>
                  <Rich text={p} />
                </p>
              ))}
              {s.example && (
                <div className="clip-corner-sm border-l-4 bg-ink/60 px-3 py-2" style={{ borderColor: '#ffb400' }}>
                  <p className="mb-0.5 font-display text-[10px] font-bold uppercase tracking-widest text-accent lg:text-xs">🌍 Real life</p>
                  <Rich text={s.example} />
                </div>
              )}
              {s.code && (
                <pre className="overflow-x-auto border border-line bg-[#0a0a0d] px-3 py-2 font-mono text-[12px] leading-snug text-[#d7e3ff] lg:text-[13px]">
                  <code>{s.code}</code>
                </pre>
              )}
            </section>
          ))}

          {note.remember?.length > 0 && (
            <div className="clip-corner-sm border border-cyan/40 bg-cyan/5 px-3 py-2">
              <p className="mb-1 font-display text-[10px] font-bold uppercase tracking-widest text-cyan lg:text-xs">📌 Remember</p>
              <ul className="list-disc space-y-0.5 pl-4 leading-snug text-fg/85">
                {note.remember.map((pt) => (
                  <li key={pt}>
                    <Rich text={pt} />
                  </li>
                ))}
              </ul>
            </div>
          )}

          {note.mistakes?.length > 0 && (
            <div className="clip-corner-sm border border-danger/40 bg-danger/5 px-3 py-2">
              <p className="mb-1 font-display text-[10px] font-bold uppercase tracking-widest text-danger lg:text-xs">⚠ Common mistakes</p>
              <ul className="list-disc space-y-0.5 pl-4 leading-snug text-fg/85">
                {note.mistakes.map((pt) => (
                  <li key={pt}>
                    <Rich text={pt} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </motion.article>

        <footer className="flex items-center gap-2 border-t border-line bg-ink/70 px-3 py-1.5 lg:px-5 lg:py-2">
          <button type="button" onClick={() => prev && onGo(prev)} disabled={!prev} className="clip-corner-sm border border-line px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider disabled:opacity-40 lg:text-sm">
            ‹ Prev
          </button>
          <div className="flex flex-1 justify-center gap-1.5" aria-hidden>
            {chapter.topics.map((t, i) => (
              <span key={t} className="size-2 rounded-full transition-colors" style={{ background: i === index ? hue : '#ffffff30' }} />
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              onRead();
              if (next) onGo(next);
              else onClose();
            }}
            className="clip-corner-sm px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-ink lg:text-sm"
            style={{ background: next ? `linear-gradient(100deg, ${hue}, #ffb400)` : 'linear-gradient(100deg, #4ade80, #14e0c8)' }}
          >
            {next ? '✓ Read · Next ›' : '✓ Done'}
          </button>
        </footer>
      </div>
    </motion.div>
  );
}
