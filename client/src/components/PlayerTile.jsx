import { motion } from 'framer-motion';
import HPBar from './HPBar.jsx';

/** Presence: avatar, HP, and whether they've answered — never what they answered. */
export default function PlayerTile({ player, isMe, revealDelay = 0 }) {
  const out = !player.alive;
  return (
    <motion.div
      layout
      animate={{ opacity: out ? 0.4 : 1, filter: out ? 'grayscale(1)' : 'grayscale(0)' }}
      transition={{ duration: 0.4, delay: out ? revealDelay + 0.6 : 0 }}
      className={`clip-corner-sm min-w-0 border bg-panel px-2 py-1.5 ${isMe ? 'border-accent/70' : 'border-line'}`}
    >
      <div className="flex items-center gap-1.5">
        <span
          aria-hidden
          className={`grid size-6 shrink-0 place-items-center text-[11px] font-black uppercase ${isMe ? 'bg-accent text-ink' : 'bg-panel-2 text-muted'}`}
        >
          {player.isBot ? '⚙' : player.username.slice(0, 2)}
        </span>
        <span className="min-w-0 flex-1 truncate text-xs font-semibold">
          {player.username}
          {isMe && <span className="text-accent"> (you)</span>}
        </span>
        <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide">
          {player.isBot && <span className="border border-line px-1 text-muted">bot</span>}
          {!player.connected && !out && (
            <span className="text-warn" title="Reconnecting">
              ⚠<span className="sr-only">disconnected</span>
            </span>
          )}
          {player.answered && !out && (
            <span className="text-accent" title="Answered">
              ●<span className="sr-only">answered</span>
            </span>
          )}
          {out && <span className="text-muted">#{player.placement}</span>}
        </span>
      </div>
      <div className="mt-1.5 flex items-center gap-1.5">
        <HPBar hp={player.hp} own={isMe} delay={revealDelay} thin />
        <span className="w-7 text-right font-mono text-[11px] tabular-nums text-muted">{player.hp}</span>
      </div>
    </motion.div>
  );
}
