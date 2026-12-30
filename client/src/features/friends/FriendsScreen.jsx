import { useEffect, useState } from 'react';
import { ARENAS, MAX_FRIENDS, PRESENCE, characterById, rankFor } from '@firetech/shared/constants';
import { relationIn } from '../../realtime/matchReducer.js';
import GameScreen from '../../components/GameScreen.jsx';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import RankBadge from '../../components/RankBadge.jsx';
import { STATUS, sortFriends } from './friendsText.js';
import { inviteState, timeAgo } from './FriendsPanel.jsx';

const ARENA_NAMES = Object.fromEntries(ARENAS.map((a) => [a.id, a.name.replace(/ Arena$/, '')]));
const UID_RULE = /^\d{9}$/;

/**
 * The Friends page, opened by the 👥 icon at the top of the lobby. Two tabs on
 * the left: Game Friends (requests you got, then every friend in a wide row
 * with their status and a + to invite them) and Add (find a player by UID, the
 * requests you sent, and people you met in matches). Tapping a friend offers
 * Inspect and Remove friend.
 */
export default function FriendsScreen({ me, profile, friends, blocked = [], recent = null, search = null, party = null, actions, onClose }) {
  const [tab, setTab] = useState('friends');
  const incoming = friends?.incoming ?? [];
  return (
    <GameScreen
      title="Friends"
      icon="👥"
      me={me}
      profile={profile}
      onClose={onClose}
      tabs={[
        { id: 'friends', label: 'Game Friends', badge: incoming.length || null },
        { id: 'add', label: 'Add' },
      ]}
      tab={tab}
      onTab={setTab}
      bodyClassName="flex flex-col"
      scroll={false}
    >
      {!friends ? (
        <p className="p-3 text-sm text-muted">Loading…</p>
      ) : tab === 'friends' ? (
        <GameFriends me={me} friends={friends} party={party} actions={actions} onAdd={() => setTab('add')} />
      ) : (
        <AddTab me={me} friends={friends} blocked={blocked} recent={recent} search={search} actions={actions} />
      )}
    </GameScreen>
  );
}

function GameFriends({ me, friends, party, actions, onAdd }) {
  const [menu, setMenu] = useState(null); // the friend whose options are open
  const list = sortFriends(friends.friends ?? []);
  const online = list.filter((f) => f.status !== PRESENCE.OFFLINE).length;
  const incoming = friends.incoming ?? [];

  return (
    <>
      <Bar>
        <span className="font-display text-sm font-bold uppercase tracking-wider lg:text-base">
          Friends <span className="font-mono text-accent">{list.length}</span>
          <span className="font-mono text-muted">/{MAX_FRIENDS}</span>
        </span>
        <span className="flex items-center gap-1.5 text-xs text-muted lg:text-sm">
          <span aria-hidden className="size-2 rounded-full bg-success" /> {online} online
        </span>
      </Bar>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {incoming.length > 0 && (
          <Section title={`Friend requests · ${incoming.length}`}>
            {incoming.map((p) => (
              <Row key={p.uid} player={p} status={<span className="text-accent">Wants to be friends</span>} onTap={() => actions.openProfile(p.uid)}>
                <IconButton label={`Accept ${p.username}`} tone="accent" onClick={() => actions.respondFriend(p.uid, true)}>
                  ✓
                </IconButton>
                <IconButton label={`Decline ${p.username}`} tone="muted" onClick={() => actions.respondFriend(p.uid, false)}>
                  ✕
                </IconButton>
              </Row>
            ))}
          </Section>
        )}

        {list.length === 0 ? (
          <div className="p-3 text-sm text-muted">
            <p>No friends yet. Add players you met in a match, or find a friend by UID.</p>
            <button type="button" onClick={onAdd} className="clip-corner-sm mt-3 border border-accent px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-accent">
              + Add friends
            </button>
          </div>
        ) : (
          <ul className="space-y-1.5 lg:space-y-2">
            {list.map((f) => {
              const s = STATUS[f.status] ?? STATUS[PRESENCE.OFFLINE];
              const open = menu === f.uid;
              return (
                <Row
                  key={f.uid}
                  player={f}
                  dim={f.status === PRESENCE.OFFLINE}
                  open={open}
                  onTap={() => setMenu(open ? null : f.uid)}
                  status={
                    <span className={`flex items-center gap-1.5 ${s.text}`}>
                      <span aria-hidden className={`size-2 rounded-full ${s.dot}`} /> {s.label}
                    </span>
                  }
                  menu={
                    open && (
                      <div className="flex justify-end gap-1.5 pt-1">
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
    </>
  );
}

function AddTab({ me, friends, blocked, recent, search, actions }) {
  const [uid, setUid] = useState(search?.uid ?? '');
  const [copied, setCopied] = useState(false);
  const valid = UID_RULE.test(uid);
  const blockedIds = new Set(blocked.map((b) => b.uid));
  const relation = (p) => (blockedIds.has(p.uid) ? 'blocked' : relationIn(friends, p.uid, me.uid));
  const outgoing = friends.outgoing ?? [];

  // People you may know come from your last matches: fetched fresh each time the tab opens.
  useEffect(() => {
    actions.getRecent();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once per visit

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
    <>
      <form
        className="mb-2 flex shrink-0 items-center gap-1.5 lg:mb-3 lg:gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) actions.searchFriend(uid);
        }}
      >
        <input
          aria-label="Player UID"
          inputMode="numeric"
          autoComplete="off"
          maxLength={9}
          placeholder="Enter a 9-digit UID to search"
          value={uid}
          onChange={(e) => {
            setUid(e.target.value.replace(/\D/g, '').slice(0, 9));
            if (search) actions.clearFriendSearch();
          }}
          className="h-9 min-w-0 flex-1 border border-line bg-ink/80 px-3 font-mono text-sm tracking-wider outline-none focus:border-accent lg:h-11 lg:text-base"
        />
        <button
          type="submit"
          disabled={!valid || search?.pending}
          aria-label="Search"
          title="Search"
          className="grid size-9 shrink-0 place-items-center bg-accent text-base text-ink disabled:opacity-40 lg:size-11 lg:text-lg"
        >
          {search?.pending ? (
            '…'
          ) : (
            <svg aria-hidden viewBox="0 0 24 24" className="size-5 lg:size-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m15.5 15.5 5 5" />
            </svg>
          )}
        </button>
        <button
          type="button"
          onClick={() => actions.getRecent()}
          disabled={recent?.pending}
          aria-label="Refresh people you may know"
          title="Refresh"
          className="grid size-9 shrink-0 place-items-center border border-line bg-ink/80 text-lg text-fg/85 hover:border-accent disabled:opacity-40 lg:size-11 lg:text-xl"
        >
          ⟳
        </button>
        <button
          type="button"
          onClick={copy}
          title="Copy your UID to share it"
          className="clip-corner-sm hidden h-9 shrink-0 items-center gap-1.5 border border-line bg-ink/80 px-2.5 text-xs hover:border-accent sm:flex lg:h-11 lg:text-sm"
        >
          <span className="text-muted">Your UID</span>
          <span className="font-mono tracking-wider">{me.uid}</span>
          <span className="font-bold uppercase text-accent">{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </form>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {search && !search.pending && (
          <Section title="Search result" live>
            {search.player ? (
              <Row player={search.player} status={<span className="text-fg/60">UID {search.player.uid}</span>} onTap={() => actions.openProfile(search.player.uid)}>
                <AddAction player={search.player} relation={search.player.relation === 'blocked' || search.player.relation === 'self' ? search.player.relation : relation(search.player)} actions={actions} />
              </Row>
            ) : (
              <p className="px-1 text-sm text-muted">No player has UID {search.uid}.</p>
            )}
          </Section>
        )}

        {outgoing.length > 0 && (
          <Section title={`Requests sent · ${outgoing.length}`}>
            {outgoing.map((p) => (
              <Row key={p.uid} player={p} status={<span className="text-muted">Waiting for them</span>} onTap={() => actions.openProfile(p.uid)}>
                <IconButton label={`Cancel the request to ${p.username}`} tone="muted" onClick={() => actions.removeFriend(p.uid)}>
                  ✕
                </IconButton>
              </Row>
            ))}
          </Section>
        )}

        <Section title="People you may know">
          {!recent || (recent.pending && !recent.players.length) ? (
            <p className="px-1 text-sm text-muted">Loading…</p>
          ) : recent.players.length === 0 ? (
            <p className="px-1 text-sm text-muted">Players you meet in matches show up here, so you can add them as friends.</p>
          ) : (
            recent.players.map((p) => (
              <Row key={p.uid} player={p} status={<span className="text-fg/60">{`${ARENA_NAMES[p.arena] ?? p.arena} · ${timeAgo(p.lastPlayedAt)}`}</span>} onTap={() => actions.openProfile(p.uid)}>
                <AddAction player={p} relation={relation(p)} actions={actions} />
              </Row>
            ))
          )}
        </Section>

        {blocked.length > 0 && (
          <Section title={`Blocked · ${blocked.length}`}>
            {blocked.map((p) => (
              <Row key={p.uid} player={p} dim status={<span className="text-muted">Blocked</span>} onTap={() => actions.openProfile(p.uid)}>
                <button type="button" onClick={() => actions.unblockPlayer(p.uid)} className="border border-line bg-ink/80 px-2 py-1 text-[11px] font-bold uppercase text-fg/80 hover:border-accent lg:text-xs">
                  Unblock
                </button>
              </Row>
            ))}
          </Section>
        )}
      </div>
    </>
  );
}

function Bar({ children }) {
  return <div className="clip-corner-sm mb-2 flex shrink-0 items-center justify-between gap-2 border border-line bg-ink/70 px-3 py-1.5 lg:mb-3 lg:py-2">{children}</div>;
}

function Section({ title, live = false, children }) {
  return (
    <section className="mb-3 lg:mb-4" aria-live={live ? 'polite' : undefined}>
      <h3 className="mb-1.5 font-display text-[11px] font-bold uppercase tracking-widest text-muted lg:text-xs">{title}</h3>
      <ul className="space-y-1.5 lg:space-y-2">{children}</ul>
    </section>
  );
}

/**
 * One player across the page: their name plate in their character's colours
 * (avatar, name, level), their rank, their status, and the buttons at the end.
 */
function Row({ player, status, dim = false, open = false, onTap, menu = null, children }) {
  const c = characterById(player.characterId);
  const rank = player.rating != null ? rankFor(player.rating) : null;
  return (
    <li>
      <div className={`flex items-center border ${dim ? 'opacity-75' : ''}`} style={{ borderColor: open ? c.primary : `${c.primary}55`, background: 'linear-gradient(90deg, #17171cee, #101014dd)' }}>
        <button type="button" onClick={onTap} aria-label={`${player.username}: options`} className="flex min-w-0 flex-1 items-center gap-2 text-left hover:brightness-125 lg:gap-3">
          <span
            className="flex w-[52%] min-w-0 shrink-0 items-center gap-2 py-1 pl-1 pr-3 sm:w-[44%] lg:gap-3 lg:py-1.5"
            style={{ background: `linear-gradient(100deg, ${c.secondary}, ${c.primary}66 75%, transparent)` }}
          >
            <span className={`shrink-0 border-2 ${dim ? 'grayscale-[60%]' : ''}`} style={{ borderColor: c.primary }}>
              <CharacterAvatar characterId={player.characterId} size={34} className="lg:size-[46px]" />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-display text-sm font-bold uppercase tracking-wide text-white lg:text-lg">{player.username}</span>
              {player.level != null && <span className="font-mono text-[10px] font-bold text-accent lg:text-xs">LV {player.level}</span>}
            </span>
          </span>
          {rank && (
            <span className="hidden shrink-0 items-center gap-1.5 text-xs text-fg/80 md:flex lg:text-sm">
              <RankBadge rating={player.rating} size={20} />
              {rank.label}
            </span>
          )}
          <span className="ml-auto min-w-0 truncate pr-2 text-right text-[11px] lg:pr-4 lg:text-sm">{status}</span>
        </button>
        <span className="flex shrink-0 items-center gap-1.5 border-l border-line/60 px-2 lg:gap-2 lg:px-3">{children}</span>
      </div>
      {menu}
    </li>
  );
}

const TONES = {
  success: 'border-success/70 bg-success/20 text-success hover:bg-success/35',
  accent: 'border-accent bg-accent/20 text-accent hover:bg-accent/35',
  muted: 'border-line bg-ink/80 text-fg/70 hover:border-danger hover:text-danger',
};

function IconButton({ label, tone, onClick, children }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={`grid size-8 place-items-center border text-lg font-bold leading-none lg:size-10 lg:text-xl ${TONES[tone]}`}>
      {children}
    </button>
  );
}

/** A sign that fits in the place of a button, so every row ends at the same line. */
function Sign({ title, className = '', children }) {
  return (
    <span title={title} aria-label={title} className={`grid size-8 place-items-center text-sm lg:size-10 lg:text-base ${className}`}>
      {children}
    </span>
  );
}

function MenuButton({ danger = false, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`border px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider lg:text-sm ${danger ? 'border-danger/60 bg-danger/15 text-danger hover:bg-danger/30' : 'border-line bg-ink/80 text-fg hover:border-accent hover:text-accent'}`}
    >
      {children}
    </button>
  );
}

/** + invites an online friend to your team; otherwise a sign of where they stand. */
function FriendAction({ friend, state, actions }) {
  if (state === 'can') {
    return (
      <IconButton label={`Invite ${friend.username} to your team`} tone="success" onClick={() => actions.inviteToParty(friend.uid)}>
        +
      </IconButton>
    );
  }
  if (state === 'invited') return <Sign title="Invite sent" className="text-muted">⏳</Sign>;
  if (state === 'member') return <Sign title="In your team" className="text-success">★</Sign>;
  return <Sign title={friend.status === PRESENCE.IN_MATCH ? 'In a match' : friend.status === PRESENCE.ONLINE ? 'Team is full' : 'Offline'} />; // keeps the column lined up
}

/** For someone who isn't your friend yet: + sends a request, ✓ accepts theirs, or a sign of where you stand. */
function AddAction({ player, relation, actions }) {
  if (relation === 'incoming') {
    return (
      <IconButton label={`Accept ${player.username}'s friend request`} tone="accent" onClick={() => actions.respondFriend(player.uid, true)}>
        ✓
      </IconButton>
    );
  }
  if (relation === 'none' || !relation) {
    return (
      <IconButton label={`Add ${player.username} as a friend`} tone="accent" onClick={() => actions.requestFriend(player.uid)}>
        +
      </IconButton>
    );
  }
  if (relation === 'friends') return <Sign title="Friends" className="text-success">✓</Sign>;
  if (relation === 'outgoing') return <Sign title="Request sent" className="text-muted">⏳</Sign>;
  if (relation === 'self') return <Sign title="You" className="text-muted">You</Sign>;
  return <Sign title="Blocked" className="text-muted">⛔</Sign>;
}
