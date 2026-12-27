import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { characterById, rankFor } from '@firetech/shared/constants';
import CharacterFigure from '../../components/CharacterFigure.jsx';
import { LOOK_TIERS, lookTier } from '../../components/characterLook.js';
import { StageBackdrop, Platform } from '../home/LobbyStage.jsx';
import RankBadge from '../../components/RankBadge.jsx';
import { RelationButton } from '../friends/FriendsPanel.jsx';
import ReportButton from '../../components/ReportButton.jsx';
import BlockButton from '../../components/BlockButton.jsx';
import { relationIn } from '../../realtime/matchReducer.js';

/** Another player's public profile, from the leaderboard, the friends list or a UID search. */
export default function ProfileModal({ view, me, friends, blocked = [], reported = [], actions }) {
  useEffect(() => {
    if (!view) return undefined;
    const onKey = (e) => e.key === 'Escape' && actions.closeProfile();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, actions]);

  const p = view?.player;
  const c = p ? characterById(p.characterId) : null;
  const winRate = p?.matchesPlayed ? Math.round((p.wins / p.matchesPlayed) * 100) : 0;
  const isBlocked = Boolean(p && blocked.some((b) => b.uid === p.uid));

  return (
    <AnimatePresence>
      {view && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button type="button" aria-label="Close profile" className="absolute inset-0 bg-ink/75" onClick={actions.closeProfile} />
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label="Player profile"
            initial={{ scale: 0.95, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            className="clip-corner relative max-h-[92vh] w-full max-w-md overflow-y-auto border border-line bg-panel"
            style={c ? { background: `linear-gradient(160deg, ${c.secondary}66, transparent 50%), var(--color-panel)` } : undefined}
          >
            <button type="button" onClick={actions.closeProfile} className="absolute right-2 top-1 z-10 px-2 text-xl text-muted hover:text-fg" aria-label="Close profile">
              ×
            </button>
            {view.pending ? (
              <p className="p-8 text-center text-sm text-muted">Loading…</p>
            ) : !p ? (
              <p className="p-8 text-center text-sm text-muted">That player could not be found.</p>
            ) : (
              <div>
                <div className="relative h-60 overflow-hidden border-b border-line" style={{ background: 'linear-gradient(180deg, #1a1512 0%, #0a0a0c 100%)' }}>
                  <StageBackdrop hue={c.primary} calm />
                  <div className="absolute bottom-[10%] left-1/2 flex h-[82%] -translate-x-1/2 flex-col items-center justify-end">
                    <CharacterFigure characterId={p.characterId} level={p.level} outfit={p.outfit} className="h-full w-auto" />
                    <Platform hue={c.primary} calm />
                  </div>
                  <div className="absolute left-3 top-3">
                    <h2 className="font-display text-2xl font-bold uppercase leading-tight tracking-wide">{p.username}</h2>
                    <div className="font-mono text-[11px] text-muted">UID {p.uid}</div>
                    <div className="mt-0.5 text-xs" style={{ color: c.primary }}>
                      {c.name}
                    </div>
                  </div>
                </div>
              <div className="p-5 pt-4">
                <div className="grid grid-cols-2 gap-2">
                  <div className="clip-corner-sm border border-accent/50 bg-accent/5 px-3 py-2">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-muted">Level</div>
                    <div className="font-display text-3xl font-bold leading-none text-accent">{p.level}</div>
                    <div className="mt-1 text-[11px] text-muted">{lookTier(p.level) ? `${LOOK_TIERS[lookTier(p.level) - 1].name} look` : 'Rookie look'}</div>
                  </div>
                  <div className="clip-corner-sm flex items-center gap-2 border border-warn/50 bg-warn/5 px-3 py-2">
                    <RankBadge rating={p.rating} size={44} />
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-widest text-muted">Rank</div>
                      <div className="truncate font-display text-lg font-bold uppercase leading-tight">{rankFor(p.rating).label}</div>
                      <div className="font-mono text-[11px] text-muted">{p.rating} rating</div>
                    </div>
                  </div>
                </div>
                {p.authored > 0 && (
                  <p className="clip-corner-sm mt-3 inline-block border border-warn/60 bg-warn/10 px-2 py-0.5 text-xs font-bold text-warn">
                    ✍ Author · {p.authored} {p.authored === 1 ? 'question' : 'questions'} in the game
                  </p>
                )}
                <dl className="mt-4 grid grid-cols-4 gap-2 text-center">
                  {[
                    ['Matches', p.matchesPlayed],
                    ['Wins', p.wins],
                    ['Win rate', `${winRate}%`],
                    ['XP', p.xp],
                  ].map(([label, value]) => (
                    <div key={label} className="clip-corner-sm border border-line bg-panel-2 py-2">
                      <dt className="text-[9px] font-bold uppercase tracking-widest text-muted">{label}</dt>
                      <dd className="font-mono text-sm font-bold tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-4 flex items-center justify-between gap-2">
                  {p.uid !== me.uid ? (
                    <span className="flex flex-wrap items-center gap-1">
                      <ReportButton player={p} reported={reported.includes(p.uid)} onReport={(reason) => actions.reportPlayer(p.uid, reason)} />
                      <BlockButton
                        player={p}
                        blocked={isBlocked}
                        onBlock={() => actions.blockPlayer(p.uid)}
                        onUnblock={() => actions.unblockPlayer(p.uid)}
                      />
                    </span>
                  ) : (
                    <span />
                  )}
                  <RelationButton player={{ ...p, relation: isBlocked ? 'blocked' : relationIn(friends, p.uid, me.uid) }} actions={actions} />
                </div>
              </div>
              </div>
            )}
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
