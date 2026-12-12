import { useState } from 'react';
import { motion } from 'framer-motion';
import { ARENAS, DIFFICULTIES, MATCHMAKING, DEFAULT_CHARACTER_ID } from '@firetech/shared/constants';
import ProfileCard from './ProfileCard.jsx';
import CharacterPicker from './CharacterPicker.jsx';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import { useNow } from '../../lib/useNow.js';

const OPEN_PHASE = 1;

export default function HomeScreen({ me, profile, screen, queue, lastQueue, onQueue, onLeaveQueue, onSignOut }) {
  const [arena, setArena] = useState(lastQueue?.arena ?? 'dsa');
  const [difficulty, setDifficulty] = useState(lastQueue?.difficulty ?? 'easy');
  const [picked, setPicked] = useState(lastQueue?.characterId ?? null);
  const characterId = picked ?? profile?.characterId ?? DEFAULT_CHARACTER_ID;
  const level = profile?.level.level ?? 1;
  const searching = screen === 'queue';

  return (
    <main className="mx-auto max-w-xl px-4 pb-10 pt-5">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-black uppercase tracking-wider">
          Fire<span className="text-accent">Tech</span>
        </h1>
        <button type="button" onClick={onSignOut} className="text-xs text-muted underline hover:text-fg">
          Switch player
        </button>
      </header>

      <div className="mt-4">
        <ProfileCard me={me} profile={profile} characterId={characterId} />
      </div>

      {searching ? (
        <SearchPanel queue={queue} arena={arena} difficulty={difficulty} characterId={characterId} onCancel={onLeaveQueue} />
      ) : (
        <>
          <CharacterPicker level={level} selected={characterId} onSelect={setPicked} />

          <section className="mt-6">
            <h2 className="text-xs font-bold uppercase tracking-widest text-muted">Arena</h2>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {ARENAS.map((a) => {
                const open = a.phase <= OPEN_PHASE;
                const active = arena === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    disabled={!open}
                    onClick={() => setArena(a.id)}
                    aria-pressed={active}
                    className={`clip-corner-sm border-2 px-3 py-3 text-left ${
                      active ? 'border-accent bg-accent/10' : 'border-line bg-panel'
                    } disabled:opacity-40`}
                  >
                    <div className="text-sm font-bold">{a.name.replace(' Arena', '')}</div>
                    <div className="text-[11px] text-muted">{open ? 'Open' : `Phase ${a.phase}`}</div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="mt-6">
            <h2 className="text-xs font-bold uppercase tracking-widest text-muted">Difficulty</h2>
            <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={difficulty === d}
                  onClick={() => setDifficulty(d)}
                  className={`clip-corner-sm border-2 py-2.5 text-sm font-bold capitalize ${
                    difficulty === d ? 'border-accent bg-accent/10' : 'border-line bg-panel'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </section>

          <section className="clip-corner mt-6 border border-line bg-panel p-4 text-sm text-muted">
            <span className="font-bold text-fg">Solo · Casual.</span> 8 players, 100 HP. Wrong or late answers cost HP,
            and the damage grows every round. Last one standing wins. Ranked unlocks at level 5.
          </section>

          <button
            type="button"
            onClick={() => onQueue({ arena, difficulty, characterId })}
            className="clip-corner mt-6 w-full bg-accent py-4 text-lg font-black uppercase tracking-wider text-ink active:scale-[0.99]"
          >
            Find match
          </button>
        </>
      )}
    </main>
  );
}

function SearchPanel({ queue, arena, difficulty, characterId, onCancel }) {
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
      <h2 className="mt-5 text-xl font-black uppercase tracking-wider">Searching</h2>
      <p className="mt-1 text-sm capitalize text-muted">
        {ARENAS.find((a) => a.id === arena)?.name} · {difficulty}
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
