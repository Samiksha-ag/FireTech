import { useState } from 'react';
import { ARENAS, PRESENCE, characterById } from '@firetech/shared/constants';
import { relationIn } from '../../realtime/matchReducer.js';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import { STATUS, sortFriends } from './friendsText.js';
import { inviteState, timeAgo, Requests, AddFriend } from './FriendsPanel.jsx';

const ARENA_NAMES = Object.fromEntries(ARENAS.map((a) => [a.id, a.name.replace(/ Arena$/, '')]));

/**
 * The lobby's friends column, opened by the arrow under the top-right icons.
 * It takes the place of the event cards in the lobby's right column, above the
 * match card and Play. Two icon tabs (friends, recent players), a small
 * toolbar, one coloured row per player with a + inside it (invite a friend to
 * your team, or add a recent player as a friend), and the leaderboard at the
 * bottom. Tapping a friend offers Inspect and Remove friend.
 */
export default function FriendsSide({ me, friends, blocked = [], recent = null, search, party, actions, onLeaderboard = null, onClose }) {
  const [view, setView] = useState('friends'); // friends | recent | requests | add
  const [menu, setMenu] = useState(null); // the friend whose options are open
  const list = sortFriends(friends?.friends ?? []);
  const online = list.filter((f) => f.status !== PRESENCE.OFFLINE).length;
  const incoming = friends?.incoming ?? [];
  const blockedIds = new Set(blocked.map((b) => b.uid));

  const pick = (id) => {
    setView(id);
    setMenu(null);
    if (id === 'recent' && !recent?.pending) actions.getRecent(); // fresh each time: you may have just played
  };

  return (
    <div className="relative flex h-full flex-col">
      {/* the tab on the left edge folds the column away again */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close friends"
        className="absolute -left-6 top-1/2 grid h-14 w-6 -translate-y-1/2 place-items-center border border-r-0 border-line bg-[#15151b]/95 text-lg font-bold text-fg/80 hover:text-accent"
      >
        ›
      </button>

      <div className="grid shrink-0 grid-cols-2 border-b border-line" role="tablist" aria-label="Friends sections">
        {[
          { id: 'friends', icon: '👥', label: 'Friends', note: online },
          { id: 'recent', icon: '🕒', label: 'Recent players' },
        ].map((t) => {
          const on = view === t.id || (t.id === 'friends' && (view === 'requests' || view === 'add'));
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={on}
              aria-label={t.label}
              title={t.label}
              onClick={() => pick(t.id)}
              className={`relative flex items-center justify-center gap-1 py-1 text-sm lg:py-2 lg:text-lg ${on ? 'bg-accent/15 text-accent' : 'text-fg/60 hover:text-fg'}`}
            >
              <span aria-hidden>{t.icon}</span>
              {t.note > 0 && <span className="font-mono text-[10px] text-success lg:text-xs">{t.note}</span>}
              {on && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-accent" />}
            </button>
          );
        })}
      </div>

      <div className="flex shrink-0 items-center gap-1 border-b border-line/60 px-1.5 py-0.5 lg:gap-1.5 lg:px-2 lg:py-1">
        <span className="flex min-w-0 flex-1 items-center gap-1 truncate text-[10px] text-muted lg:text-xs">
          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-success" />
          {view === 'recent' ? 'Last matches' : `${online} online`}
        </span>
        {incoming.length > 0 && (
          <ToolButton label={`${incoming.length} friend requests`} on={view === 'requests'} onClick={() => setView(view === 'requests' ? 'friends' : 'requests')}>
            <span className="font-mono text-[10px] text-danger lg:text-xs">✉ {incoming.length}</span>
          </ToolButton>
        )}
        {/* friends update live; recent players are fetched, so they get a refresh */}
        {view === 'recent' && (
          <ToolButton label="Refresh recent players" onClick={() => actions.getRecent()} disabled={recent?.pending}>
            ⟳
          </ToolButton>
        )}
        <ToolButton label="Find a player by UID" on={view === 'add'} onClick={() => setView(view === 'add' ? 'friends' : 'add')}>
          🔍
        </ToolButton>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-1 lg:p-1.5" role="tabpanel">
        {!friends ? (
          <p className="p-2 text-xs text-muted">Loading…</p>
        ) : view === 'requests' ? (
          <Requests incoming={incoming} outgoing={friends.outgoing ?? []} blocked={blocked} actions={actions} />
        ) : view === 'add' ? (
          <AddFriend me={me} search={search} actions={actions} />
        ) : view === 'recent' ? (
          !recent || (recent.pending && !recent.players.length) ? (
            <p className="p-2 text-xs text-muted">Loading…</p>
          ) : recent.players.length === 0 ? (
            <p className="p-2 text-xs text-muted">Players you meet in matches show up here, so you can add them as friends.</p>
          ) : (
            <ul className="space-y-1">
              {recent.players.map((p) => (
                <Row key={p.uid} player={p} sub={`${ARENA_NAMES[p.arena] ?? p.arena} · ${timeAgo(p.lastPlayedAt)}`} subClass="text-fg/60" onTap={() => actions.openProfile(p.uid)}>
                  <RecentAction player={p} relation={blockedIds.has(p.uid) ? 'blocked' : relationIn(friends, p.uid, me.uid)} actions={actions} />
                </Row>
              ))}
            </ul>
          )
        ) : list.length === 0 ? (
          <div className="p-2 text-xs text-muted">
            <p>No friends yet. Add players you met in a match, or find a friend by UID.</p>
            <button type="button" onClick={() => setView('add')} className="mt-2 border border-accent px-2 py-1 font-display text-[11px] font-bold uppercase tracking-wider text-accent">
              🔍 Find a player
            </button>
          </div>
        ) : (
          <ul className="space-y-1">
            {list.map((f) => {
              const s = STATUS[f.status] ?? STATUS[PRESENCE.OFFLINE];
              const open = menu === f.uid;
              return (
                <Row
                  key={f.uid}
                  player={f}
                  sub={s.label}
                  subClass={s.text}
                  dim={f.status === PRESENCE.OFFLINE}
                  open={open}
                  onTap={() => setMenu(open ? null : f.uid)}
                  menu={
                    open && (
                      <div className="flex gap-1 pt-1">
                        <MenuButton
                          onClick={() => {
                            setMenu(null);
                            actions.openProfile(f.uid);
                          }}
                        >
                          👁 Inspect
                        </MenuButton>
                        <MenuButton
                          danger
                          onClick={() => {
                            setMenu(null);
                            actions.removeFriend(f.uid);
                          }}
                        >
                          ✕ Remove friend
                        </MenuButton>
                      </div>
                    )
                  }
                >
                  <FriendAction friend={f} state={inviteState(f, me, party)} actions={actions} />
                </Row>
              );
            })}
          </ul>
        )}
      </div>

      {onLeaderboard && (
        <button
          type="button"
          onClick={onLeaderboard}
          className="flex shrink-0 items-center justify-center gap-1.5 border-t border-line bg-fg/90 py-1 font-display text-xs font-bold uppercase tracking-widest text-ink hover:bg-fg lg:py-1.5 lg:text-sm"
        >
          <span aria-hidden>📊</span> Leaderboard
        </button>
      )}
    </div>
  );
}

function ToolButton({ label, on = false, disabled = false, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`grid h-5 min-w-5 place-items-center border px-1 text-[11px] disabled:opacity-40 lg:h-7 lg:min-w-7 lg:text-sm ${on ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-ink/70 text-fg/80 hover:border-accent'}`}
    >
      {children}
    </button>
  );
}

function MenuButton({ danger = false, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 border px-1.5 py-1 font-display text-[10px] font-bold uppercase tracking-wider lg:text-xs ${danger ? 'border-danger/60 bg-danger/15 text-danger hover:bg-danger/30' : 'border-line bg-ink/80 text-fg hover:border-accent hover:text-accent'}`}
    >
      {children}
    </button>
  );
}

/** One player: a bar in their character's colours (avatar, name, status) with the + (or a status sign) at its end. */
function Row({ player, sub, subClass, dim = false, open = false, onTap, menu = null, children }) {
  const c = characterById(player.characterId);
  return (
    <li>
      <div
        className={`flex items-center gap-1 border py-0.5 pl-0.5 pr-1 ${dim ? 'opacity-75' : ''}`}
        style={{ borderColor: open ? c.primary : `${c.primary}66`, background: `linear-gradient(100deg, ${c.secondary}, ${c.primary}44 70%, #17171c)` }}
      >
        <button type="button" onClick={onTap} aria-label={`${player.username}: options`} className="flex min-w-0 flex-1 items-center gap-1.5 text-left hover:brightness-125">
          <span className={`shrink-0 border ${dim ? 'grayscale-[60%]' : ''}`} style={{ borderColor: c.primary }}>
            <CharacterAvatar characterId={player.characterId} size={26} className="lg:size-[34px]" />
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate font-display text-[12px] font-bold uppercase tracking-wide text-white lg:text-sm">{player.username}</span>
            <span className={`block truncate text-[9px] lg:text-[11px] ${subClass}`}>{sub}</span>
          </span>
        </button>
        <span className="grid w-6 shrink-0 place-items-center lg:w-8">{children}</span>
      </div>
      {menu}
    </li>
  );
}

const PLUS = 'grid size-6 place-items-center border text-base font-bold leading-none lg:size-7 lg:text-lg';

/** + invites an online friend to your team; otherwise a small sign of where they stand. */
function FriendAction({ friend, state, actions }) {
  if (state === 'can') {
    return (
      <button type="button" onClick={() => actions.inviteToParty(friend.uid)} aria-label={`Invite ${friend.username} to your team`} title="Invite to your team" className={`${PLUS} border-success/70 bg-success/20 text-success hover:bg-success/35`}>
        +
      </button>
    );
  }
  if (state === 'invited') return <span className="text-xs text-muted" title="Invite sent">⏳</span>;
  if (state === 'member') return <span className="text-xs text-success" title="In your team">★</span>;
  return null;
}

/** For a recent player: + adds them as a friend, ✓ accepts their request, or a sign that you already are friends. */
function RecentAction({ player, relation, actions }) {
  if (relation === 'incoming') {
    return (
      <button type="button" onClick={() => actions.respondFriend(player.uid, true)} aria-label={`Accept ${player.username}'s friend request`} title="Accept" className={`${PLUS} border-accent bg-accent text-ink`}>
        ✓
      </button>
    );
  }
  if (relation === 'none' || !relation) {
    return (
      <button type="button" onClick={() => actions.requestFriend(player.uid)} aria-label={`Add ${player.username} as a friend`} title="Add friend" className={`${PLUS} border-accent/70 bg-accent/15 text-accent hover:bg-accent/30`}>
        +
      </button>
    );
  }
  if (relation === 'friends') return <span className="text-xs text-success" title="Friends">✓</span>;
  if (relation === 'outgoing') return <span className="text-xs text-muted" title="Request sent">⏳</span>;
  return null;
}
