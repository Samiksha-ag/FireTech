import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { characterById, rankFor, itemById, legendCount } from '@firetech/shared/constants';
import TurntableFigure from '../../components/TurntableFigure.jsx';
import ItemIcon from '../../components/outfit/ItemIcon.jsx';
import { LOOK_TIERS, lookTier } from '../../components/characterLook.js';
import { StageBackdrop, Platform } from '../home/LobbyStage.jsx';
import RankBadge from '../../components/RankBadge.jsx';
import { RelationButton, inviteState } from '../friends/FriendsPanel.jsx';
import ReportButton from '../../components/ReportButton.jsx';
import BlockButton from '../../components/BlockButton.jsx';
import { relationIn } from '../../realtime/matchReducer.js';
import { RARITY_LOOK } from '../store/storeText.js';
import { badgesOf, statsOf, statusOf } from './profileText.js';

/**
 * A player's profile card, from the leaderboard, the friends list, a UID
 * search or your own chip in the lobby: their character in their outfit on the
 * left (drag to turn it), and on the right who they are, their badges, stats
 * and the rarest pieces they own. Add or invite them from here.
 */
export default function ProfileModal({ view, me, friends, blocked = [], reported = [], party = null, room = 1, actions, onGo = null }) {
  useEffect(() => {
    if (!view) return undefined;
    const onKey = (e) => e.key === 'Escape' && actions.closeProfile();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, actions]);

  const p = view?.player;
  const c = p ? characterById(p.characterId) : null;

  return (
    <AnimatePresence>
      {view && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center p-2 lg:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button type="button" aria-label="Close profile" className="absolute inset-0 bg-ink/80" onClick={actions.closeProfile} />
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label="Player profile"
            initial={{ scale: 0.96, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            className="clip-corner relative flex h-[min(94dvh,600px)] w-full max-w-4xl lg:h-[520px] overflow-hidden border border-line bg-panel portrait:h-[min(92dvh,760px)] portrait:flex-col"
            style={c ? { background: `linear-gradient(150deg, ${c.secondary}55, transparent 45%), var(--color-panel)` } : undefined}
          >
            <button type="button" onClick={actions.closeProfile} className="absolute right-1 top-0.5 z-20 px-2 text-2xl leading-none text-muted hover:text-fg" aria-label="Close profile">
              ×
            </button>
            {view.pending ? (
              <p className="m-auto p-8 text-center text-sm text-muted">Loading…</p>
            ) : !p ? (
              <p className="m-auto p-8 text-center text-sm text-muted">That player could not be found.</p>
            ) : (
              <>
                <Stage player={p} character={c} />
                <Details player={p} me={me} friends={friends} blocked={blocked} reported={reported} party={party} room={room} actions={actions} onGo={onGo} />
              </>
            )}
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** The left side: the character in its outfit, on a lit stage. */
function Stage({ player: p, character: c }) {
  const pro = legendCount(p.outfit) >= 2;
  const tier = lookTier(p.level);
  return (
    <div className="relative w-[36%] shrink-0 overflow-hidden border-r border-line portrait:h-[38%] portrait:w-full portrait:border-b portrait:border-r-0" style={{ background: 'linear-gradient(180deg, #1a1512 0%, #0a0a0c 100%)' }}>
      <StageBackdrop hue={c.primary} calm />
      <div className="absolute bottom-[8%] left-1/2 top-[12%] flex -translate-x-1/2 flex-col items-center justify-end">
        <div className="relative min-h-0 flex-1">
          <TurntableFigure characterId={p.characterId} level={p.level} outfit={p.outfit} className="h-full" />
        </div>
        <Platform hue={pro ? '#ffb400' : c.primary} calm />
      </div>
      <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
        <span className="clip-corner-sm border px-1.5 py-0.5 font-display text-[10px] font-bold uppercase tracking-wider lg:text-xs" style={{ borderColor: `${c.primary}aa`, color: c.primary, background: '#0d0d10cc' }}>
          {c.name}
        </span>
        <span className="text-[10px] text-muted">{tier ? `${LOOK_TIERS[tier - 1].name} look` : 'Rookie look'}</span>
        {pro && <span className="clip-corner-sm bg-gradient-to-r from-[#ff5a1f] to-[#ffb400] px-1.5 font-display text-[10px] font-bold uppercase tracking-widest text-ink">★ Pro</span>}
      </div>
      <p className="absolute inset-x-0 bottom-1 text-center text-[9px] text-fg/50 portrait:hidden">⟲ Drag to turn</p>
    </div>
  );
}

/** The right side: name, badges, stats, showcase and what you can do. */
function Details({ player: p, me, friends, blocked, reported, party, room, actions, onGo }) {
  const self = p.uid === me.uid;
  const isBlocked = blocked.some((b) => b.uid === p.uid);
  const relation = self ? 'self' : isBlocked ? 'blocked' : relationIn(friends, p.uid, me.uid);
  const status = self ? null : statusOf(friends, p.uid);
  const friend = friends?.friends?.find((f) => f.uid === p.uid);
  const invite = friend ? inviteState(friend, me, party) : null;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto p-3 pr-8 lg:p-5 lg:pr-10">
        {/* who */}
        <div className="flex items-center gap-3">
          <RankBadge rating={p.rating} size={48} />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2">
              <h2 className="truncate font-display text-2xl font-bold uppercase leading-tight tracking-wide lg:text-3xl">{p.username}</h2>
              <span className="clip-corner-sm shrink-0 bg-accent px-1.5 font-mono text-xs font-black text-ink">LV {p.level}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 text-[11px]">
              <UidChip uid={p.uid} />
              <span className="text-muted">
                {rankFor(p.rating).label} · {p.rating}
              </span>
              {self && <span className="text-accent">· That's you</span>}
              {status && (
                <span className={`flex items-center gap-1 ${status.text}`}>
                  <span aria-hidden className={`size-1.5 rounded-full ${status.dot}`} />
                  {status.label}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* badges */}
        <ul className="mt-2.5 flex flex-wrap gap-1" aria-label="Badges">
          {badgesOf(p).map((b) => (
            <li key={b.id} className="clip-corner-sm flex items-center gap-1 border px-1.5 py-0.5 text-[11px] font-bold" style={{ borderColor: `${b.hue}77`, color: b.hue, background: `${b.hue}14` }}>
              <span aria-hidden>{b.icon}</span>
              {b.label}
            </li>
          ))}
        </ul>

        {/* stats */}
        <dl className="mt-3 grid grid-cols-3 gap-1.5 text-center sm:grid-cols-6">
          {statsOf(p).map(([label, value]) => (
            <div key={label} className="clip-corner-sm border border-line bg-ink/50 py-1.5">
              <dt className="text-[9px] font-bold uppercase tracking-widest text-muted">{label}</dt>
              <dd className={`font-mono text-sm font-bold tabular-nums lg:text-base ${label === 'MVP' && value > 0 ? 'text-warn' : ''}`}>{value}</dd>
            </div>
          ))}
        </dl>

        {/* showcase */}
        <section className="mt-3">
          <h3 className="flex items-baseline justify-between text-[10px] font-bold uppercase tracking-widest text-muted">
            <span>Showcase</span>
            <span className="font-mono normal-case tracking-normal">{p.collection ?? 0} items owned</span>
          </h3>
          {p.showcase?.length ? (
            <ul className="mt-1 grid grid-cols-4 gap-1.5 sm:grid-cols-6">
              {p.showcase.map((id) => {
                const it = itemById(id);
                if (!it) return null;
                const r = RARITY_LOOK[it.rarity];
                return (
                  <li key={id} title={`${it.name} · ${it.pass ? 'Tech Pass' : r.name}`} className="clip-corner-sm grid aspect-square place-items-center overflow-hidden border p-1.5" style={{ borderColor: `${r.hue}88`, background: `linear-gradient(170deg, ${r.hue}33, #0d0d10 75%)` }}>
                    <ItemIcon item={it} className="max-h-full w-auto max-w-full" />
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-1 text-xs text-muted">{self ? 'Legend and Tech Pass pieces you earn show here.' : 'No legend or Tech Pass pieces yet.'}</p>
          )}
        </section>
      </div>

      {/* what you can do */}
      <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-line/70 bg-ink/60 px-3 py-2 lg:px-5">
        {self ? (
          onGo && (
            <>
              <button type="button" onClick={() => onGo('store')} className="clip-corner-sm px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-ink" style={{ background: 'linear-gradient(100deg, #ff5a1f, #ffb400)' }}>
                🛒 Change look
              </button>
              <button type="button" onClick={() => onGo('character')} className="clip-corner-sm border border-line px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider hover:border-accent">
                🎭 Characters
              </button>
              <button type="button" onClick={() => onGo('skillcard')} className="clip-corner-sm border border-line px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider hover:border-accent">
                🪪 Skill Card
              </button>
            </>
          )
        ) : (
          <>
            <ReportButton player={p} reported={reported.includes(p.uid)} onReport={(reason) => actions.reportPlayer(p.uid, reason)} />
            <BlockButton player={p} blocked={isBlocked} onBlock={() => actions.blockPlayer(p.uid)} onUnblock={() => actions.unblockPlayer(p.uid)} />
            <span className="ml-auto flex items-center gap-1.5">
              {invite === 'can' && (
                <button type="button" onClick={() => actions.inviteToParty(p.uid)} className="clip-corner-sm border border-success px-2.5 py-1 font-display text-[11px] font-bold uppercase text-success hover:bg-success/10">
                  + Invite to party
                </button>
              )}
              {invite === 'invited' && <span className="text-[11px] text-muted">Invited</span>}
              {invite === 'member' && <span className="text-[11px] text-success">In your party</span>}
              {invite === 'full' && <span className="text-[11px] text-muted">Party full</span>}
              <RelationButton player={{ ...p, relation }} actions={actions} />
            </span>
          </>
        )}
      </div>
    </div>
  );
}

function UidChip({ uid }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(uid);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false); // clipboard blocked: the UID is on screen
    }
  };
  return (
    <button type="button" onClick={copy} className="font-mono text-muted hover:text-fg" title="Copy UID">
      UID {uid} <span className="text-[10px]">{copied ? '✓ copied' : '⧉'}</span>
    </button>
  );
}
