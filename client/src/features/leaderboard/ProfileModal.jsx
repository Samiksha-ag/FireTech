import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { characterById, rankFor, itemById, legendCount, levelProgress, monthLabel } from '@firetech/shared/constants';
import TurntableFigure from '../../components/TurntableFigure.jsx';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import ItemIcon from '../../components/outfit/ItemIcon.jsx';
import { LOOK_TIERS, lookTier } from '../../components/characterLook.js';
import { StageBackdrop, Platform } from '../home/LobbyStage.jsx';
import RankBadge from '../../components/RankBadge.jsx';
import { RelationButton, inviteState } from '../friends/FriendsPanel.jsx';
import ReportButton from '../../components/ReportButton.jsx';
import BlockButton from '../../components/BlockButton.jsx';
import { relationIn } from '../../realtime/matchReducer.js';
import { RARITY_LOOK } from '../store/storeText.js';
import { badgesOf, statsOf, statusOf, likeAfter, galleryCrests } from './profileText.js';

const FADE = 'linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent)';

const TABS = [
  { id: 'gallery', label: 'Gallery', icon: '🏅' },
  { id: 'overview', label: 'Overview', icon: '📊' },
  { id: 'showcase', label: 'Showcase', icon: '✨' },
];

/**
 * A player's profile, over the whole screen: from the leaderboard, the friends
 * list, a UID search or your own chip in the lobby. Tabs on the left, their
 * character in their outfit in the middle (drag to turn it), and on the right
 * their card: likes, level, rank, Tech Pass, Victory Badges, stats and pieces.
 */
export default function ProfileModal({ view, me, friends, blocked = [], reported = [], party = null, room = 1, actions, onGo = null }) {
  const [tab, setTab] = useState('gallery');
  useEffect(() => {
    if (!view) return undefined;
    const onKey = (e) => e.key === 'Escape' && actions.closeProfile();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, actions]);
  const uid = view?.uid;
  useEffect(() => setTab('gallery'), [uid]); // every profile opens on its Gallery

  const p = view?.player;
  const c = p ? characterById(p.characterId) : null;

  return (
    <AnimatePresence>
      {view && (
        <motion.section
          role="dialog"
          aria-modal="true"
          aria-label="Player profile"
          className="fixed inset-0 z-50 overflow-hidden bg-ink"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          style={{ background: `radial-gradient(ellipse 70% 60% at 45% 55%, ${c ? `${c.primary}22` : '#ffffff08'}, transparent 70%), linear-gradient(160deg, #1b1230 0%, #0d0d10 55%, #120d0a 100%)` }}
        >
          <div aria-hidden className="pointer-events-none absolute inset-0 opacity-40" style={{ backgroundImage: 'repeating-linear-gradient(115deg, #ffffff06 0 2px, transparent 2px 46px)' }} />
          <header className="absolute right-2 top-2 z-20 flex items-center gap-2 lg:right-4 lg:top-4">
            <span className="font-display text-sm font-bold uppercase tracking-[0.3em] text-fg/90 lg:text-lg">Profile</span>
            <button type="button" onClick={actions.closeProfile} aria-label="Close profile" className="grid size-9 place-items-center border border-line bg-ink/70 text-xl leading-none text-fg/80 hover:border-accent hover:text-accent lg:size-11">
              ×
            </button>
          </header>

          {view.pending ? (
            <p className="grid h-full place-items-center text-sm text-muted">Loading…</p>
          ) : !p ? (
            <p className="grid h-full place-items-center text-sm text-muted">That player could not be found.</p>
          ) : (
            <div className="relative grid h-full grid-cols-[auto_minmax(0,1fr)_minmax(280px,38%)] gap-2 p-2 pt-12 lg:grid-cols-[auto_minmax(0,1fr)_minmax(360px,34%)] lg:gap-5 lg:p-6 lg:pt-16 short:grid-cols-[auto_minmax(0,1fr)_minmax(300px,50%)] short:pt-11 portrait:grid-cols-1 portrait:grid-rows-[auto_32%_minmax(0,1fr)]">
              <Tabs tab={tab} onTab={setTab} />
              <Stage player={p} character={c} />
              <Card player={p} tab={tab} me={me} friends={friends} blocked={blocked} reported={reported} party={party} room={room} actions={actions} onGo={onGo} />
            </div>
          )}
        </motion.section>
      )}
    </AnimatePresence>
  );
}

/** The left column: what the right card shows. */
function Tabs({ tab, onTab }) {
  return (
    <nav aria-label="Profile sections" className="flex flex-col gap-1.5 pt-2 lg:gap-2.5 lg:pt-6 portrait:flex-row portrait:pt-0">
      {TABS.map((t) => {
        const on = t.id === tab;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onTab(t.id)}
            aria-pressed={on}
            className={`clip-corner-sm flex w-28 items-center gap-2 border px-2.5 py-2 text-left font-display text-xs font-bold uppercase tracking-wider lg:w-48 lg:px-4 lg:py-3 lg:text-base short:w-24 short:py-1.5 short:text-[11px] portrait:w-auto portrait:flex-1 portrait:justify-center ${on ? 'border-accent text-ink shadow-[0_0_18px_-6px] shadow-orange-500' : 'border-line bg-ink/70 text-fg/85 hover:border-accent/70'}`}
            style={on ? { background: 'linear-gradient(100deg, #ff5a1f, #ffb400)' } : undefined}
          >
            <span aria-hidden>{t.icon}</span>
            {t.label}
          </button>
        );
      })}
    </nav>
  );
}

/** The middle: the character in its outfit, on a lit platform. */
function Stage({ player: p, character: c }) {
  const pro = legendCount(p.outfit) >= 2;
  const tier = lookTier(p.level);
  return (
    <div className="relative min-h-0 overflow-hidden">
      {/* the floor fades out at the sides, so it doesn't end in a hard edge */}
      <div className="absolute inset-0" style={{ maskImage: FADE, WebkitMaskImage: FADE }}>
        <StageBackdrop hue={c.primary} calm />
      </div>
      <div className="absolute bottom-[6%] left-1/2 top-[4%] flex -translate-x-1/2 flex-col items-center justify-end">
        <div className="relative min-h-0 flex-1">
          <TurntableFigure characterId={p.characterId} level={p.level} outfit={p.outfit} className="h-full" />
        </div>
        <Platform hue={pro ? '#ffb400' : c.primary} calm />
      </div>
      <div className="absolute left-1 top-1 flex flex-col items-start gap-1">
        <span className="clip-corner-sm border px-1.5 py-0.5 font-display text-[10px] font-bold uppercase tracking-wider lg:text-xs" style={{ borderColor: `${c.primary}aa`, color: c.primary, background: '#0d0d10cc' }}>
          {c.name}
        </span>
        <span className="text-[10px] text-muted">{tier ? `${LOOK_TIERS[tier - 1].name} look` : 'Rookie look'}</span>
        {pro && <span className="clip-corner-sm bg-gradient-to-r from-[#ff5a1f] to-[#ffb400] px-1.5 font-display text-[10px] font-bold uppercase tracking-widest text-ink">★ Pro</span>}
      </div>
      <p className="absolute inset-x-0 bottom-0 text-center text-[9px] text-fg/50 portrait:hidden">⟲ Drag to turn</p>
    </div>
  );
}

/** The right column: who they are, likes, the chosen tab, and what you can do. */
function Card({ player: p, tab, me, friends, blocked, reported, party, room, actions, onGo }) {
  const self = p.uid === me.uid;
  const isBlocked = blocked.some((b) => b.uid === p.uid);
  const relation = self ? 'self' : isBlocked ? 'blocked' : relationIn(friends, p.uid, me.uid);
  const status = self ? null : statusOf(friends, p.uid);
  const friend = friends?.friends?.find((f) => f.uid === p.uid);
  const invite = friend ? inviteState(friend, me, party) : null;
  const c = characterById(p.characterId);

  return (
    <div className="clip-corner flex min-h-0 flex-col overflow-hidden border border-accent/40 bg-panel/90 shadow-2xl shadow-black/50 backdrop-blur">
      {/* who */}
      <div className="relative flex items-center gap-2.5 border-b border-accent/30 px-3 py-2.5 lg:gap-3 lg:px-4 lg:py-3.5 short:py-1.5" style={{ background: `linear-gradient(100deg, ${c.secondary}cc, #ff5a1f33 60%, #0d0d10 100%)` }}>
        <div className="relative shrink-0">
          <CharacterAvatar characterId={p.characterId} size={52} className="border-2 border-accent/70 bg-ink/60" />
          <span className="clip-corner-sm absolute -bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap bg-accent px-1 font-mono text-[10px] font-black leading-4 text-ink">LV {p.level}</span>
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-xl font-bold uppercase leading-tight tracking-wide lg:text-2xl short:text-lg">{p.username}</h2>
          <div className="flex flex-wrap items-center gap-x-2 text-[11px]">
            <UidChip uid={p.uid} />
            {self && <span className="text-accent">That's you</span>}
            {status && (
              <span className={`flex items-center gap-1 ${status.text}`}>
                <span aria-hidden className={`size-1.5 rounded-full ${status.dot}`} />
                {status.label}
              </span>
            )}
          </div>
        </div>
        <Likes player={p} self={self} blocked={isBlocked} onLike={(v) => actions.likeProfile?.(p.uid, v)} />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3 lg:p-4 short:p-2">
        {tab === 'gallery' && <Gallery player={p} self={self} />}
        {tab === 'overview' && <Overview player={p} />}
        {tab === 'showcase' && <Showcase player={p} self={self} />}
      </div>

      {/* what you can do */}
      <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-line/70 bg-ink/70 px-3 py-2 lg:px-4 short:py-1.5">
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

/** 👍 and 👎 with their counts. Tap one to vote, the same one again to take it back. Your own profile only shows them. */
function Likes({ player: p, self, blocked, onLike }) {
  const l = p.likes ?? { likes: 0, dislikes: 0, mine: 0 };
  const off = self || blocked;
  const button = (value, icon, count, hue, label) => {
    const on = l.mine === value;
    return (
      <button
        type="button"
        disabled={off}
        onClick={() => onLike(likeAfter(l.mine, value))}
        aria-pressed={on}
        aria-label={`${label}: ${count}`}
        title={off ? (self ? `${count} ${label.toLowerCase()}s` : 'You blocked this player') : on ? `Take back your ${label.toLowerCase()}` : label}
        className={`clip-corner-sm flex min-w-14 items-center justify-center gap-1 border px-2 py-1 font-mono text-sm font-bold tabular-nums disabled:cursor-default lg:min-w-16 lg:text-base ${on ? 'text-ink' : 'bg-ink/70 text-fg enabled:hover:brightness-125'}`}
        style={{ borderColor: `${hue}${on ? '' : '88'}`, ...(on ? { background: hue } : {}) }}
      >
        <span aria-hidden>{icon}</span>
        {count}
      </button>
    );
  };
  return (
    <div className="flex shrink-0 flex-col gap-1" role="group" aria-label="Likes">
      {button(1, '👍', l.likes, '#4ade80', 'Like')}
      {button(-1, '👎', l.dislikes, '#f87171', 'Dislike')}
    </div>
  );
}

/** Level, rank, Tech Pass and the monthly Victory Badges. */
function Gallery({ player: p, self }) {
  const lv = levelProgress(p.xp ?? 0);
  const crests = galleryCrests(p.victories, Date.now());
  const extra = badgesOf(p).filter((b) => b.id !== 'rank' && b.id !== 'pass');
  return (
    <div className="flex flex-col gap-3 short:gap-2">
      <div className="grid grid-cols-3 gap-1.5 lg:gap-2">
        <Tile label="Level" hue="#ffb400">
          <span className="font-display text-2xl font-bold leading-none lg:text-3xl short:text-lg">{p.level}</span>
          <span className="mt-1 block h-1 w-full overflow-hidden bg-ink/80">
            <span className="block h-full" style={{ width: `${Math.round(lv.fraction * 100)}%`, background: 'linear-gradient(90deg, #ff5a1f, #ffb400)' }} />
          </span>
        </Tile>
        <Tile label="Rank" hue="#14e0c8">
          <RankBadge rating={p.rating} size={30} />
          <span className="block truncate text-[10px] font-bold">{rankFor(p.rating).label}</span>
        </Tile>
        <Tile label="Tech Pass" hue="#ff7a1a">
          <span aria-hidden className="text-xl leading-none short:text-sm">🎫</span>
          <span className="block text-[10px] font-bold">{p.pass?.tier > 0 ? `S${p.pass.season} · Tier ${p.pass.tier}` : 'Not started'}</span>
        </Tile>
      </div>

      <section>
        <h3 className="flex items-baseline justify-between text-[10px] font-bold uppercase tracking-widest text-muted">
          <span>Victory Badges</span>
          <span className="normal-case tracking-normal short:hidden">Win a match in a month to earn its badge</span>
        </h3>
        <ul className="mt-1.5 grid grid-cols-4 gap-1.5 lg:grid-cols-5 short:grid-cols-6 short:gap-1">
          {crests.map((crest) => (
            <VictoryCrest key={crest.month} crest={crest} self={self} />
          ))}
        </ul>
      </section>

      {extra.length > 0 && (
        <ul className="flex flex-wrap gap-1" aria-label="Badges">
          {extra.map((b) => (
            <li key={b.id} className="clip-corner-sm flex items-center gap-1 border px-1.5 py-0.5 text-[11px] font-bold" style={{ borderColor: `${b.hue}77`, color: b.hue, background: `${b.hue}14` }}>
              <span aria-hidden>{b.icon}</span>
              {b.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Tile({ label, hue, children }) {
  return (
    <div className="clip-corner-sm flex flex-col items-center justify-center gap-1 border bg-ink/60 px-1.5 py-2 text-center short:gap-0.5 short:py-1" style={{ borderColor: `${hue}66`, backgroundImage: `linear-gradient(180deg, ${hue}1f, transparent 80%)` }}>
      <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: hue }}>
        {label}
      </span>
      {children}
    </div>
  );
}

/** One month's badge: a crest in its tier's colour with the month on it; grey and locked until that month's first win. */
function VictoryCrest({ crest, self }) {
  const hue = crest.locked ? '#4b4b55' : crest.tier.hue;
  const [mon, year] = monthLabel(crest.month).split(' ');
  const grad = `vc-${crest.month}`;
  const title = crest.locked ? (self ? `${monthLabel(crest.month)}: win a match to earn this badge` : `${monthLabel(crest.month)}: no win yet`) : `${monthLabel(crest.month)} · ${crest.tier.name} · ${crest.wins} ${crest.wins === 1 ? 'win' : 'wins'}`;
  return (
    <li className="flex flex-col items-center" title={title}>
      <svg viewBox="0 0 64 72" className={`w-full max-w-16 ${crest.locked ? 'opacity-60' : 'drop-shadow-[0_0_6px_rgba(255,180,0,0.35)]'}`} role="img" aria-label={title}>
        <defs>
          <linearGradient id={grad} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={hue} stopOpacity="0.95" />
            <stop offset="1" stopColor="#0d0d10" />
          </linearGradient>
        </defs>
        <path d="M32 2 L60 14 V38 C60 54 47 64 32 70 C17 64 4 54 4 38 V14 Z" fill={`url(#${grad})`} stroke={hue} strokeWidth="2.5" />
        <path d="M32 9 L53 18 V38 C53 50 44 58 32 63 C20 58 11 50 11 38 V18 Z" fill="none" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="1" />
        <path d="M32 13 l3.4 6.9 7.6 1.1 -5.5 5.4 1.3 7.6 -6.8 -3.6 -6.8 3.6 1.3 -7.6 -5.5 -5.4 7.6 -1.1z" fill={crest.locked ? '#2e2e36' : '#fff6dc'} />
        <text x="32" y="49" textAnchor="middle" className="font-display" fontWeight="700" fontSize="12" fill="#ffffff">
          {mon.toUpperCase()}
        </text>
        <text x="32" y="59" textAnchor="middle" className="font-mono" fontSize="7.5" fill="#ffffffaa">
          {year}
        </text>
      </svg>
      <span className="font-mono text-[10px] font-bold leading-tight" style={{ color: crest.locked ? '#8a8a96' : hue }}>
        {crest.locked ? '🔒' : `×${crest.wins}`}
      </span>
      <span className="text-[9px] uppercase leading-tight text-muted">{crest.locked ? 'Locked' : crest.tier.name}</span>
    </li>
  );
}

/** Stats and every badge. */
function Overview({ player: p }) {
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-3 gap-1.5 text-center">
        {statsOf(p).map(([label, value]) => (
          <div key={label} className="clip-corner-sm border border-line bg-ink/50 py-2">
            <dt className="text-[9px] font-bold uppercase tracking-widest text-muted">{label}</dt>
            <dd className={`font-mono text-base font-bold tabular-nums lg:text-lg ${label === 'MVP' && value > 0 ? 'text-warn' : ''}`}>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex items-center gap-3">
        <RankBadge rating={p.rating} size={44} />
        <p className="text-sm">
          <b className="font-display uppercase tracking-wider">{rankFor(p.rating).label}</b>
          <span className="text-muted"> · rating {p.rating}</span>
        </p>
      </div>
      <ul className="flex flex-wrap gap-1" aria-label="Badges">
        {badgesOf(p).map((b) => (
          <li key={b.id} className="clip-corner-sm flex items-center gap-1 border px-1.5 py-0.5 text-[11px] font-bold" style={{ borderColor: `${b.hue}77`, color: b.hue, background: `${b.hue}14` }}>
            <span aria-hidden>{b.icon}</span>
            {b.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The rarest pieces they own. */
function Showcase({ player: p, self }) {
  return (
    <section>
      <h3 className="flex items-baseline justify-between text-[10px] font-bold uppercase tracking-widest text-muted">
        <span>Showcase</span>
        <span className="font-mono normal-case tracking-normal">{p.collection ?? 0} items owned</span>
      </h3>
      {p.showcase?.length ? (
        <ul className="mt-1.5 grid grid-cols-4 gap-1.5 lg:grid-cols-5">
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
        <p className="mt-1.5 text-xs text-muted">{self ? 'Legend and Tech Pass pieces you earn show here.' : 'No legend or Tech Pass pieces yet.'}</p>
      )}
    </section>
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
