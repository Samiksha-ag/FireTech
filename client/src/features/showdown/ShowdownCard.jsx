import { useState } from 'react';
import { SHOWDOWN } from '@firetech/shared/constants';
import { useNow } from '../../lib/useNow.js';
import { localTime, showdownLine, streakText } from './showdownText.js';

export default function ShowdownCard({ status, entry, profile, onJoin, onLeave }) {
  const now = useNow(1000);
  const [showBoard, setShowBoard] = useState(false);
  if (!status) return null;
  const canJoin = status.phase === 'open' && !entry?.joined;
  const streak = streakText(profile?.showdown ?? null, status.day);
  const board = status.board;
  const boardTitle = board.day === status.day ? "Today's board" : 'Last Showdown';
  const you = entry?.result;

  return (
    <section className="clip-corner-sm mt-3 border border-accent/60 bg-accent/5 px-3 py-2.5" aria-label="Daily Showdown">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-sm font-bold uppercase tracking-wider">
            ⚡ Daily Showdown <span className="text-muted">· {localTime(status.startsAt)}</span>
          </h2>
          <p className="mt-0.5 text-xs text-muted" aria-live="polite">
            {showdownLine(status, entry, now)}
          </p>
        </div>
        {canJoin && (
          <button
            type="button"
            onClick={onJoin}
            className="clip-corner-sm shrink-0 bg-accent px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-ink"
          >
            Join
          </button>
        )}
        {status.phase === 'open' && entry?.joined && (
          <button type="button" onClick={onLeave} className="shrink-0 text-xs text-muted underline hover:text-fg">
            Leave
          </button>
        )}
      </div>
      <p className="mt-1 text-[11px] leading-tight text-muted">
        Everyone worldwide gets the same {SHOWDOWN.LOBBY_SIZE}-player battle at the same moment, with the same questions. Basics only, so anyone can win. 1.5× XP, no rating change.
      </p>
      {streak && <p className="mt-1 text-xs font-bold text-warn">{streak}</p>}

      {board.total > 0 && (
        <div className="mt-2">
          <button type="button" onClick={() => setShowBoard((v) => !v)} aria-expanded={showBoard} className="text-xs font-bold text-accent hover:underline">
            {showBoard ? '▾' : '▸'} {boardTitle} · {board.total} {board.total === 1 ? 'player' : 'players'}
            {you && you.day === board.day ? ` · you #${you.position}` : ''}
          </button>
          {showBoard && (
            <ol className="mt-1.5 space-y-0.5 text-xs">
              {board.entries.map((e) => (
                <li key={e.uid} className={`flex justify-between ${e.uid === profile?.uid ? 'font-bold text-accent' : ''}`}>
                  <span>
                    <span className="inline-block w-7 text-muted">#{e.position}</span>
                    {e.username}
                  </span>
                  <span className="font-mono">
                    {e.score} <span className="text-muted">· {e.correct}✓</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
