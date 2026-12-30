import { motion, useReducedMotion } from 'framer-motion';
import { characterById, itemById } from '@firetech/shared/constants';
import CharacterFigure from '../../components/CharacterFigure.jsx';
import { mvpEmote, mvpStats } from './mvpText.js';

/**
 * The match MVP: the best performance of the match, on the result screen for
 * everyone. Their character plays their equipped emote (a victory pose if they
 * have none), with the numbers that earned it.
 */
export default function MvpCard({ mvp, me, className = 'mt-3' }) {
  const reduce = useReducedMotion();
  const c = characterById(mvp.characterId);
  const mine = mvp.uid === me.uid;
  const emote = mvpEmote(mvp.outfit);
  const emoteName = mvp.outfit?.emote ? itemById(mvp.outfit.emote)?.name : null;

  return (
    <motion.section
      aria-label="Match MVP"
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.45, type: 'spring', stiffness: 220, damping: 22 }}
      className={`clip-corner relative flex items-center gap-3 overflow-hidden border-2 border-accent px-3 py-2 ${className}`}
      style={{ background: `radial-gradient(circle at 18% 60%, ${c.primary}55, transparent 55%), linear-gradient(100deg, #2a1a0c, #17171c 70%)` }}
    >
      <div className="relative h-44 w-24 shrink-0">
        <CharacterFigure characterId={c.id} level={0} outfit={mvp.outfit} emote={emote} emoteLoop height={176} idle={false} className="h-full w-auto" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="inline-block bg-accent px-1.5 font-display text-xs font-bold uppercase tracking-[0.3em] text-ink">★ MVP</p>
        <h2 className="mt-1 truncate font-display text-2xl font-bold uppercase leading-tight tracking-wide" style={{ color: mine ? c.primary : undefined }}>
          {mvp.username}
          {mvp.isBot && <span className="ml-2 align-middle border border-line px-1 text-[10px] uppercase text-muted">bot</span>}
        </h2>
        <p className="text-[11px] text-fg/75">{mine ? 'That’s you! The best game of the match.' : `${c.name} · the best game of the match`}</p>
        <dl className="mt-1.5 grid grid-cols-3 gap-1 text-center">
          {mvpStats(mvp).map((s) => (
            <div key={s.label} className="border border-line bg-ink/60 px-1 py-0.5">
              <dt className="text-[9px] font-bold uppercase tracking-wider text-muted">{s.label}</dt>
              <dd className="font-mono text-sm font-bold tabular-nums text-accent">{s.value}</dd>
            </div>
          ))}
        </dl>
        {emoteName && <p className="mt-1 truncate text-[10px] text-muted">Emote: {emoteName}</p>}
      </div>
    </motion.section>
  );
}
