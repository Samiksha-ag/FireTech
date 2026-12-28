import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ARENAS, ROOM_FORMATS, ROOM_CARD, roomFormatById, languageName, normaliseRoomCode, ROOM_CODE_LENGTH, ROOM_CODE_RULE } from '@firetech/shared/constants';
import GameScreen from '../../components/GameScreen.jsx';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import { arenaLook } from '../modes/arenaLook.js';
import { LEVEL_LOOK, levelLook, canPlay } from '../modes/levelLook.js';
import { roomSeats, roomStartBlock, botsText, roomInviteState, invitable } from './roomText.js';
import { roomUrl, roomMessage } from '../../lib/roomLink.js';
import { whatsappUrl } from '../../lib/partyLink.js';

const FORMAT_HUE = { '1v1': '#ff5a1f', '2v2': '#14e0c8', '3v3': '#b06cff', '4v4': '#ffb400', ffa: '#4ade80' };

/**
 * Custom Rooms: host a private match for friends (or a whole class): pick a
 * format (1v1 to 4v4, or Free-for-all), share the code, pick sides, and start
 * with two or more players. Starting uses one Room Card. For fun and practice:
 * no XP, coins or rank.
 */
export default function RoomScreen({ me, profile, room, arenas, setup, actions, friends = null, recent = null, onStore = null, onClose }) {
  const open = ARENAS.filter((a) => arenas?.some((x) => x.id === a.id));
  const cards = profile?.roomCards ?? 0;
  return (
    <GameScreen title="Custom Room" icon="🔑" me={me} profile={profile} onClose={onClose}>
      {room ? <InRoom me={me} room={room} open={open} arenas={arenas} actions={actions} cards={cards} onStore={onStore} friends={friends} recent={recent} /> : <NoRoom setup={setup} open={open} arenas={arenas} actions={actions} cards={cards} onStore={onStore} />}
    </GameScreen>
  );
}

/** How many Room Cards you hold, and where to get more. */
function CardsLine({ cards, onStore, host = true }) {
  if (!host) return null;
  return (
    <div className={`clip-corner-sm flex items-center gap-2 border px-2 py-1 text-xs ${cards ? 'border-accent/50 bg-accent/5' : 'border-danger/60 bg-danger/10'}`}>
      <span aria-hidden className="text-base">🔑</span>
      <span className="min-w-0 flex-1 leading-tight">
        <b className="font-display uppercase tracking-wider">{cards} Room Card{cards === 1 ? '' : 's'}</b>
        <span className="block text-[10px] text-muted">One is used when you start a match · ◆ {ROOM_CARD.price} each</span>
      </span>
      {onStore && (
        <button type="button" onClick={onStore} className="clip-corner-sm shrink-0 border border-accent px-2 py-0.5 font-display text-[10px] font-bold uppercase text-accent hover:bg-accent/10">
          {cards ? 'Get more' : 'Buy ▸'}
        </button>
      )}
    </div>
  );
}

function NoRoom({ setup, open, arenas, actions, cards, onStore }) {
  const [settings, setSettings] = useState(() => ({
    format: '1v1',
    arena: open.some((a) => a.id === setup?.arena) ? setup.arena : (open[0]?.id ?? 'dsa'),
    language: null,
    topic: null,
    difficulty: null,
    bots: false,
  }));
  const [code, setCode] = useState('');
  const valid = ROOM_CODE_RULE.test(code);

  return (
    <div className="mx-auto grid max-w-4xl gap-3 md:grid-cols-2">
      <section className="clip-corner border-2 border-accent/70 bg-panel/90 p-3 lg:p-4">
        <h2 className="font-display text-xl font-bold uppercase tracking-wider text-accent">Host a room</h2>
        <p className="mb-2 text-xs text-fg/70">Pick a format and arena, share the code, and start once 2 or more friends are in. The room doesn't need to be full.</p>
        <Settings value={settings} onChange={(patch) => setSettings((s) => ({ ...s, ...patch }))} open={open} arenas={arenas} />
        <div className="mt-2">
          <CardsLine cards={cards} onStore={onStore} />
        </div>
        <button
          type="button"
          disabled={!open.length}
          onClick={() => actions.createRoom(settings)}
          className="clip-corner mt-3 w-full py-3 font-display text-lg font-bold uppercase tracking-[0.2em] text-ink disabled:opacity-40"
          style={{ background: 'linear-gradient(100deg, #ff5a1f, #ffb400)' }}
        >
          Create room
        </button>
      </section>

      <section className="clip-corner border-2 border-cyan/60 bg-panel/90 p-3 lg:p-4">
        <h2 className="font-display text-xl font-bold uppercase tracking-wider text-cyan">Join a room</h2>
        <p className="mb-2 text-xs text-fg/70">Got a code from the host? Type it here.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) actions.joinRoom(code);
          }}
          className="flex gap-2"
        >
          <input
            value={code}
            onChange={(e) => setCode(normaliseRoomCode(e.target.value).slice(0, ROOM_CODE_LENGTH))}
            placeholder="ABC123"
            aria-label="Room code"
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1 border-2 border-line bg-ink px-3 py-2 text-center font-mono text-2xl font-bold uppercase tracking-[0.35em] outline-none focus:border-cyan"
          />
          <button type="submit" disabled={!valid} className="clip-corner-sm bg-cyan px-4 font-display font-bold uppercase text-ink disabled:opacity-40">
            Join
          </button>
        </form>
        <p className="mt-4 border-l-2 border-accent/60 pl-2 text-[11px] text-fg/70">
          Custom matches are for fun and practice: no XP, coins, rank or mission progress. Battle Notes still show what to revise.
        </p>
      </section>
    </div>
  );
}

function InRoom({ me, room, open, arenas, actions, cards, onStore, friends, recent }) {
  const host = room.host === me.uid;
  const hostName = room.players.find((p) => p.uid === room.host)?.username ?? 'the host';
  const myTeam = room.players.find((p) => p.uid === me.uid)?.team ?? null;
  const blocked = roomStartBlock(room, host ? cards : 1);
  const groups = roomSeats(room);
  const format = roomFormatById(room.format);
  const look = { name: format?.name ?? room.format, hue: FORMAT_HUE[room.format] ?? '#ffb400' };
  // Small screens: the invite list slides in from the right. Wide ones keep it as a column.
  const [inviteOpen, setInviteOpen] = useState(false);
  const invitePanel = (fill, onClose = null) => <InvitePanel room={room} friends={friends} recent={recent} actions={actions} fill={fill} onClose={onClose} />;

  return (
    <div className="mx-auto grid h-full max-w-6xl gap-3 md:grid-cols-[minmax(200px,32%)_1fr] lg:grid-cols-[minmax(210px,26%)_1fr_minmax(230px,25%)]">
      <aside className="flex min-h-0 flex-col gap-2 overflow-y-auto pr-1">
        <CodeCard me={me} room={room} />
        <section className="clip-corner-sm border border-line bg-panel/90 p-2.5">
          <h3 className="mb-1 font-display text-xs font-bold uppercase tracking-[0.25em] text-muted">Match settings</h3>
          {host && !room.playing ? (
            <Settings value={room} players={room.players.length} onChange={(patch) => actions.setRoom({ format: room.format, arena: room.arena, language: room.language, topic: room.topic ?? null, difficulty: room.difficulty ?? null, bots: room.bots, ...patch })} open={open} arenas={arenas} />
          ) : (
            <p className="text-sm">
              <span style={{ color: look.hue }}>{look.name}</span> · {ARENAS.find((a) => a.id === room.arena)?.name ?? room.arena}
              {room.language ? ` · ${languageName(room.language)}` : ''}
              {` · ${topicTitle(arenas, room) ?? '🎲 Mix'} · ${levelLook(room.difficulty).name}`}
              <span className="block text-[11px] text-muted">{botsText(room)}. Only {hostName} can change this.</span>
            </p>
          )}
        </section>
        {host && !room.playing && <CardsLine cards={cards} onStore={onStore} />}
        <button type="button" onClick={actions.leaveRoom} className="text-left text-xs text-muted underline hover:text-danger">
          Leave the room
        </button>
      </aside>

      <section className="flex min-h-0 flex-col gap-2">
        {!room.playing && (
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="clip-corner-sm flex items-center justify-center gap-1.5 border border-accent/60 bg-accent/10 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-accent hover:bg-accent/20 lg:hidden"
          >
            ➕ Invite friends & recent players
          </button>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          <div className={`grid gap-2 ${groups.length === 2 ? 'grid-cols-2' : ''}`}>
            {groups.map((g) => (
              <div key={g.team ?? 'all'} className={`clip-corner-sm border bg-panel/80 p-2 ${g.team && g.team === myTeam ? 'border-success/70' : 'border-line'}`}>
                {g.team && (
                  <div className="mb-1 flex items-center justify-between">
                    <span className="font-display text-xs font-bold uppercase tracking-[0.2em]" style={{ color: look.hue }}>
                      Team {g.team}
                    </span>
                    {g.team !== myTeam && !room.playing && g.seats.some((s) => !s) && (
                      <button type="button" onClick={() => actions.pickRoomTeam(g.team)} className="font-display text-[11px] font-bold uppercase text-accent hover:underline">
                        Join team ▸
                      </button>
                    )}
                  </div>
                )}
                <ul className={`grid gap-1 ${g.team ? '' : 'grid-cols-2'}`}>
                  {g.seats.map((p, i) => (
                    <li key={p?.uid ?? `empty-${i}`} className="flex min-h-10 items-center gap-2 border border-line/70 bg-ink/50 px-2 py-1">
                      {p ? (
                        <>
                          <span className="overflow-hidden border border-line">
                            <CharacterAvatar characterId={p.characterId} size={30} />
                          </span>
                          <span className="min-w-0 flex-1 leading-tight">
                            <span className="block truncate text-sm font-bold">
                              {p.uid === room.host && <span title="Host">👑 </span>}
                              {p.username}
                              {p.uid === me.uid && <span className="text-accent"> · you</span>}
                            </span>
                            <span className="font-mono text-[10px] text-muted">LV {p.level}</span>
                          </span>
                          {host && p.uid !== me.uid && !room.playing && (
                            <button type="button" onClick={() => actions.kickFromRoom(p.uid)} aria-label={`Remove ${p.username}`} title="Remove from room" className="px-1 text-muted hover:text-danger">
                              ✕
                            </button>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-muted/70">{room.bots && room.format !== '1v1' ? 'Empty seat · a bot plays here' : 'Empty seat'}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {room.playing ? (
          <p className="clip-corner border border-accent bg-ink/80 py-3 text-center font-display font-bold uppercase tracking-wider text-accent">⚔ Match in progress</p>
        ) : host ? (
          <div>
            {blocked && (
              <p className="mb-1 text-center text-[11px] text-fg/75">
                {blocked}
                {cards < 1 && onStore && (
                  <button type="button" onClick={onStore} className="ml-2 font-display font-bold uppercase text-accent underline">
                    Buy a Room Card ▸
                  </button>
                )}
              </p>
            )}
            <button
              type="button"
              disabled={Boolean(blocked)}
              onClick={actions.startRoom}
              className="clip-corner w-full py-3 font-display text-2xl font-bold uppercase tracking-[0.25em] text-ink shadow-[0_0_30px_-6px] shadow-orange-500 disabled:opacity-40 disabled:shadow-none"
              style={{ background: 'linear-gradient(100deg, #f97316 0%, #fb923c 45%, #facc15 100%)' }}
            >
              ▶ Start {look.name} · {room.players.length}/{room.max}
            </button>
          </div>
        ) : (
          <p className="clip-corner border border-line bg-ink/80 py-3 text-center font-display text-sm font-bold uppercase tracking-wider text-muted">
            Waiting for {hostName} to start
          </p>
        )}
      </section>

      {/* wide screens: its own column on the right */}
      {!room.playing && <aside className="hidden min-h-0 lg:flex lg:flex-col">{invitePanel(true)}</aside>}

      {/* small screens: a list that slides in from the right */}
      <AnimatePresence>
        {inviteOpen && !room.playing && (
          <>
            <motion.button
              type="button"
              aria-label="Close the invite list"
              onClick={() => setInviteOpen(false)}
              className="fixed inset-0 z-40 bg-black/55 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
            <motion.aside
              className="fixed inset-y-0 right-0 z-40 flex w-[min(320px,86vw)] flex-col border-l border-accent/50 bg-ink/95 p-2 shadow-2xl backdrop-blur lg:hidden"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            >
              {invitePanel(true, () => setInviteOpen(false))}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

/** The room code, big enough to read out, with Copy and WhatsApp. */
function CodeCard({ me, room }) {
  const [copied, setCopied] = useState(false);
  const url = roomUrl(window.location.origin, room.code);
  const text = roomMessage({ username: me.username, code: room.code, url });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <section className="clip-corner-sm border-2 border-accent bg-panel/90 p-2.5 text-center">
      <p className="font-display text-[10px] font-bold uppercase tracking-[0.3em] text-muted">Room code</p>
      <p className="select-all font-mono text-4xl font-bold tracking-[0.25em] text-accent" aria-label={`Room code ${room.code.split('').join(' ')}`}>
        {room.code}
      </p>
      <p className="mb-2 text-[11px] text-fg/70">
        {room.players.length}/{room.max} players
      </p>
      <div className="grid grid-cols-2 gap-1.5">
        <a
          href={whatsappUrl(text)}
          target="_blank"
          rel="noopener noreferrer"
          className="clip-corner-sm py-1.5 font-display text-xs font-bold uppercase tracking-wider text-ink hover:brightness-110"
          style={{ background: 'linear-gradient(100deg, #25d366, #14e0c8)' }}
        >
          WhatsApp
        </a>
        <button type="button" onClick={copy} className="clip-corner-sm border border-accent py-1.5 font-display text-xs font-bold uppercase tracking-wider text-accent hover:bg-accent/10">
          {copied ? 'Copied ✓' : 'Copy link'}
        </button>
      </div>
    </section>
  );
}

const INVITE_TAG = {
  'in-room': { text: 'In room', cls: 'text-success' },
  invited: { text: 'Invited ✓', cls: 'text-accent' },
  full: { text: 'Room full', cls: 'text-muted' },
  busy: { text: 'In a match', cls: 'text-violet' },
  offline: { text: 'Offline', cls: 'text-muted' },
};

/** Ask friends, or players from your recent matches, into the room. */
function InvitePanel({ room, friends, recent, actions, fill = false, onClose = null }) {
  const [tab, setTab] = useState('friends');
  const pick = (t) => {
    setTab(t);
    if (t === 'recent') actions.getRecent?.();
  };
  const list = invitable(tab === 'friends' ? friends?.friends : recent?.players);
  const tabCls = (on) => `flex-1 py-1 font-display text-[11px] font-bold uppercase tracking-wider ${on ? 'bg-accent text-ink' : 'text-fg/75 hover:text-accent'}`;
  return (
    <section className={`clip-corner-sm border border-accent/50 bg-panel/90 p-2.5 ${fill ? 'flex min-h-0 flex-1 flex-col' : ''}`}>
      <div className="mb-1.5 flex items-center justify-between">
        <h3 className="font-display text-xs font-bold uppercase tracking-[0.25em] text-accent">➕ Invite players</h3>
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Close" className="px-1 text-lg leading-none text-muted hover:text-fg">
            ×
          </button>
        )}
      </div>
      <div className="mb-1.5 flex border border-line" role="tablist" aria-label="Invite from">
        <button type="button" role="tab" aria-selected={tab === 'friends'} onClick={() => pick('friends')} className={tabCls(tab === 'friends')}>
          👥 Friends
        </button>
        <button type="button" role="tab" aria-selected={tab === 'recent'} onClick={() => pick('recent')} className={tabCls(tab === 'recent')}>
          🕘 Recent
        </button>
      </div>
      {list.length === 0 ? (
        <p className="py-1 text-[11px] text-muted">{tab === 'friends' ? 'No friends yet. Add players from the Friends menu, or share the code.' : 'Players from your last matches show here.'}</p>
      ) : (
        <ul className={`space-y-1 overflow-y-auto pr-0.5 ${fill ? 'min-h-0 flex-1' : 'max-h-44'}`}>
          {list.map((p) => {
            const state = roomInviteState(p, room);
            return (
              <li key={p.uid} className={`flex items-center gap-2 border border-line/70 bg-ink/50 px-1.5 py-1 ${state === 'offline' ? 'opacity-55' : ''}`}>
                <span className="relative overflow-hidden border border-line">
                  <CharacterAvatar characterId={p.characterId} size={26} />
                </span>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-[13px] font-bold">{p.username}</span>
                  <span className="font-mono text-[10px] text-muted">LV {p.level ?? 0}</span>
                </span>
                {state === 'can' ? (
                  <button
                    type="button"
                    onClick={() => actions.inviteToRoom(p.uid)}
                    aria-label={`Invite ${p.username} to the room`}
                    className="clip-corner-sm border border-success px-2 py-0.5 font-display text-[11px] font-bold uppercase text-success hover:bg-success/10"
                  >
                    Invite
                  </button>
                ) : (
                  <span className={`text-[11px] ${INVITE_TAG[state].cls}`}>{INVITE_TAG[state].text}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** The room's topic by name, or null for the mix. */
function topicTitle(arenas, room) {
  return arenas?.find((a) => a.id === room.arena)?.topics?.find((t) => t.key === room.topic)?.title ?? null;
}

/** Format, arena, topic, language and bots: the host's controls (also used before the room exists). */
function Settings({ value, onChange, open, arenas, players = 1 }) {
  const offered = arenas?.find((a) => a.id === value.arena)?.languages ?? [];
  const here = arenas?.find((a) => a.id === value.arena) ?? null;
  const topics = here?.topics ?? [];
  const topicChip = (on) => `clip-corner-sm border px-2 py-0.5 font-display text-[11px] font-bold uppercase tracking-wider ${on ? 'border-cyan bg-cyan text-ink' : 'border-line bg-ink/60 text-fg/80 hover:border-cyan'}`;
  const chip = (on) => `clip-corner-sm border px-2 py-1 font-display text-xs font-bold uppercase tracking-wider disabled:opacity-35 ${on ? 'border-accent bg-accent text-ink' : 'border-line bg-ink/60 text-fg/80 hover:border-accent'}`;
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-5 gap-1" role="group" aria-label="Format">
        {ROOM_FORMATS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={value.format === f.id}
            disabled={players > f.max}
            title={players > f.max ? `Too many players for ${f.name}` : `${f.name}: up to ${f.max} players`}
            onClick={() => onChange({ format: f.id })}
            className={`${chip(value.format === f.id)} flex flex-col items-center px-1 leading-tight`}
            style={value.format === f.id ? { background: FORMAT_HUE[f.id], borderColor: FORMAT_HUE[f.id] } : undefined}
          >
            <span className="text-sm">{f.id === 'ffa' ? 'FFA' : f.name}</span>
            <span className="text-[9px] font-semibold normal-case tracking-normal opacity-80">{f.teams ? `${f.teams} teams` : `up to ${f.max}`}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Arena">
        {open.map((a) => (
          <button key={a.id} type="button" aria-pressed={value.arena === a.id} onClick={() => onChange({ arena: a.id, language: null, topic: null, difficulty: null })} className={chip(value.arena === a.id)}>
            <span style={{ color: value.arena === a.id ? undefined : arenaLook(a.id).hue }}>{arenaLook(a.id).icon}</span> {a.name.replace(' Arena', '')}
          </button>
        ))}
      </div>
      {topics.length > 0 && (
        <div className="flex max-h-[3.4rem] flex-wrap items-center gap-1 overflow-y-auto" role="group" aria-label="Topic">
          <span className="text-[10px] font-bold uppercase tracking-widest text-muted">Topic</span>
          <button type="button" aria-pressed={!value.topic} onClick={() => onChange({ topic: null, ...(canPlay(here?.counts, value.difficulty) ? {} : { difficulty: null }) })} className={topicChip(!value.topic)}>
            🎲 Mix
          </button>
          {topics.map((t) => (
            <button key={t.key} type="button" aria-pressed={value.topic === t.key} onClick={() => onChange({ topic: t.key, ...(canPlay(t.counts, value.difficulty) ? {} : { difficulty: null }) })} className={topicChip(value.topic === t.key)}>
              {t.title}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Question level">
        <span className="text-[10px] font-bold uppercase tracking-widest text-muted">Level</span>
        {LEVEL_LOOK.map((l) => {
          const counts = value.topic ? topics.find((t) => t.key === value.topic)?.counts : here?.counts;
          const ok = canPlay(counts, l.id);
          const on = (value.difficulty ?? null) === l.id;
          return (
            <button
              key={l.name}
              type="button"
              aria-pressed={on}
              disabled={!ok}
              title={ok ? l.blurb : `${l.name} is not open for this topic yet`}
              onClick={() => onChange({ difficulty: l.id })}
              className="clip-corner-sm border px-2 py-0.5 font-display text-[11px] font-bold uppercase tracking-wider disabled:opacity-35"
              style={on ? { background: l.hue, borderColor: l.hue, color: '#0d0d10' } : { borderColor: 'var(--color-line)', color: l.hue }}
            >
              {l.name}
            </button>
          );
        })}
      </div>
      {offered.length > 0 && (
        <div className="flex flex-wrap gap-1" role="group" aria-label="Code language">
          <button type="button" aria-pressed={!value.language} onClick={() => onChange({ language: null })} className={chip(!value.language)}>
            No code
          </button>
          {offered.map((l) => (
            <button key={l} type="button" aria-pressed={value.language === l} onClick={() => onChange({ language: l })} className={chip(value.language === l)}>
              {languageName(l)}
            </button>
          ))}
        </div>
      )}
      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" checked={value.bots} onChange={(e) => onChange({ bots: e.target.checked })} className="size-4 accent-[#ffb400]" />
        Fill with bots
        <span className="text-[11px] text-muted">· {botsText(value)}</span>
      </label>
    </div>
  );
}
