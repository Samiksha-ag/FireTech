import { motion } from 'framer-motion';
import CharacterAvatar from './CharacterAvatar.jsx';
import RankBadge from './RankBadge.jsx';
import HPBar from './HPBar.jsx';

/** Presence: character, rank, HP, and whether they've answered — never what they answered. */
export default function PlayerTile({ player, isMe, ally = false, revealDelay = 0 }) {
  const out = !player.alive;
  return (
    <motion.div
      layout
      animate={{ opacity: out ? 0.4 : 1, filter: out ? 'grayscale(1)' : 'grayscale(0)' }}
      transition={{ duration: 0.4, delay: out ? revealDelay + 0.6 : 0 }}
      className={`clip-corner-sm min-w-0 border bg-panel py-1 pl-1 pr-2 ${isMe ? 'border-accent/70' : ally ? 'border-success/70' : 'border-line'}`}
    >
      <div className="flex items-center gap-1.5">
        <CharacterAvatar characterId={player.characterId} size={30} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <span className="min-w-0 flex-1 truncate text-xs font-semibold">
              {player.username}
              {isMe && <span className="text-accent"> (you)</span>}
            </span>
            {ally && <span className="bg-success px-1 text-[9px] font-bold uppercase text-ink">ally</span>}
            {player.isBot && <span className="border border-line px-1 text-[9px] font-bold uppercase text-muted">bot</span>}
            {!player.connected && !out && (
              <span className="text-[11px] text-warn" title="Reconnecting">
                ⚠<span className="sr-only">disconnected</span>
              </span>
            )}
            {player.answered && !out && (
              <span className="text-[11px] text-accent" title="Answered">
                ●<span className="sr-only">answered</span>
              </span>
            )}
            {out && player.placement != null && <span className="font-mono text-[10px] font-bold text-muted">#{player.placement}</span>}
          </div>
          <div className="mt-1 flex items-center gap-1">
            {player.rating != null && <RankBadge rating={player.rating} size={14} />}
            <HPBar hp={player.hp} own={isMe} delay={revealDelay} thin />
            <span className="w-6 text-right font-mono text-[10px] tabular-nums text-muted">{player.hp}</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
