// Review (was Battle Notes): every question from your past matches, with your answer,
// the right one and why. Built for revision: misses first, and the topics you
// keep missing across every match loaded so far.
import { useEffect, useState } from 'react';
import { ARENAS } from '@firetech/shared/constants';
import GameScreen, { SegmentTabs } from '../../components/GameScreen.jsx';
import BattleNotes from '../results/BattleNotes.jsx';
import { arenaLook } from '../modes/arenaLook.js';
import { topicName } from '../../lib/topicName.js';

const arenaName = (id) => ARENAS.find((a) => a.id === id)?.name.replace(' Arena', '') ?? id;
const MODE_NAMES = { solo: 'Solo', duo: 'Duo', squad: 'Squad' };
const when = (ms) => new Date(ms).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const pretty = topicName;

/** Topics by how often you missed them, most first. */
export function weakTopics(matches, limit = 8) {
  const missed = new Map();
  for (const m of matches) for (const n of m.notes) if (!n.correct && n.topic) missed.set(n.topic, (missed.get(n.topic) ?? 0) + 1);
  return [...missed.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit);
}

export default function NotesScreen({ me = null, profile = null, saved, onLoad, onBack, onRetry = null }) {
  const [view, setView] = useState('all'); // all | mistakes
  useEffect(() => {
    onLoad(null); // the newest page, every time: you may have just played
  }, [onLoad]);

  const matches = saved?.matches ?? [];
  const weak = weakTopics(matches);
  const total = matches.reduce((n, m) => n + m.notes.length, 0);
  const right = matches.reduce((n, m) => n + m.notes.filter((x) => x.correct).length, 0);
  const missed = total - right;
  const pct = total ? Math.round((100 * right) / total) : 0;

  return (
    <GameScreen title="Review" icon="🔁" me={me} profile={profile} onClose={onBack}>
      {!saved || (saved.pending && !matches.length) ? (
        <p className="p-3 text-sm text-muted">Loading…</p>
      ) : !matches.length ? (
        <div className="clip-corner relative mx-auto mt-4 max-w-xl overflow-hidden border border-accent/40 p-5 text-center lg:mt-10 lg:p-8" style={{ background: 'radial-gradient(ellipse 80% 70% at 50% 120%, #ff5a1f40, transparent 70%), linear-gradient(160deg, #ffb4001f, #121216 60%)' }}>
          <div aria-hidden className="text-5xl lg:text-6xl" style={{ filter: 'drop-shadow(0 0 16px #ffb400)' }}>
            🔁
          </div>
          <h2 className="mt-2 font-display text-xl font-bold uppercase tracking-wider lg:text-2xl">Nothing to review yet</h2>
          <p className="mt-1 text-sm text-fg/75">Every question you answer in a match lands here, with the right answer and why. Play a match, then come back to revise.</p>
        </div>
      ) : (
        <div className="space-y-3 lg:space-y-4">
          {/* how you are doing, and what to revise */}
          <section
            aria-label="Your notes"
            className="clip-corner relative overflow-hidden border border-accent/40 p-3 lg:p-5"
            style={{ background: 'radial-gradient(ellipse 70% 90% at 100% 0%, #ff5a1f33, transparent 70%), linear-gradient(110deg, #ffb4001a, #15151bf0 50%, #0d0d10f5)' }}
          >
            <div className="flex flex-wrap items-center gap-3 lg:gap-6">
              <Ring pct={pct} />
              <div className="grid min-w-0 flex-1 grid-cols-3 gap-1.5 lg:max-w-md lg:gap-2">
                <Stat label="Matches" value={matches.length} tone="text-white" />
                <Stat label="Right" value={right} tone="text-success" />
                <Stat label="Missed" value={missed} tone="text-danger" />
              </div>
              <div className="flex shrink-0 flex-col gap-1.5 lg:ml-auto">
                <SegmentTabs
                  label="Show"
                  value={view}
                  onChange={setView}
                  items={[
                    { id: 'all', label: 'All', hue: '#ffb400' },
                    { id: 'mistakes', label: `Mistakes · ${missed}`, hue: '#f87171' },
                  ]}
                />
                {onRetry && missed > 0 && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="clip-corner-sm px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-ink hover:brightness-110 lg:text-sm"
                    style={{ background: 'linear-gradient(100deg, #ff5a1f, #ffb400)' }}
                  >
                    🔁 Retry my mistakes
                  </button>
                )}
              </div>
            </div>
            {weak.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 font-display text-[11px] font-bold uppercase tracking-widest text-danger lg:text-xs">🔥 Revise</span>
                {weak.map(([topic, n]) => (
                  <span key={topic} className="clip-corner-sm border border-danger/50 bg-danger/15 px-2 py-0.5 text-[11px] capitalize text-fg lg:text-xs">
                    {pretty(topic)} <b className="font-mono text-danger">×{n}</b>
                  </span>
                ))}
              </div>
            )}
            {onRetry && missed > 0 && <p className="mt-2 text-[11px] text-muted">Retry plays only the questions you missed: no timer, no XP.</p>}
          </section>

          {matches.map((m) => {
            const notes = view === 'mistakes' ? m.notes.filter((n) => !n.correct) : m.notes;
            if (!notes.length) return null;
            return <MatchCard key={m.matchId} match={m} notes={notes} />;
          })}

          {view === 'mistakes' && missed === 0 && <p className="text-center text-sm text-success">No mistakes in these matches. 🔥</p>}

          {saved.next && (
            <button
              type="button"
              disabled={saved.pending}
              onClick={() => onLoad(saved.next)}
              className="clip-corner-sm w-full border border-line bg-ink/70 py-2.5 font-display text-sm font-bold uppercase tracking-wider hover:border-accent disabled:opacity-40"
            >
              {saved.pending ? 'Loading…' : 'Older matches ▾'}
            </button>
          )}
        </div>
      )}
    </GameScreen>
  );
}

/** Your accuracy as a ring in fire colours. */
function Ring({ pct }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-[72px] shrink-0 lg:size-24" role="img" aria-label={`${pct}% right`}>
      <svg viewBox="0 0 72 72" className="size-full -rotate-90">
        <defs>
          <linearGradient id="notes-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ff5a1f" />
            <stop offset="100%" stopColor="#ffb400" />
          </linearGradient>
        </defs>
        <circle cx="36" cy="36" r={r} fill="none" stroke="#ffffff1a" strokeWidth="7" />
        <circle cx="36" cy="36" r={r} fill="none" stroke="url(#notes-ring)" strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-center leading-none">
        <span>
          <span className="block font-display text-xl font-bold text-white lg:text-3xl">{pct}%</span>
          <span className="text-[9px] uppercase tracking-widest text-muted lg:text-[10px]">right</span>
        </span>
      </span>
    </div>
  );
}

function Stat({ label, value, tone }) {
  return (
    <div className="clip-corner-sm border border-line bg-ink/60 px-2 py-1.5 text-center">
      <div className={`font-display text-xl font-bold leading-none lg:text-3xl ${tone}`}>{value}</div>
      <div className="mt-0.5 text-[10px] uppercase tracking-widest text-muted lg:text-[11px]">{label}</div>
    </div>
  );
}

/** One past match: its arena (in that arena's colours), mode, time and score, then its questions. */
function MatchCard({ match, notes }) {
  const look = arenaLook(match.arena);
  const right = match.notes.filter((n) => n.correct).length;
  const pct = Math.round((100 * right) / match.notes.length);
  return (
    <section className="clip-corner overflow-hidden border" style={{ borderColor: `${look.hue}55`, background: '#121216e6' }} aria-label={`${arenaName(match.arena)} match`}>
      <header className="relative flex items-center gap-2.5 px-3 py-2 lg:gap-3 lg:px-4 lg:py-2.5" style={{ background: `linear-gradient(100deg, ${look.from}cc, ${look.to}aa 55%, transparent)` }}>
        <span aria-hidden className="grid size-9 shrink-0 place-items-center border-2 bg-ink/60 font-display text-lg lg:size-11 lg:text-xl" style={{ borderColor: look.hue, color: look.hue }}>
          {look.icon}
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <h3 className="truncate font-display text-base font-bold uppercase tracking-wider text-white lg:text-lg">{arenaName(match.arena)}</h3>
          <p className="truncate text-[11px] text-fg/75 lg:text-xs">
            <span className="font-bold uppercase" style={{ color: look.hue }}>
              {MODE_NAMES[match.mode] ?? match.mode}
            </span>{' '}
            · {when(match.endedAt)}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-display text-lg font-bold leading-none text-white lg:text-2xl">
            <span className="text-success">{right}</span>
            <span className="text-fg/50">/{match.notes.length}</span>
          </div>
          <div className="mt-1 h-1 w-16 bg-ink/80 lg:w-24">
            <div className="h-full" style={{ width: `${pct}%`, background: `linear-gradient(90deg, #ff5a1f, ${look.hue})` }} />
          </div>
        </div>
      </header>
      <div className="p-2 lg:p-3">
        <BattleNotes notes={notes} summary={false} title={null} />
      </div>
    </section>
  );
}
