import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { characterById, rankFor, LEADERBOARD_SIZE } from '@firetech/shared/constants';
import GameScreen from '../../components/GameScreen.jsx';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import CharacterFigure from '../../components/CharacterFigure.jsx';
import RankBadge from '../../components/RankBadge.jsx';
import { Platform } from '../home/LobbyStage.jsx';

// Who you are compared with: your friends, or every registered player (top 100, plus your own position).
const SCOPES = [
  { id: 'friends', label: 'Friends' },
  { id: 'region', label: 'Region' },
];

const BOARDS = [
  { id: 'level', label: 'Level', icon: '⬆', hint: 'Most XP earned. Every match counts.' },
  { id: 'rank', label: 'Rank', icon: '🏆', hint: 'Highest rating from ranked matches (unlocks at LV 5).' },
];

// The podium: gold, silver and bronze rows; everyone else on purple.
const MEDALS = {
  1: { hue: '#ffb400', row: 'linear-gradient(90deg, #ffb40055, #ffb40022 40%, #17171c 85%)' },
  2: { hue: '#d6dbe4', row: 'linear-gradient(90deg, #d6dbe450, #d6dbe418 40%, #17171c 85%)' },
  3: { hue: '#e0925a', row: 'linear-gradient(90deg, #e0925a55, #e0925a18 40%, #17171c 85%)' },
};

export default function LeaderboardScreen({ me, profile = null, leaderboards, onLoad, onOpenProfile, onBack }) {
  const [board, setBoard] = useState('level');
  const [scope, setScope] = useState('region');
  const data = leaderboards[`${scope}:${board}`];
  const characterId = profile?.characterId;
  const outside = scope === 'region' && data?.you && data.you.position > LEADERBOARD_SIZE;

  useEffect(() => {
    onLoad(board, scope);
  }, [board, scope, onLoad]);

  const aside = characterId ? (
    <div className="absolute inset-0 flex flex-col items-center justify-end pb-[10%]">
      <div className="relative h-[78%]">
        <CharacterFigure characterId={characterId} level={profile.level.level} outfit={profile.outfit} className="h-full w-auto drop-shadow-[0_10px_24px_rgba(0,0,0,0.7)]" />
        <Platform hue={characterById(characterId).primary} />
      </div>
      <div className="mt-6 flex items-center gap-2">
        <RankBadge rating={profile.rating} size={30} />
        <span className="font-display text-sm font-bold uppercase tracking-wider">{profile.rank.label}</span>
      </div>
    </div>
  ) : null;

  return (
    <GameScreen
      title="Leaderboard"
      icon="🏆"
      me={me}
      profile={profile}
      onClose={onBack}
      tabs={BOARDS}
      tab={board}
      onTab={setBoard}
      aside={aside}
      scroll={false}
      bodyClassName="flex flex-col"
    >
      <div className="mb-1.5 flex shrink-0 items-center gap-2 lg:mb-2.5">
        <div className="flex border border-line bg-ink/80 p-0.5" role="tablist" aria-label="Compare with">
          {SCOPES.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={scope === s.id}
              onClick={() => setScope(s.id)}
              className={`px-4 py-1 font-display text-xs font-bold uppercase tracking-wider lg:px-8 lg:py-1.5 lg:text-base ${scope === s.id ? 'bg-fg text-ink' : 'text-fg/80 hover:text-fg'}`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <p className="min-w-0 truncate text-[10px] text-muted lg:text-xs">{scope === 'friends' ? 'You and your friends' : `Top ${LEADERBOARD_SIZE} of all players${outside ? ` · you are #${data.you.position}` : ''}`}</p>
      </div>

      <div className="clip-corner flex min-h-0 flex-1 flex-col border border-line bg-ink/60">
        <div className="grid shrink-0 grid-cols-[64px_minmax(0,1fr)_96px] items-center gap-2 border-b border-line px-2 py-1.5 font-display text-[11px] font-bold uppercase tracking-widest text-muted lg:grid-cols-[110px_minmax(0,1fr)_150px] lg:px-4 lg:text-sm">
          <span className="text-center">Rank</span>
          <span className="text-center">Name</span>
          <span className="text-center">{board === 'level' ? 'Level' : 'Rating'}</span>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-1.5 lg:p-2.5" role="tabpanel">
          {!data ? (
            <p className="p-4 text-sm text-muted">Loading…</p>
          ) : data.entries.length === 0 ? (
            <p className="p-4 text-sm text-muted">{scope === 'friends' ? 'None of your friends are on this board yet. Add friends from the lobby to compare.' : 'Nobody here yet. Play ranked matches to be the first.'}</p>
          ) : (
            <ol className="space-y-1.5 lg:space-y-2">
              {data.entries.map((e, i) => (
                <Row key={e.uid} entry={e} board={board} mine={e.uid === me.uid} index={i} onOpen={onOpenProfile} />
              ))}
            </ol>
          )}
        </div>

        {/* you, pinned at the bottom */}
        <div className="shrink-0 border-t-2 border-accent/50 bg-panel-2/90 p-1.5 lg:p-2.5">
          {data?.you ? (
            <>
              <ol>
                <Row entry={data.you} board={board} mine onOpen={onOpenProfile} />
              </ol>
            </>
          ) : (
            <p className="px-2 py-2 text-center text-xs text-muted lg:text-sm">
              {data ? (board === 'rank' ? 'Play a ranked match (LV 5+) to join this board.' : 'Play a match to join this board.') : BOARDS.find((b) => b.id === board).hint}
            </p>
          )}
        </div>
      </div>
    </GameScreen>
  );
}

function Row({ entry, board, mine, index = 0, onOpen }) {
  const medal = MEDALS[entry.position];
  const c = characterById(entry.characterId);
  const calm = useReducedMotion();
  return (
    <motion.li initial={calm ? false : { opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(index, 12) * 0.03 }}>
      <button
        type="button"
        onClick={() => onOpen(entry.uid)}
        className="clip-corner-sm grid w-full grid-cols-[64px_minmax(0,1fr)_96px] items-center gap-2 border px-2 py-1.5 text-left lg:grid-cols-[110px_minmax(0,1fr)_150px] lg:px-4 lg:py-2.5"
        style={{
          background: medal?.row ?? (mine ? 'linear-gradient(90deg, #ffb40026, #17171c 70%)' : '#17171ce6'),
          borderColor: medal ? `${medal.hue}aa` : mine ? '#ffb400' : '#34302c',
        }}
      >
        <span className="flex justify-center">
          <PositionBadge position={entry.position} hue={medal?.hue} />
        </span>

        {/* the nameplate, in the player's character colours */}
        <span className="clip-corner-sm flex min-w-0 items-center gap-2 py-0.5 pl-0.5 pr-2" style={{ background: `linear-gradient(100deg, ${c.secondary}, ${c.primary}55 60%, transparent)` }}>
          <span className="shrink-0 overflow-hidden border" style={{ borderColor: c.primary }}>
            <CharacterAvatar characterId={entry.characterId} size={34} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-sm font-bold uppercase tracking-wide lg:text-base">
              {entry.username}
              {mine && <span className="ml-1 text-accent">(you)</span>}
            </span>
            <span className="hidden text-[10px] text-fg/70 sm:block">{rankFor(entry.rating).label}</span>
          </span>
          <RankBadge rating={entry.rating} size={24} />
        </span>

        <span className="flex items-center justify-center gap-1.5 font-mono text-base font-black tabular-nums lg:text-xl">
          <span className="grid size-5 place-items-center rounded-full bg-accent text-[11px] text-ink lg:size-6">★</span>
          {board === 'level' ? entry.level : entry.rating}
          {board === 'level' && <span className="hidden text-[10px] font-normal text-muted xl:inline">{entry.xp} XP</span>}
        </span>
      </button>
    </motion.li>
  );
}

/** A winged badge with the position: gold, silver, bronze for the podium. */
function PositionBadge({ position, hue }) {
  const color = hue ?? '#b06cff';
  return (
    <svg viewBox="0 0 64 40" className="h-8 w-auto lg:h-11" aria-label={`Position ${position}`}>
      <path d="M8 12 L22 16 L20 22 L4 18 Z M10 22 L22 24 L20 29 L7 27 Z" fill={color} opacity={hue ? 0.95 : 0.55} />
      <path d="M56 12 L42 16 L44 22 L60 18 Z M54 22 L42 24 L44 29 L57 27 Z" fill={color} opacity={hue ? 0.95 : 0.55} />
      <path d="M32 3 L44 9 L44 26 L32 37 L20 26 L20 9 Z" fill="#0d0d10" stroke={color} strokeWidth="2.5" />
      <text x="32" y="26" textAnchor="middle" fontFamily="Rajdhani, sans-serif" fontWeight="700" fontSize={position > 9999 ? 8 : position > 999 ? 9.5 : position > 99 ? 11 : 16} fill={hue ? color : '#f5f1ea'}>
        {position}
      </text>
    </svg>
  );
}
