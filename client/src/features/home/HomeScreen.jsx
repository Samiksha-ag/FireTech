import { useState } from 'react';
import { motion } from 'framer-motion';
import { ARENAS, DIFFICULTIES, MATCHMAKING } from '@firetech/shared/constants';
import { useNow } from '../../lib/useNow.js';

const OPEN_PHASE = 1;

export default function HomeScreen({ me, screen, queue, lastQueue, onQueue, onLeaveQueue, onSignOut }) {
  const [arena, setArena] = useState(lastQueue?.arena ?? 'dsa');
  const [difficulty, setDifficulty] = useState(lastQueue?.difficulty ?? 'easy');
  const searching = screen === 'queue';

  return (
    <main className="mx-auto max-w-xl px-4 pb-10 pt-5">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-black uppercase tracking-wider">
          Fire<span className="text-accent">Tech</span>
        </h1>
        <div className="text-right">
          <div className="text-sm font-semibold">{me.username}</div>
          <div className="font-mono text-[11px] text-muted">
            UID {me.uid} ·{' '}
            <button type="button" onClick={onSignOut} className="underline hover:text-fg">
              switch
            </button>
          </div>
        </div>
      </header>

      {searching ? (
        <SearchPanel queue={queue} arena={arena} difficulty={difficulty} onCancel={onLeaveQueue} />
      ) : (
        <>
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
            onClick={() => onQueue({ arena, difficulty })}
            className="clip-corner mt-6 w-full bg-accent py-4 text-lg font-black uppercase tracking-wider text-ink active:scale-[0.99]"
          >
            Find match
          </button>
        </>
      )}
    </main>
  );
}

function SearchPanel({ queue, arena, difficulty, onCancel }) {
  const now = useNow(250);
  const elapsed = queue ? queue.elapsedMs + (now - queue.receivedAt) : 0;
  const seconds = Math.floor(elapsed / 1000);
  const backfillAt = MATCHMAKING.BACKFILL_AFTER_MS / 1000;
  const hardStartAt = MATCHMAKING.HARD_START_MS / 1000;

  return (
    <section className="clip-corner mt-8 border border-line bg-panel p-6 text-center" aria-live="polite">
      <motion.div
        className="mx-auto size-16 border-4 border-line border-t-accent"
        style={{ borderRadius: '50%' }}
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
        aria-hidden
      />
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
