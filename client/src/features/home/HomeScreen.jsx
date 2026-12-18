import { useState } from 'react';
import { motion } from 'framer-motion';
import { ARENAS, DIFFICULTIES, MATCHMAKING, DEFAULT_CHARACTER_ID, languageName } from '@firetech/shared/constants';
import ProfileCard from './ProfileCard.jsx';
import CharacterPicker from './CharacterPicker.jsx';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import { useNow } from '../../lib/useNow.js';
import { loadLanguages, saveLanguages } from '../../lib/preferences.js';

// What each arena teaches, so players pick by the skill they want to sharpen.
const ARENA_INFO = {
  dsa: { icon: '⟨/⟩', skills: 'Complexity · arrays · trees · recursion' },
  'core-cs': { icon: '⚙', skills: 'OS · DBMS · networks · OOP' },
  development: { icon: '⌘', skills: 'Git · HTTP · JavaScript · React · Docker', fresh: true },
  debugging: { icon: '🐞', skills: 'Find the bug, fix the line' },
  ai: { icon: '✦', skills: 'LLMs · tokens · RAG · embeddings · ML', fresh: true },
  'system-design': { icon: '⛁', skills: 'Caching · queues · scaling' },
  cybersecurity: { icon: '⛨', skills: 'OWASP · auth · crypto basics' },
  'mixed-tech': { icon: '✱', skills: 'A bit of everything' },
};

// Four languages don't fit one row on a small phone ("JavaScript" gets cut), so they wrap to 2 × 2 there.
const LANGUAGE_COLUMNS = { 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-2 sm:grid-cols-4' };

export default function HomeScreen({ me, profile, arenas, screen, queue, lastQueue, onQueue, onLeaveQueue, onSignOut }) {
  const [arena, setArena] = useState(lastQueue?.arena ?? 'dsa');
  const [difficulty, setDifficulty] = useState(lastQueue?.difficulty ?? 'easy');
  // The server says which arenas its question bank can run; until it does, nothing is playable.
  const openDifficulties = (id) => arenas?.find((a) => a.id === id)?.difficulties ?? [];
  const canStart = openDifficulties(arena).includes(difficulty);
  // Languages the server has enough questions in for this arena. A picker appears only when there is a choice.
  const [languageByArena, setLanguageByArena] = useState(loadLanguages);
  const offered = arenas?.find((a) => a.id === arena)?.languages ?? [];
  const language = offered.includes(languageByArena[arena]) ? languageByArena[arena] : (offered[0] ?? null);
  const pickLanguage = (id) => {
    const next = { ...languageByArena, [arena]: id };
    setLanguageByArena(next);
    saveLanguages(next);
  };
  const [picked, setPicked] = useState(lastQueue?.characterId ?? null);
  const characterId = picked ?? profile?.characterId ?? DEFAULT_CHARACTER_ID;
  const level = profile?.level.level ?? 1;
  const searching = screen === 'queue';

  return (
    <main className="mx-auto max-w-xl px-4 pb-10 pt-5">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-display font-bold uppercase tracking-wider">
          Fire<span className="text-accent">Tech</span>
        </h1>
        <button type="button" onClick={onSignOut} className="text-xs text-muted underline hover:text-fg">
          Sign out
        </button>
      </header>

      <div className="mt-4">
        <ProfileCard me={me} profile={profile} characterId={characterId} />
      </div>

      {searching ? (
        <SearchPanel queue={queue} arena={arena} difficulty={difficulty} language={language} characterId={characterId} onCancel={onLeaveQueue} />
      ) : (
        <>
          <CharacterPicker level={level} selected={characterId} onSelect={setPicked} />

          <section className="mt-6">
            <h2 className="text-xs font-bold uppercase tracking-widest text-muted">Arena</h2>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {ARENAS.map((a) => {
                const open = openDifficulties(a.id).length > 0;
                const active = arena === a.id;
                const info = ARENA_INFO[a.id] ?? { icon: '•', skills: '' };
                return (
                  <button
                    key={a.id}
                    type="button"
                    disabled={!open}
                    onClick={() => {
                      setArena(a.id);
                      if (!openDifficulties(a.id).includes(difficulty)) setDifficulty(openDifficulties(a.id)[0]);
                    }}
                    aria-pressed={active}
                    className={`clip-corner-sm relative border-2 px-3 py-2.5 text-left ${
                      active ? 'border-accent bg-accent/10' : 'border-line bg-panel'
                    } disabled:opacity-40`}
                  >
                    {info.fresh && open && (
                      <span className="absolute right-1.5 top-1.5 bg-warn px-1 text-[9px] font-display font-bold uppercase tracking-wider text-ink">
                        New skills
                      </span>
                    )}
                    <div className="flex items-center gap-1.5 text-sm font-bold">
                      <span aria-hidden className={`font-mono ${active ? 'text-accent' : 'text-muted'}`}>
                        {info.icon}
                      </span>
                      {a.name.replace(' Arena', '')}
                    </div>
                    <div className="mt-0.5 text-[11px] leading-tight text-muted">{open ? info.skills : '🔒 Coming soon'}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {offered.length > 1 && (
            <section className="mt-6">
              <h2 className="text-xs font-bold uppercase tracking-widest text-muted">Language</h2>
              <div className={`mt-2 grid gap-2 ${LANGUAGE_COLUMNS[offered.length] ?? 'grid-cols-2 sm:grid-cols-4'}`} role="radiogroup" aria-label="Language">
                {offered.map((id) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={language === id}
                    onClick={() => pickLanguage(id)}
                    className={`clip-corner-sm border-2 py-2.5 font-mono text-sm font-bold ${language === id ? 'border-accent bg-accent/10' : 'border-line bg-panel'}`}
                  >
                    {languageName(id)}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-muted">
                Code questions come in {languageName(language)}. Concept questions are the same for everyone, and players with different
                languages can share a match.
              </p>
            </section>
          )}

          <section className="mt-6">
            <h2 className="text-xs font-bold uppercase tracking-widest text-muted">Difficulty</h2>
            <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={difficulty === d}
                  disabled={!openDifficulties(arena).includes(d)}
                  onClick={() => setDifficulty(d)}
                  className={`clip-corner-sm border-2 py-2.5 text-sm font-bold capitalize disabled:opacity-40 ${
                    difficulty === d ? 'border-accent bg-accent/10' : 'border-line bg-panel'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </section>

          <section className="clip-corner mt-6 border border-line bg-panel p-4 text-sm text-muted">
            <span className="font-bold text-fg">Battle royale · Solo.</span> 8 players drop in with 100 HP. Every wrong or late
            answer costs HP, and the zone tightens each round, so the damage grows. Last one standing wins. After the match,{' '}
            <span className="font-bold text-fg">Battle Notes</span> explain every question you faced. Ranked unlocks at level 5.
          </section>

          <button
            type="button"
            disabled={!canStart}
            onClick={() => onQueue({ arena, difficulty, characterId, ...(language ? { language } : {}) })}
            className="clip-corner mt-6 w-full bg-accent py-4 text-lg font-display font-bold uppercase tracking-wider text-ink active:scale-[0.99] disabled:opacity-40"
          >
            {arenas ? 'Find match' : 'Connecting…'}
          </button>
        </>
      )}
    </main>
  );
}

function SearchPanel({ queue, arena, difficulty, language, characterId, onCancel }) {
  const now = useNow(250);
  const elapsed = queue ? queue.elapsedMs + (now - queue.receivedAt) : 0;
  const seconds = Math.floor(elapsed / 1000);
  const backfillAt = MATCHMAKING.BACKFILL_AFTER_MS / 1000;
  const hardStartAt = MATCHMAKING.HARD_START_MS / 1000;

  return (
    <section className="clip-corner mt-8 border border-line bg-panel p-6 text-center" aria-live="polite">
      <div className="relative mx-auto grid size-28 place-items-center" aria-hidden>
        {[0, 0.6, 1.2].map((delay) => (
          <motion.span
            key={delay}
            className="absolute inset-0 border-2 border-accent"
            style={{ borderRadius: '50%' }}
            initial={{ scale: 0.6, opacity: 0.8 }}
            animate={{ scale: 1.25, opacity: 0 }}
            transition={{ repeat: Infinity, duration: 1.8, delay, ease: 'easeOut' }}
          />
        ))}
        <div className="overflow-hidden" style={{ borderRadius: '50%' }}>
          <CharacterAvatar characterId={characterId} size={80} />
        </div>
      </div>
      <h2 className="mt-5 text-xl font-display font-bold uppercase tracking-wider">Searching</h2>
      <p className="mt-1 text-sm capitalize text-muted">
        {ARENAS.find((a) => a.id === arena)?.name} · {difficulty}
        {language && <span className="normal-case"> · {languageName(language)}</span>}
      </p>
      <dl className="mt-5 grid grid-cols-3 gap-2 font-mono text-sm">
        <div>
          <dt className="text-[10px] uppercase tracking-widest text-muted">Time</dt>
          <dd className="tabular-nums">{seconds}s</dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-widest text-muted">Position</dt>
          <dd className="tabular-nums">{queue?.position ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-widest text-muted">Range</dt>
          <dd className="tabular-nums">±{queue ? Math.round(queue.searchWidth) : '—'}</dd>
        </div>
      </dl>
      <p className="mt-4 text-xs text-muted">
        Labelled bots fill empty seats after {backfillAt}s once two players are waiting, or after {hardStartAt}s if you
        are alone.
      </p>
      <button type="button" onClick={onCancel} className="clip-corner-sm mt-5 border border-line px-6 py-2 text-sm font-bold uppercase">
        Cancel
      </button>
    </section>
  );
}
