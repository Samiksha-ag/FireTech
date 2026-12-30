import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { rankFor, PRESENCE, MAX_PARTY_SIZE, ARENAS } from '@firetech/shared/constants';
import { modeForInvite } from '../home/lobbyText.js';
import { relationIn } from '../../realtime/matchReducer.js';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import RankBadge from '../../components/RankBadge.jsx';
import { OPEN_FRIENDS } from '../../lib/uiEvents.js';
import { STATUS, sortFriends, groupFriends } from './friendsText.js';
import FriendsSide from './FriendsSide.jsx';

const UID_RULE = /^\d{9}$/;

/**
 * The friends section: a drawer that slides in from the right on every screen,
 * so the lobby keeps the whole screen. A corner button opens it on pages that
 * have no Friends button of their own (`launcher`).
 */
export default function FriendsDock({ me, friends, blocked = [], recent = null, search, party, actions, launcher = true, room = MAX_PARTY_SIZE, onLeaderboard = null }) {
  const [open, setOpen] = useState(false);
  const [only, setOnly] = useState(null); // tab ids to show (the lobby's small box), or null for the full panel
  const openRef = useRef(false);
  openRef.current = open;
  const box = useRef(null);
  const online = friends?.friends.filter((f) => f.status !== PRESENCE.OFFLINE).length ?? 0;
  const requests = friends?.incoming.length ?? 0;

  // The lobby's "+ Invite" seats open this panel.
  useEffect(() => {
    const show = (e) => {
      if (e.detail?.toggle && openRef.current) return setOpen(false); // the arrow again: close the box
      setOnly(e.detail?.only ?? null);
      setOpen(true);
    };
    window.addEventListener(OPEN_FRIENDS, show);
    return () => window.removeEventListener(OPEN_FRIENDS, show);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    // The small box closes on a tap anywhere else in the lobby (the arrow toggles it itself).
    const away = (e) => only && !box.current?.contains(e.target) && !e.target.closest?.('[data-friends-toggle]') && setOpen(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', away);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', away);
    };
  }, [open, only]);

  return (
    <>
      {launcher && (
      <button
        type="button"
        onClick={() => {
          setOnly(null);
          setOpen(true);
        }}
        className="clip-corner-sm fixed bottom-4 right-4 z-30 flex items-center gap-2 border-2 border-accent bg-panel-2 px-3 py-2 font-display text-sm font-bold uppercase tracking-wider shadow-lg"
        aria-label={`Friends: ${online} online${requests ? `, ${requests} new requests` : ''}`}
      >
        <span aria-hidden className="text-accent">
          ⚇
        </span>
        Friends
        <span className="font-mono text-xs text-success">{online}</span>
        {requests > 0 && <span className="grid size-5 place-items-center bg-danger font-mono text-[11px] text-white">{requests}</span>}
      </button>
      )}

      {/* the lobby's arrow: a column docked on the right of the lobby, over the event cards and above Play */}
      <AnimatePresence>
        {open && only && (
          <motion.aside
            ref={box}
            role="dialog"
            aria-label="Friends"
            className="fixed right-2 top-12 bottom-[128px] z-40 flex w-[226px] flex-col border border-line bg-[#15151b]/95 shadow-2xl shadow-black/60 backdrop-blur sm:w-[258px] lg:right-4 lg:top-20 lg:bottom-[206px] lg:w-[340px] portrait:inset-x-8 portrait:bottom-[210px] portrait:top-28 portrait:w-auto"
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 40 }}
            transition={{ duration: 0.16 }}
          >
            <FriendsSide me={me} friends={friends} blocked={blocked} recent={recent} search={search} party={party} actions={actions} onLeaderboard={onLeaderboard && (() => { setOpen(false); onLeaderboard(); })} onClose={() => setOpen(false)} />
          </motion.aside>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && !only && (
          <motion.div className="fixed inset-0 z-40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <button type="button" aria-label="Close friends" className="absolute inset-0 bg-ink/70" onClick={() => setOpen(false)} />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Friends"
              className="absolute inset-y-0 right-0 flex w-[min(92vw,360px)] flex-col border-l border-line bg-panel"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'tween', duration: 0.2 }}
            >
              <FriendsPanel me={me} friends={friends} blocked={blocked} recent={recent} search={search} party={party} actions={actions} room={room} only={only} onClose={() => setOpen(false)} />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export function FriendsPanel({ me, friends, blocked = [], recent = null, search, party, actions, room = MAX_PARTY_SIZE, only = null, compact = false, onClose }) {
  const [tab, setTab] = useState(only?.[0] ?? 'friends');
  const underlineId = useId(); // the column and the drawer are both mounted: each needs its own underline
  const list = sortFriends(friends?.friends ?? []);
  const online = list.filter((f) => f.status !== PRESENCE.OFFLINE).length;
  const incoming = friends?.incoming ?? [];
  const outgoing = friends?.outgoing ?? [];
  const tabs = [
    { id: 'friends', label: 'Friends', count: list.length },
    { id: 'requests', label: 'Requests', count: incoming.length, alert: incoming.length > 0 },
    { id: 'recent', label: 'Recent' },
    { id: 'add', label: 'Add' },
  ].filter((t) => !only || only.includes(t.id));

  const pick = (id) => {
    setTab(id);
    if (id === 'recent' && !recent?.pending) actions.getRecent(); // fresh each time: you may have just played
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className={`flex items-center justify-between border-b border-line ${compact ? 'px-3 py-1.5' : 'px-4 py-3'}`}>
        <h2 className={`font-display font-bold uppercase tracking-wider ${compact ? 'text-sm' : 'text-lg'}`}>
          Friends <span className="font-mono text-xs font-normal text-muted">{online} online</span>
        </h2>
        {onClose && (
          <button type="button" onClick={onClose} className="px-2 text-xl leading-none text-muted hover:text-fg" aria-label="Close friends">
            ×
          </button>
        )}
      </header>

      <div className="grid border-b border-line" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }} role="tablist" aria-label="Friends sections">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => pick(t.id)}
            className={`relative ${compact ? 'py-1.5' : 'py-2.5'} font-display text-xs font-bold uppercase tracking-widest ${tab === t.id ? 'text-accent' : 'text-muted hover:text-fg'}`}
          >
            {t.label}
            {t.count > 0 && <span className={`ml-1 font-mono ${t.alert ? 'text-danger' : ''}`}>{t.count}</span>}
            {tab === t.id && <motion.span layoutId={underlineId} className="absolute inset-x-3 bottom-0 h-0.5 bg-accent" />}
          </button>
        ))}
      </div>

      <div className={`min-h-0 flex-1 overflow-y-auto ${compact ? 'p-2' : 'p-3'}`} role="tabpanel">
        {!friends ? (
          <p className="p-3 text-sm text-muted">Loading…</p>
        ) : tab === 'friends' ? (
          <FriendList list={list} me={me} party={party} actions={actions} room={room} onAdd={() => setTab('add')} />
        ) : tab === 'requests' ? (
          <Requests incoming={incoming} outgoing={outgoing} blocked={blocked} actions={actions} />
        ) : tab === 'recent' ? (
          <RecentPlayers recent={recent} me={me} friends={friends} blocked={blocked} actions={actions} />
        ) : (
          <AddFriend me={me} search={search} actions={actions} />
        )}
      </div>
    </div>
  );
}

function PlayerLine({ player, children, sub, onOpen, ring = null, dim = false }) {
  return (
    <li className={`clip-corner-sm flex items-center gap-2.5 border border-line bg-panel-2 p-2 ${dim ? 'opacity-75' : ''}`} style={ring ? { background: `linear-gradient(100deg, ${ring}14, transparent 55%), var(--color-panel-2)` } : undefined}>
      <button
        type="button"
        onClick={() => onOpen?.(player.uid)}
        disabled={!onOpen}
        className={`overflow-hidden border-2 disabled:cursor-default ${dim ? 'grayscale-[60%]' : ''}`}
        style={{ borderColor: ring ?? 'var(--color-line)' }}
        aria-label={`View ${player.username}'s profile`}
      >
        <CharacterAvatar characterId={player.characterId} size={40} />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          {onOpen ? (
            <button type="button" onClick={() => onOpen(player.uid)} className="truncate font-bold hover:text-accent">
              {player.username}
            </button>
          ) : (
            <span className="truncate font-bold">{player.username}</span>
          )}
          <span className="clip-corner-sm shrink-0 bg-accent/15 px-1 font-mono text-[10px] font-bold text-accent">LV {player.level}</span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px]">
          <RankBadge rating={player.rating} size={14} />
          <span className="text-muted">{rankFor(player.rating).label}</span>
          {sub}
        </div>
      </div>
      {children}
    </li>
  );
}

/**
 * Online friends can be invited by the party leader (or by anyone not in a party
 * yet) until a Squad is full. Inviting from Solo switches the lobby to Duo, and
 * from a full Duo to Squad (App's inviteToParty, with modeForInvite).
 */
export function inviteState(friend, me, party) {
  if (party?.members.some((m) => m.uid === friend.uid)) return 'member';
  if (party?.invited.includes(friend.uid)) return 'invited';
  if (friend.status !== PRESENCE.ONLINE) return null;
  if (party && party.leader !== me.uid) return null;
  return modeForInvite('squad', party) ? 'can' : 'full';
}

function FriendList({ list, me, party, actions, room, onAdd }) {
  const onRemove = actions.removeFriend;
  const [confirming, setConfirming] = useState(null);
  if (!list.length) {
    return (
      <div className="p-3 text-sm text-muted">
        <p>No friends yet. Add players you met in a match, or search a friend’s UID.</p>
        <button type="button" onClick={onAdd} className="clip-corner-sm mt-3 border border-accent px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-accent">
          Add a friend
        </button>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {groupFriends(list).map((g) => (
        <section key={g.status} aria-label={`${g.label} friends`}>
          <h3 className={`mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest ${STATUS[g.status].text}`}>
            <span aria-hidden className={`size-1.5 rounded-full ${STATUS[g.status].dot}`} />
            {g.label} · {g.friends.length}
          </h3>
          <ul className="space-y-1.5">{g.friends.map((f) => friendLine(f))}</ul>
        </section>
      ))}
    </div>
  );

  function friendLine(f) {
    const s = STATUS[f.status] ?? STATUS[PRESENCE.OFFLINE];
    const invite = inviteState(f, me, party);
    return (
      <PlayerLine
        key={f.uid}
        player={f}
        ring={s.ring}
        dim={f.status === PRESENCE.OFFLINE}
        onOpen={actions.openProfile}
        sub={
          <span className={`ml-auto flex items-center gap-1 ${s.text}`}>
            <span aria-hidden className={`size-1.5 rounded-full ${s.dot}`} />
            {s.label}
          </span>
        }
      >
        {invite === 'can' && confirming !== f.uid && (
          <button
            type="button"
            onClick={() => actions.inviteToParty(f.uid)}
            className="clip-corner-sm border border-success px-2 py-1 font-display text-[11px] font-bold uppercase text-success hover:bg-success/10"
            aria-label={`Invite ${f.username} to your party`}
          >
            Invite
          </button>
        )}
        {invite === 'invited' && <span className="text-[11px] text-muted">Invited</span>}
        {invite === 'member' && <span className="text-[11px] text-success">In party</span>}
        {invite === 'full' && <span className="text-[11px] text-muted" title="A squad is four: every seat is taken or invited">Party full</span>}
        {confirming === f.uid ? (
          <span className="flex flex-col gap-1">
            <button type="button" onClick={() => onRemove(f.uid)} className="bg-danger px-2 py-0.5 text-[11px] font-bold text-white">
              Remove
            </button>
            <button type="button" onClick={() => setConfirming(null)} className="px-2 py-0.5 text-[11px] text-muted">
              Keep
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(f.uid)}
            className="px-1.5 text-lg leading-none text-muted hover:text-danger"
            aria-label={`Remove ${f.username}`}
          >
            ×
          </button>
        )}
      </PlayerLine>
    );
  }
}

export function Requests({ incoming, outgoing, blocked, actions }) {
  return (
    <div className="space-y-4">
      {!incoming.length && !outgoing.length && <p className="p-3 text-sm text-muted">No requests right now.</p>}
      {incoming.length > 0 && (
        <section>
          <h3 className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted">Received</h3>
          <ul className="space-y-2">
            {incoming.map((p) => (
              <PlayerLine key={p.uid} player={p}>
                <span className="flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => actions.respondFriend(p.uid, true)}
                    className="clip-corner-sm bg-accent px-2.5 py-1 font-display text-[11px] font-bold uppercase text-ink"
                  >
                    Accept
                  </button>
                  <button type="button" onClick={() => actions.respondFriend(p.uid, false)} className="px-2 py-0.5 text-[11px] text-muted hover:text-fg">
                    Decline
                  </button>
                </span>
              </PlayerLine>
            ))}
          </ul>
        </section>
      )}
      {outgoing.length > 0 && (
        <section>
          <h3 className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted">Sent</h3>
          <ul className="space-y-2">
            {outgoing.map((p) => (
              <PlayerLine key={p.uid} player={p} sub={<span className="ml-auto text-muted">Waiting</span>}>
                <button type="button" onClick={() => actions.removeFriend(p.uid)} className="px-2 py-0.5 text-[11px] text-muted hover:text-danger">
                  Cancel
                </button>
              </PlayerLine>
            ))}
          </ul>
        </section>
      )}
      {blocked.length > 0 && (
        <section>
          <h3 className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted">Blocked</h3>
          <ul className="space-y-2">
            {blocked.map((p) => (
              <PlayerLine key={p.uid} player={p}>
                <button type="button" onClick={() => actions.unblockPlayer(p.uid)} className="px-2 py-0.5 text-[11px] text-muted hover:text-fg">
                  Unblock
                </button>
              </PlayerLine>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function AddFriend({ me, search, actions }) {
  const [uid, setUid] = useState(search?.uid ?? '');
  const [copied, setCopied] = useState(false);
  const valid = UID_RULE.test(uid);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(me.uid);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false); // clipboard blocked: the UID is on screen to copy by hand
    }
  };

  return (
    <div className="space-y-4">
      <div className="clip-corner-sm flex items-center justify-between border border-line bg-panel-2 px-3 py-2">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-widest text-muted">Your UID</div>
          <div className="font-mono text-base tracking-wider">{me.uid}</div>
        </div>
        <button type="button" onClick={copy} className="clip-corner-sm border border-line px-2.5 py-1 text-xs font-bold uppercase">
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) actions.searchFriend(uid);
        }}
      >
        <label htmlFor="friend-uid" className="text-[10px] font-bold uppercase tracking-widest text-muted">
          Search by UID
        </label>
        <div className="mt-1 flex gap-2">
          <input
            id="friend-uid"
            inputMode="numeric"
            autoComplete="off"
            maxLength={9}
            placeholder="9-digit UID"
            value={uid}
            onChange={(e) => {
              setUid(e.target.value.replace(/\D/g, '').slice(0, 9));
              if (search) actions.clearFriendSearch();
            }}
            className="min-w-0 flex-1 border border-line bg-ink px-3 py-2 font-mono tracking-wider outline-none focus:border-accent"
          />
          <button
            type="submit"
            disabled={!valid || search?.pending}
            className="clip-corner-sm bg-accent px-4 font-display text-sm font-bold uppercase tracking-wider text-ink disabled:opacity-40"
          >
            {search?.pending ? '…' : 'Search'}
          </button>
        </div>
      </form>

      {search && !search.pending && (
        <div aria-live="polite">
          {search.player ? (
            <ul>
              <PlayerLine player={search.player} onOpen={actions.openProfile} sub={<span className="text-muted">· tap to inspect</span>}>
                <RelationButton player={search.player} actions={actions} />
              </PlayerLine>
            </ul>
          ) : (
            <p className="text-sm text-muted">No player has UID {search.uid}.</p>
          )}
        </div>
      )}
    </div>
  );
}

const ARENA_NAMES = Object.fromEntries(ARENAS.map((a) => [a.id, a.name.replace(/ Arena$/, '')]));

/** "just now", "5m ago", "3h ago", "2d ago". */
export function timeAgo(at, now = Date.now()) {
  const min = Math.floor((now - at) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)}h ago`;
  return `${Math.floor(min / (24 * 60))}d ago`;
}

/** Who you met in your last few matches: open their profile, or add them. */
function RecentPlayers({ recent, me, friends, blocked, actions }) {
  if (!recent || (recent.pending && !recent.players.length)) return <p className="p-3 text-sm text-muted">Loading…</p>;
  const blockedIds = new Set(blocked.map((b) => b.uid));
  return (
    <>
      {/* fresh names and who is online now, e.g. after a match or when you come back online */}
      <div className="mb-2 flex items-center justify-between text-[11px] text-muted">
        <span>Players from your last matches</span>
        <button type="button" onClick={() => actions.getRecent()} disabled={recent.pending} className="clip-corner-sm border border-line px-2 py-0.5 font-display font-bold uppercase tracking-wider text-fg/80 hover:border-accent disabled:opacity-50">
          {recent.pending ? '⟳ …' : '⟳ Refresh'}
        </button>
      </div>
      {!recent.players.length && <p className="p-3 text-sm text-muted">Players you meet in matches show up here, so you can add them as friends.</p>}
      <ul className="space-y-2">
      {recent.players.map((p) => {
        // Worked out from your lists now, so an Add or Accept you just did shows straight away.
        const relation = blockedIds.has(p.uid) ? 'blocked' : relationIn(friends, p.uid, me.uid);
        return (
          <PlayerLine
            key={p.uid}
            player={p}
            onOpen={actions.openProfile}
            sub={<span className="truncate text-muted">· {ARENA_NAMES[p.arena] ?? p.arena} · {timeAgo(p.lastPlayedAt)}</span>}
          >
            <RelationButton player={{ ...p, relation }} actions={actions} compact />
          </PlayerLine>
        );
      })}
      </ul>
    </>
  );
}

/** The one action that makes sense for this player right now. Also used on the result screen. */
export function RelationButton({ player, actions, compact = false }) {
  const pad = compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]';
  switch (player.relation) {
    case 'self':
      return <span className={`${pad} text-muted`}>You</span>;
    case 'friends':
      return <span className={`${pad} text-success`}>✓ Friends</span>;
    case 'blocked':
      return <span className={`${pad} text-muted`}>Blocked</span>;
    case 'outgoing':
      return <span className={`${pad} text-muted`}>Request sent</span>;
    case 'incoming':
      return (
        <button type="button" onClick={() => actions.respondFriend(player.uid, true)} className={`clip-corner-sm bg-accent font-display font-bold uppercase text-ink ${pad}`}>
          Accept
        </button>
      );
    default:
      return (
        <button
          type="button"
          onClick={() => actions.requestFriend(player.uid)}
          className={`clip-corner-sm border border-accent font-display font-bold uppercase text-accent hover:bg-accent/10 ${pad}`}
          aria-label={`Add ${player.username} as a friend`}
        >
          + Add
        </button>
      );
  }
}
