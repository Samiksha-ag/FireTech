import { useEffect, useId, useState } from 'react';
import { motion } from 'framer-motion';
import { rankFor } from '@firetech/shared/constants';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import RankBadge from '../../components/RankBadge.jsx';

const BOARDS = [
  { id: 'level', label: 'Level', hint: 'Most XP earned. Every match counts.' },
  { id: 'rank', label: 'Rank', hint: 'Highest rating from ranked matches (unlocks at LV 5).' },
];

const MEDAL = { 1: 'text-warn', 2: 'text-fg', 3: 'text-[#e7a978]' };

export default function LeaderboardScreen({ me, leaderboards, onLoad, onOpenProfile, onBack }) {
  const [board, setBoard] = useState('level');
  const underline = useId();
  const data = leaderboards[board];

  useEffect(() => {
    onLoad(board);
  }, [board, onLoad]);

  const youListed = data?.you && data.entries.some((e) => e.uid === data.you.uid);

  return (
    <main className="mx-auto max-w-xl px-4 lg:max-w-3xl pb-24 pt-5 xl:pb-10">
      <header className="flex items-center gap-3">
        <button type="button" onClick={onBack} className="clip-corner-sm border border-line px-3 py-1 text-sm font-bold uppercase" aria-label="Back to home">
          ← Back
        </button>
        <h1 className="font-display text-2xl font-bold uppercase tracking-wider">
          Leader<span className="text-accent">board</span>
        </h1>
      </header>

      <div className="mt-4 grid grid-cols-2 border-b border-line" role="tablist" aria-label="Leaderboards">
        {BOARDS.map((b) => (
          <button
            key={b.id}
            type="button"
            role="tab"
            aria-selected={board === b.id}
            onClick={() => setBoard(b.id)}
            className={`relative py-2.5 font-display text-sm font-bold uppercase tracking-widest ${board === b.id ? 'text-accent' : 'text-muted hover:text-fg'}`}
          >
            {b.label}
            {board === b.id && <motion.span layoutId={underline} className="absolute inset-x-6 bottom-0 h-0.5 bg-accent" />}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">{BOARDS.find((b) => b.id === board).hint}</p>

      {!data ? (
        <p className="mt-6 text-sm text-muted">Loading…</p>
      ) : data.entries.length === 0 ? (
        <p className="mt-6 text-sm text-muted">Nobody here yet. Play ranked matches to be the first.</p>
      ) : (
        <ol className="mt-3 space-y-1.5" role="tabpanel">
          {data.entries.map((e) => (
            <Row key={e.uid} entry={e} board={board} mine={e.uid === me.uid} onOpen={onOpenProfile} />
          ))}
        </ol>
      )}

      {data && !youListed && (
        <div className="mt-4">
          <h2 className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-muted">You</h2>
          {data.you ? (
            <ol>
              <Row entry={data.you} board={board} mine onOpen={onOpenProfile} />
            </ol>
          ) : (
            <p className="text-sm text-muted">You are not on this board yet. Play a ranked match to get a rank.</p>
          )}
        </div>
      )}
    </main>
  );
}

function Row({ entry, board, mine, onOpen }) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(entry.uid)}
        className={`clip-corner-sm flex w-full items-center gap-3 border px-3 py-1.5 text-left ${mine ? 'border-accent bg-accent/10' : 'border-line bg-panel hover:border-muted'}`}
      >
        <span className={`w-9 font-mono text-sm font-bold tabular-nums ${MEDAL[entry.position] ?? 'text-muted'}`}>#{entry.position}</span>
        <span className="overflow-hidden border border-line">
          <CharacterAvatar characterId={entry.characterId} size={34} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{entry.username}</span>
          <span className="flex items-center gap-1 text-[11px] text-muted">
            <RankBadge rating={entry.rating} size={13} /> {rankFor(entry.rating).label}
          </span>
        </span>
        <span className="text-right font-mono text-sm tabular-nums">
          {board === 'level' ? (
            <>
              <span className="font-bold text-accent">LV {entry.level}</span>
              <span className="block text-[10px] text-muted">{entry.xp} XP</span>
            </>
          ) : (
            <span className="font-bold text-warn">{entry.rating}</span>
          )}
        </span>
      </button>
    </li>
  );
}
