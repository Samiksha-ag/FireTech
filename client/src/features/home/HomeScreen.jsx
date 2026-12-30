import { useEffect, useReducer, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ARENAS, MATCHMAKING, EMOTE_PLAY_MS, PRESENCE, characterById, languageName, mailBadge } from '@firetech/shared/constants';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import { sortFriends } from '../friends/friendsText.js';
import ProfileCard from './ProfileCard.jsx';
import LobbyStage, { LobbyScenery } from './LobbyStage.jsx';
import { levelLook } from '../modes/levelLook.js';
import { stageSlots, partyCapacity, seatMenu, notReadyCount, modeForInvite } from './lobbyText.js';
import EmotePicker from './EmotePicker.jsx';
import { matchChoice } from './matchChoice.js';
import { arenaLook, modeLook } from '../modes/arenaLook.js';
import SoundToggle from '../../components/SoundToggle.jsx';
import InstallButton from '../../components/InstallButton.jsx';
import LoginPopup from '../missions/LoginPopup.jsx';
import { claimableCount } from '../missions/missionsText.js';
import { passClaimable, tierProgress } from '../pass/passText.js';
import { useNow } from '../../lib/useNow.js';
import { openFriends } from '../../lib/uiEvents.js';
import FriendsSide from '../friends/FriendsSide.jsx';
import FindPlayer from '../friends/FindPlayer.jsx';
import { loadLanguages } from '../../lib/preferences.js';
import { VoiceEngine } from '../../realtime/voice.js';
import { useVoice } from '../chat/useVoice.js';
import { voiceBlocked, voiceSteps, micOf } from '../chat/chatText.js';
import { relationIn } from '../../realtime/matchReducer.js';

/** Real people only, straight from the server: never padded, bots never counted. */
export function onlineText({ online, inMatch, searching }) {
  const parts = [`${online} ${online === 1 ? 'player' : 'players'} online`];
  if (inMatch) parts.push(`${inMatch} in a match`);
  if (searching) parts.push(`${searching} searching`);
  return parts.join(' · ');
}

/**
 * The lobby, one full screen like a game's: you top left, menus down the left,
 * your character turning in the middle, and the match you'll play with PLAY at
 * the bottom right. Modes, characters, learning and events open their own pages.
 */
export default function HomeScreen({ me, profile, arenas, screen, queue, party, onLeaveParty, onLeaveGroup = null, partyChat = null, setup, onQueue, onLeaveQueue, onSignOut, onOpenAccount = null, online = null, cup = null, warOpen = false, showdown = null, showdownEntry = null, onOpenProfile = null, onOpen, voiceEngine = null, voice = null, friends = null, friendsSide = null, onAddFriend = null, onKick = null, onPromote = null, onReady = null, chatLast = null, emotes = {}, onEmote = null, room = null, mail = null, pass = null, missions = null, onClaimReward = null }) {
  const [chatOpen, setChatOpen] = useState(false);
  const [sideOpen, setSideOpen] = useState(false); // the friends column, from the arrow
  const [finding, setFinding] = useState(false);
  const calm = useReducedMotion();
  const choice = matchChoice({ setup, profile, arenas, party, languages: loadLanguages() });
  const { arena, mode, tier, offered, language, characterId, level, topic, difficulty } = choice;
  const character = characterById(characterId);
  const look = arenaLook(arena);
  const modeInfo = modeLook(mode);
  const searching = screen === 'queue';
  // In a party only the leader starts the search; everyone else waits for them.
  const leader = party ? party.members.find((m) => m.uid === party.leader) : null;
  const follower = Boolean(party && party.leader !== me.uid);
  const arenaName = ARENAS.find((a) => a.id === arena)?.name.replace(' Arena', '') ?? arena;
  // The mode sets the room: Solo is just you, Duo has one seat to invite into, Squad three.
  const capacity = partyCapacity(mode);
  // Emotes playing on the stage: drawn from the time now, and redrawn when the last one ends.
  const [, redraw] = useReducer((n) => n + 1, 0);
  const now = Date.now();
  useEffect(() => {
    const ends = Object.values(emotes).map((e) => e.at + EMOTE_PLAY_MS - Date.now()).filter((ms) => ms > 0);
    if (!ends.length) return undefined;
    const timer = setTimeout(redraw, Math.max(...ends) + 30);
    return () => clearTimeout(timer);
  }, [emotes]);
  // Solo still shows one open seat: inviting a friend from it moves the lobby to Duo.
  const stageSeats = capacity === 1 && !follower ? 2 : capacity;
  const slots = stageSlots({ me, party, characterId, level, capacity: stageSeats, outfit: profile?.outfit ?? null, emotes, now });
  const full = follower || !modeForInvite(mode, party);
  const side = sideOpen && !searching && Boolean(friendsSide);
  useEffect(() => {
    if (!side) return undefined;
    const onKey = (e) => e.key === 'Escape' && !document.querySelector('[aria-modal="true"]') && setSideOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [side]);
  // Leave the group: shown in Duo and Squad (even before anyone joins) and in any party; never in Solo.
  const canLeave = Boolean(party ? onLeaveGroup ?? onLeaveParty : onLeaveGroup && mode !== 'solo' && !searching);
  // Ready: every member but the leader taps it before the leader can start.
  const waitingOn = notReadyCount(party);
  const iAmReady = Boolean(party?.ready?.includes(me.uid));
  const go = (page) => () => onOpen(page);

  // Party voice: the mic and speaker by your nameplate, your teammates' mics by theirs.
  const v = useVoice(voiceEngine);
  const teamed = (party?.members.length ?? 1) > 1;
  useEffect(() => {
    if (teamed) voiceEngine?.resume(); // back from a match with voice on: rejoin the party's voice
  }, [voiceEngine, teamed]);
  const tapVoice = (button) => {
    for (const [op, arg] of voiceSteps(v, button)) {
      if (op === 'join') voiceEngine.join(arg);
      else if (op === 'mute') voiceEngine.setMuted(arg);
      else if (op === 'speaker') voiceEngine.setSpeaker(arg);
      else if (op === 'leave') voiceEngine.leave();
    }
  };
  const whyNot = voiceBlocked({ level, supported: VoiceEngine.supported(), channel: 'party' });
  const lobbyVoice = {
    state: v,
    blocked: !voiceEngine ? 'Voice is not ready' : !teamed ? 'Invite a friend to your party first, then talk here.' : whyNot,
    onTap: tapVoice,
    micOf: (uid) => micOf(voice, uid),
    linkOf: (uid) => v.links[uid] ?? null,
  };

  // Tap a teammate: Inspect and Add friend (if you aren't friends yet); the leader also gets Make leader and Kick out.
  const iLead = Boolean(party && party.leader === me.uid);
  const seatActions = party
    ? {
        menuFor: (uid) =>
          seatMenu({ relation: friends ? relationIn(friends, uid, me.uid) : 'friends', iLead: iLead && Boolean(onKick) }).filter(
            (item) => (item !== 'inspect' || onOpenProfile) && ((item !== 'add' && item !== 'accept') || onAddFriend) && (item !== 'lead' || onPromote),
          ),
        onPick: (item, slot) => {
          if (item === 'inspect') onOpenProfile(slot.uid);
          else if (item === 'add' || item === 'accept') onAddFriend(slot.uid);
          else if (item === 'lead') onPromote(slot.uid);
          else if (item === 'kick') onKick(slot.uid);
        },
      }
    : null;

  // Esc closes the party chat.
  useEffect(() => {
    if (!chatOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && setChatOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chatOpen]);

  const rail = [
    { label: 'Ranks', icon: '🏆', page: 'leaderboard', hue: '#ffb400' },
    { label: 'Learn', icon: '📚', page: 'learn', hue: '#14e0c8' },
    { label: 'Notes', icon: '📘', page: 'notes', hue: '#60a5fa' },
    { label: 'Campus', icon: '🎓', page: 'campus', hue: '#4ade80', badge: warOpen ? 'War' : null },
    { label: 'Cup', icon: '⚔', page: 'cup', hue: '#fb923c', badge: cup && cup.status !== 'complete' ? '•' : null },
    { label: 'Card', icon: '🪪', page: 'skillcard', hue: '#ff6b3d' },
    { label: 'Write', icon: '✍', page: 'community', hue: '#b06cff' },
    // on a phone held sideways these two join the menu, under Write (elsewhere they sit in the bottom left)
    ...(searching ? [] : [
      { label: character.name, icon: '🎭', page: 'character', hue: character.primary, phone: true },
      { label: 'Store', icon: '🛒', page: 'store', hue: '#ff8a1f', phone: true },
    ]),
  ];

  return (
    <main className="relative h-dvh w-full overflow-hidden select-none">
      <LobbyScenery hue={character.primary} calm={calm} />

      {/* top left: you */}
      <div className="absolute left-2 top-2 z-20 lg:left-4 lg:top-4">
        <ProfileCard me={me} profile={profile} characterId={characterId} onOpen={onOpenProfile ? () => onOpenProfile(me.uid) : null} />
      </div>

      {/* top right: coins, players online, find, friends, sound, settings */}
      <div className="absolute right-2 top-2 z-20 flex items-center gap-1.5 lg:right-4 lg:top-4 lg:gap-2">
        {profile && (
          <button type="button" onClick={go('store')} className="clip-corner-sm hidden items-center gap-1.5 border border-accent/50 bg-ink/70 px-2.5 py-1 font-mono text-sm font-bold backdrop-blur hover:border-accent sm:flex" title="Coins: spend them in the Store">
            <span className="text-accent">◆</span> {profile.coins}
          </button>
        )}
        {online && (
          <span className="clip-corner-sm hidden items-center gap-1.5 border border-success/40 bg-ink/70 px-2.5 py-1 text-xs backdrop-blur md:flex" aria-live="polite" title={onlineText(online)}>
            <span className="inline-block size-2 rounded-full bg-success shadow-[0_0_6px] shadow-success" aria-hidden />
            {online.online} online
          </span>
        )}
        <InstallButton />
        <button type="button" onClick={go('missions')} aria-label="Missions and daily rewards" title="Missions" className="relative grid size-9 shrink-0 place-items-center short:size-8 border border-accent/60 bg-ink/70 text-base backdrop-blur hover:border-accent">
          <span aria-hidden>📋</span>
          {claimableCount(missions) > 0 && <span className="absolute -right-1.5 -top-1.5 min-w-4 rounded-full bg-danger px-1 text-center font-mono text-[10px] font-bold leading-4 text-white">{claimableCount(missions)}</span>}
        </button>
        <button type="button" onClick={go('room')} aria-label={room ? `Custom Room ${room.code}` : 'Custom Room'} title={room ? `Custom Room ${room.code}` : 'Custom Room: a private match with friends'} className={`relative grid size-9 shrink-0 place-items-center border bg-ink/70 text-base backdrop-blur hover:border-accent ${room ? 'border-accent' : 'border-line'}`}>
          <span aria-hidden>🔑</span>
          {room && <span className="absolute -right-1 -top-1 size-2.5 rounded-full bg-accent shadow-[0_0_6px] shadow-accent" />}
        </button>
        <button type="button" onClick={go('mail')} aria-label="Mail" title="Mail" className="relative grid size-9 shrink-0 place-items-center short:size-8 border border-line bg-ink/70 text-base backdrop-blur hover:border-accent">
          <span aria-hidden>📬</span>
          {mailBadge(mail, now) > 0 && <span className="absolute -right-1.5 -top-1.5 min-w-4 rounded-full bg-danger px-1 text-center font-mono text-[10px] font-bold leading-4 text-white">{mailBadge(mail, now)}</span>}
        </button>
        {onOpenProfile && <HudIcon label="Find a player" icon="🔍" onClick={() => setFinding(true)} />}
        <HudIcon label="Friends" icon="👥" onClick={() => openFriends()} />
        <SoundToggle className="size-9 bg-ink/70 backdrop-blur short:size-8" />
        <SettingsMenu onOpenAccount={onOpenAccount} onSignOut={onSignOut} />
      </div>

      {/* left rail */}
      <nav aria-label="Menu" className="absolute left-2 top-[64px] z-20 flex flex-col gap-1 lg:left-4 lg:top-28 lg:gap-2 short:gap-0.5 portrait:inset-x-2 portrait:top-[72px] portrait:flex-row">
        {rail.map((m) => (
          <MenuButton key={m.label} {...m} onClick={go(m.page)} />
        ))}
      </nav>

      {/* the stage: you, your party and open seats */}
      <LobbyStage
        bare
        slots={slots}
        searching={searching}
        rating={profile?.rating ?? null}
        voice={lobbyVoice}
        seatActions={seatActions}
        selfExtra={
          (onEmote && profile && !searching) || canLeave ? (
            <>
              {onEmote && profile && !searching && <EmotePicker owned={profile.owned ?? []} equipped={profile.outfit?.emote ?? null} onPlay={(id) => onEmote(id, { share: teamed })} onStore={go('store')} />}
              {canLeave && <LeaveButton onLeave={onLeaveGroup ?? onLeaveParty} />}
            </>
          ) : null
        }
        onInvite={full ? null : openFriends}
        className="bottom-0 left-16 right-[236px] top-12 sm:right-[270px] short:left-28 short:right-[226px] lg:left-28 lg:right-[360px] lg:top-16 portrait:bottom-56 portrait:left-2 portrait:right-2 portrait:top-32"
      />

      {/* top right, under the icons: friends online, and the arrow that opens the Friends panel */}
      {!side && <FriendsStrip friends={friends} onOpen={() => setSideOpen(true)} onInspect={onOpenProfile} />}

      {/* bottom left: party chat, character and store */}
      <div className="absolute bottom-2 left-2 z-20 flex max-w-[45%] flex-col items-start gap-1.5 lg:bottom-4 lg:left-4 short:left-16 short:gap-1 portrait:bottom-[200px]">
        {partyChat && (
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            aria-label="Party chat"
            title="Party chat"
            className="clip-corner-sm flex max-w-full items-center gap-1.5 border border-line bg-ink/75 py-1 pl-1 pr-2 text-left text-[11px] backdrop-blur hover:border-accent short:pr-1"
          >
            <span aria-hidden className="grid size-6 shrink-0 place-items-center bg-accent/20 text-sm">
              💬
            </span>
            <span className="min-w-0 truncate text-fg/80 short:hidden">
              {chatLast ? (
                <>
                  <b className="text-accent">{chatLast.from?.username}:</b> {chatLast.text}
                </>
              ) : (
                'Party chat'
              )}
            </span>
          </button>
        )}
        {!searching && (
          <div className="flex items-stretch gap-1.5 short:hidden">
            <button
              type="button"
              onClick={go('character')}
              className="clip-corner-sm flex items-center gap-2 border-2 px-3 py-1.5 backdrop-blur hover:brightness-125"
              style={{ borderColor: character.primary, background: `linear-gradient(100deg, ${character.secondary}cc, #0d0d10cc)` }}
            >
              <span aria-hidden className="text-lg">🎭</span>
              <span className="min-w-0 text-left leading-tight">
                <span className="block font-display text-sm font-bold uppercase tracking-wider">{character.name}</span>
                <span className="block text-[10px] text-fg/70">Characters ▸</span>
              </span>
            </button>
            <button
              type="button"
              onClick={go('store')}
              className="clip-corner-sm relative flex items-center gap-2 border-2 border-accent px-3 py-1.5 text-ink shadow-[0_0_18px_-6px] shadow-orange-500 hover:brightness-110"
              style={{ background: 'linear-gradient(100deg, #ff5a1f, #ffb400)' }}
            >
              <span aria-hidden className="text-lg">🛒</span>
              <span className="min-w-0 text-left leading-tight">
                <span className="block font-display text-sm font-bold uppercase tracking-wider">Store</span>
                <span className="block text-[10px] font-semibold">Outfits · Weapons</span>
              </span>
            </button>
          </div>
        )}
      </div>

      {/* bottom right: events, the match you'll play, and PLAY */}
      <div className={`absolute bottom-2 right-2 z-20 flex w-[228px] flex-col gap-1.5 sm:w-[262px] short:w-[218px] short:gap-1 lg:bottom-4 lg:right-4 lg:w-[340px] lg:gap-2 2xl:bottom-6 2xl:right-6 2xl:w-[400px] portrait:inset-x-2 portrait:w-auto ${side ? 'top-12 lg:top-20 2xl:top-24 portrait:top-28' : ''}`}>
        {/* the friends column takes the event cards' place, from under the icons down to the match card */}
        {side && (
          <div className="min-h-0 flex-1 border border-line bg-[#15151b]/95 shadow-2xl shadow-black/60 backdrop-blur">
            <FriendsSide me={me} friends={friends} party={party} {...friendsSide} onLeaderboard={go('leaderboard')} onClose={() => setSideOpen(false)} />
          </div>
        )}
        {pass?.season && !searching && !side && <PassCard pass={pass} onOpen={go('pass')} />}
        {(showdown || cup) && !side && (
          <button
            type="button"
            onClick={go('events')}
            className="clip-corner-sm flex items-center justify-between gap-2 border border-cyan/60 px-3 py-1.5 text-left text-xs backdrop-blur hover:brightness-125 short:px-2 short:py-1 short:text-[10px]"
            style={{ background: 'linear-gradient(100deg, #0f766ecc, #17171ccc)' }}
          >
            <span className="truncate">
              ⚡ <b className="font-display uppercase tracking-wider">{showdown ? 'Daily Showdown' : 'Friends Cup'}</b>
              {showdownEntry ? <span className="text-success"> · You're in</span> : null}
            </span>
            <span className="shrink-0 font-display font-bold uppercase text-cyan">Events ▸</span>
          </button>
        )}

        {searching ? (
          <SearchPanel queue={queue} arena={arena} tierName={`${topic ? topic.title : 'Mix'} · ${difficulty ? levelLook(difficulty).name : tier.name}`} language={language} onCancel={onLeaveQueue} />
        ) : (
          <>
            {/* the match you'll play: tap to change it on the Modes page */}
            <button
              type="button"
              onClick={go('modes')}
              className="clip-corner-sm relative flex items-center gap-3 overflow-hidden border-2 px-2 py-1.5 text-left hover:brightness-125 lg:py-2 short:gap-2 short:py-1"
              style={{ borderColor: look.hue, background: `linear-gradient(100deg, ${look.from}, ${look.to} 75%)` }}
            >
              <span aria-hidden className="grid size-10 shrink-0 place-items-center bg-ink/50 font-mono text-lg lg:size-12 lg:text-xl short:size-7 short:text-sm" style={{ color: look.hue }}>
                {look.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 font-display text-base font-bold uppercase leading-tight tracking-wider lg:text-lg short:text-sm">
                  <span className="truncate">{arenaName}</span>
                  <span className="shrink-0 px-1 text-[9px] leading-4 text-ink lg:text-[10px]" style={{ background: levelLook(difficulty).hue }}>
                    {difficulty ? levelLook(difficulty).name : tier.name}
                  </span>
                </span>
                <span className="block truncate text-[11px] text-fg/80 short:text-[10px]">
                  <span style={{ color: modeInfo.hue }}>{modeInfo.name}</span> · <span className="text-cyan">{topic ? topic.title : '🎲 Mix'}</span>
                  {offered.length > 1 && language ? ` · ${languageName(language)}` : ''}
                </span>
              </span>
              <span className="shrink-0 bg-ink/60 px-1.5 py-0.5 font-display text-[11px] font-bold uppercase tracking-wider text-accent short:px-1 short:text-[9px]">Modes ▸</span>
            </button>
            {follower ? (
              <ReadyButton ready={iAmReady} leaderName={leader?.username ?? 'the leader'} onToggle={onReady ? () => onReady(!iAmReady) : null} />
            ) : (
              <>
                {waitingOn > 0 && (
                  <p className="clip-corner-sm border border-line bg-ink/80 px-2 py-1 text-center text-[11px] text-fg/80 backdrop-blur short:py-0.5 short:text-[10px]" aria-live="polite">
                    ⏳ Waiting for {waitingOn === 1 ? '1 teammate' : `${waitingOn} teammates`} to tap Ready
                  </p>
                )}
                <PlayButton
                  disabled={!choice.canStart || waitingOn > 0}
                  label={!arenas ? 'Connecting…' : party ? `Play · ${party.members.length}` : 'Play'}
                  onClick={() => onQueue({ mode, arena, characterId, ...(language ? { language } : {}), ...(topic ? { topic: topic.key } : {}), ...(difficulty ? { difficulty } : {}) })}
                />
              </>
            )}
          </>
        )}
      </div>

      {/* party chat: a panel in the bottom left corner, over the party bar that opened it; the lobby stays usable */}
      <AnimatePresence>
        {chatOpen && partyChat && (
          <motion.div
            role="dialog"
            aria-label="Party chat"
            initial={calm ? false : { x: -30, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -30, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            className="absolute bottom-2 left-2 z-40 max-h-[calc(100dvh-1rem)] w-[min(22rem,calc(100vw-1rem))] overflow-y-auto shadow-2xl shadow-black/60 lg:bottom-4 lg:left-4"
          >
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              aria-label="Close party chat"
              title="Close"
              className="absolute right-1.5 top-1.5 z-10 grid size-7 place-items-center border border-line bg-ink/80 text-sm text-fg/80 hover:border-accent hover:text-accent"
            >
              ✕
            </button>
            {partyChat}
          </motion.div>
        )}
      </AnimatePresence>

      {onOpenProfile && <FindPlayer open={finding} onClose={() => setFinding(false)} onFind={onOpenProfile} />}
      {onClaimReward && !searching && <LoginPopup missions={missions} onClaim={onClaimReward} />}
    </main>
  );
}

function HudIcon({ label, icon, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="grid size-9 shrink-0 place-items-center border border-line bg-ink/70 text-base backdrop-blur hover:border-accent short:size-8">
      <span aria-hidden>{icon}</span>
    </button>
  );
}

/** ⚙: account settings, sign out, and the legal pages. */
function SettingsMenu({ onOpenAccount, onSignOut }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !box.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', away);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label="Settings" title="Settings" className="grid size-9 place-items-center short:size-8 border border-line bg-ink/70 text-base backdrop-blur hover:border-accent">
        <span aria-hidden>⚙</span>
      </button>
      {open && (
        <div className="clip-corner-sm absolute right-0 top-11 w-44 border border-line bg-panel py-1 text-sm shadow-xl" role="menu">
          {onOpenAccount && (
            <button type="button" role="menuitem" onClick={() => { setOpen(false); onOpenAccount(); }} className="block w-full px-3 py-2 text-left hover:bg-panel-2">
              Account
            </button>
          )}
          <a role="menuitem" href="/privacy" className="block px-3 py-2 hover:bg-panel-2">
            Privacy
          </a>
          <a role="menuitem" href="/terms" className="block px-3 py-2 hover:bg-panel-2">
            Terms
          </a>
          <button type="button" role="menuitem" onClick={onSignOut} className="block w-full px-3 py-2 text-left text-danger hover:bg-panel-2">
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

/** The Tech Pass on the lobby: season, tier, the bar to the next one, and a count of rewards to claim. */
function PassCard({ pass, onOpen }) {
  const p = tierProgress(pass);
  const waiting = passClaimable(pass);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="clip-corner-sm relative flex items-center gap-2 border border-accent/70 px-2 py-1 text-left backdrop-blur hover:brightness-125 short:py-0.5"
      style={{ background: 'linear-gradient(100deg, #5a1d08dd, #17171ccc 80%)' }}
      aria-label={`Tech Pass, tier ${p.tier}${waiting ? `, ${waiting} to claim` : ''}`}
    >
      <span aria-hidden className="text-lg leading-none short:text-sm">🎫</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-1 text-[11px] leading-tight short:text-[10px]">
          <span className="truncate font-display font-bold uppercase tracking-wider">
            Tech Pass <span className="text-accent">· S{pass.season.number}</span>
          </span>
          <span className="shrink-0 font-display font-bold">Tier {p.tier}</span>
        </span>
        <span className="mt-0.5 block h-1 overflow-hidden bg-ink/80">
          <span className="block h-full" style={{ width: `${p.pct}%`, background: 'linear-gradient(100deg, #ff5a1f, #ffb400)' }} />
        </span>
      </span>
      {waiting > 0 ? (
        <span className="shrink-0 animate-pulse bg-accent px-1.5 font-display text-[10px] font-bold uppercase text-ink">Claim {waiting}</span>
      ) : (
        <span className="shrink-0 font-display text-[11px] font-bold text-accent">▸</span>
      )}
    </button>
  );
}

function MenuButton({ label, icon, onClick, hue, badge = null, phone = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`clip-corner-sm relative w-12 shrink-0 flex-col items-center gap-0.5 border bg-ink/75 py-1 backdrop-blur hover:brightness-125 lg:w-16 lg:py-2 2xl:w-20 2xl:py-3 short:gap-0 short:py-0 portrait:min-w-0 portrait:flex-1 ${phone ? 'hidden short:flex' : 'flex'}`}
      style={{ borderColor: `${hue}66`, backgroundImage: `linear-gradient(180deg, ${hue}26, transparent 80%)` }}
    >
      <span aria-hidden className="text-base leading-none lg:text-xl 2xl:text-2xl short:text-sm">
        {icon}
      </span>
      <span className="font-display text-[9px] font-bold uppercase tracking-wider lg:text-[11px] 2xl:text-xs short:text-[8px] max-w-full truncate px-0.5" style={{ color: hue }}>
        {label}
      </span>
      {badge && <span className="absolute -right-0.5 -top-0.5 bg-success px-1 font-display text-[9px] font-bold uppercase text-ink">{badge}</span>}
    </button>
  );
}

/** A member's big button: Ready for the leader to start, or tap again to take it back. */
function ReadyButton({ ready, leaderName, onToggle }) {
  return (
    <motion.button
      type="button"
      disabled={!onToggle}
      onClick={onToggle}
      aria-pressed={ready}
      whileTap={{ scale: 0.97 }}
      className={`clip-corner relative w-full py-2.5 font-display font-bold uppercase lg:py-4 short:py-1.5 ${ready ? 'border-2 border-success bg-ink/85 text-success backdrop-blur' : 'text-ink shadow-[0_0_30px_-6px] shadow-teal-400'}`}
      style={ready ? undefined : { background: 'linear-gradient(100deg, #14e0c8 0%, #4ade80 100%)' }}
    >
      <span className="block text-2xl tracking-[0.25em] lg:text-3xl short:text-lg">{ready ? '✓ Ready' : 'Ready'}</span>
      <span className="block truncate px-2 text-[10px] font-semibold tracking-wider opacity-80">{ready ? `Waiting for ${leaderName} · tap to cancel` : `Tap when you're set · ${leaderName} starts`}</span>
    </motion.button>
  );
}

function PlayButton({ label, disabled, onClick }) {
  const calm = useReducedMotion();
  return (
    <motion.button
      type="button"
      disabled={disabled}
      onClick={onClick}
      whileTap={{ scale: 0.97 }}
      className="clip-corner relative w-full overflow-hidden py-3.5 font-display text-2xl font-bold uppercase tracking-[0.25em] text-ink shadow-[0_0_30px_-6px] shadow-orange-500 disabled:opacity-40 disabled:shadow-none lg:py-5 lg:text-3xl short:py-2 short:text-xl"
      style={{ background: 'linear-gradient(100deg, #f97316 0%, #fb923c 45%, #facc15 100%)' }}
    >
      {!calm && !disabled && (
        <motion.span
          aria-hidden
          className="absolute inset-y-0 w-1/3 -skew-x-12 bg-white/40"
          initial={{ left: '-40%' }}
          animate={{ left: '140%' }}
          transition={{ repeat: Infinity, duration: 2.2, repeatDelay: 1.2, ease: 'easeInOut' }}
        />
      )}
      <span className="relative">▶ {label}</span>
    </motion.button>
  );
}

function SearchPanel({ queue, arena, tierName, language, onCancel }) {
  const now = useNow(250);
  const elapsed = queue ? queue.elapsedMs + (now - queue.receivedAt) : 0;
  const seconds = Math.floor(elapsed / 1000);
  const backfillAt = MATCHMAKING.BACKFILL_AFTER_MS / 1000;
  const hardStartAt = MATCHMAKING.HARD_START_MS / 1000;

  return (
    <section className="clip-corner border border-accent/60 bg-ink/85 p-3 text-center backdrop-blur" aria-live="polite">
      <p className="font-display text-sm font-bold uppercase tracking-[0.2em] text-accent">Searching…</p>
      <p className="text-[11px] capitalize text-muted">
        {ARENAS.find((a) => a.id === arena)?.name} · {tierName}
        {language && <span className="normal-case"> · {languageName(language)}</span>}
      </p>
      <dl className="mt-2 grid grid-cols-3 gap-2 font-mono text-sm">
        <div>
          <dt className="text-[9px] uppercase tracking-widest text-muted">Time</dt>
          <dd className="text-lg tabular-nums">{seconds}s</dd>
        </div>
        <div>
          <dt className="text-[9px] uppercase tracking-widest text-muted">Position</dt>
          <dd className="text-lg tabular-nums">{queue?.position ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-[9px] uppercase tracking-widest text-muted">Range</dt>
          <dd className="text-lg tabular-nums">±{queue ? Math.round(queue.searchWidth) : '—'}</dd>
        </div>
      </dl>
      <p className="mt-1 hidden text-[10px] leading-snug text-muted lg:block">
        Players at your level first; bots fill empty seats after {backfillAt}s once two are waiting, or after {hardStartAt}s alone.
      </p>
      <button type="button" onClick={onCancel} className="clip-corner-sm mt-2 w-full border border-line py-1.5 text-sm font-bold uppercase hover:border-danger hover:text-danger">
        Cancel
      </button>
    </section>
  );
}

/**
 * Friends online, as faces down the right edge (tap one to inspect them), and
 * the ‹ arrow that slides the Friends panel in: friends, requests, recent players.
 * Phones held sideways show two faces, laptops up to five.
 */
function FriendsStrip({ friends, onOpen, onInspect }) {
  const list = sortFriends(friends?.friends ?? []).filter((f) => f.status !== PRESENCE.OFFLINE);
  const requests = friends?.incoming.length ?? 0;
  return (
    <div className="absolute right-2 top-14 z-20 flex flex-col items-center gap-1 lg:right-4 lg:top-24 lg:gap-1.5 short:top-[52px] portrait:top-32">
      {list.slice(0, 5).map((f, i) => (
        <button
          key={f.uid}
          type="button"
          onClick={() => onInspect?.(f.uid)}
          title={`${f.username} · ${f.status === PRESENCE.IN_MATCH ? 'in a match' : 'online'}`}
          aria-label={`${f.username}, ${f.status === PRESENCE.IN_MATCH ? 'in a match' : 'online'}`}
          className={`flex-col items-center ${i >= 3 ? 'hidden lg:flex' : i >= 2 ? 'flex short:hidden' : 'flex'}`}
        >
          <CharacterAvatar characterId={f.characterId} size={34} className={`border-2 bg-ink/70 ${f.status === PRESENCE.IN_MATCH ? 'border-warn' : 'border-success'}`} />
          <span className="max-w-14 truncate text-[9px] font-bold leading-tight text-fg/80 short:hidden">{f.username}</span>
        </button>
      ))}
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Friends: ${list.length} online${requests ? `, ${requests} new requests` : ''}`}
        title="Friends · Recent"
        data-friends-toggle
        className="clip-corner-sm relative flex items-center gap-1 border border-accent/60 bg-ink/80 px-1.5 py-1 font-display text-xs font-bold text-accent backdrop-blur hover:border-accent"
      >
        <span aria-hidden className="text-base leading-none">‹</span>
        <span aria-hidden className="text-sm leading-none">👥</span>
        <span className="font-mono text-[11px] text-success">{list.length}</span>
        {requests > 0 && <span className="absolute -left-1.5 -top-1.5 min-w-4 rounded-full bg-danger px-1 text-center font-mono text-[10px] leading-4 text-white">{requests}</span>}
      </button>
    </div>
  );
}

/** Leave the group: a small red door icon beside your name. One tap leaves (and the lobby goes back to Solo). */
function LeaveButton({ onLeave }) {
  return (
    <button
      type="button"
      onClick={onLeave}
      aria-label="Leave the party"
      title="Leave the party"
      className="grid size-7 place-items-center border border-danger/70 bg-danger/20 text-danger backdrop-blur hover:bg-danger/35 lg:size-8"
    >
      <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
        <path d="M6.5 2.5h-4v11h4M10 4.5 13.5 8 10 11.5M13.5 8H6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
