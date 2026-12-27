import { useEffect, useRef, useState } from 'react';
import AbilityPicker from './AbilityPicker.jsx';
import { motion, useReducedMotion } from 'framer-motion';
import { ARENAS, MATCHMAKING, DEFAULT_CHARACTER_ID, MAX_PARTY_SIZE, MODES, COVER_FACTOR, characterById, languageName, teamSizeFor, tierForLevel, learningLevel, CURRICULUM } from '@firetech/shared/constants';
import ProfileCard from './ProfileCard.jsx';
import CharacterPicker from './CharacterPicker.jsx';
import LearningPath from './LearningPath.jsx';
import LobbyStage, { LobbyScenery } from './LobbyStage.jsx';
import { stageSlots, setupSummary } from './lobbyText.js';
import SoundToggle from '../../components/SoundToggle.jsx';
import Sheet from '../../components/Sheet.jsx';
import { useNow } from '../../lib/useNow.js';
import { openFriends } from '../../lib/uiEvents.js';
import FindPlayer from '../friends/FindPlayer.jsx';
import { loadLanguages, saveLanguages } from '../../lib/preferences.js';
import TrackCard from './TrackCard.jsx';
import ShowdownCard from '../showdown/ShowdownCard.jsx';

// What each arena teaches, so players pick by the skill they want to sharpen.
const ARENA_INFO = {
  dsa: { icon: '⟨/⟩', skills: 'Arrays · stacks · sorting · graphs · DP' },
  'core-cs': { icon: '⚙', skills: 'OS · DBMS · networks · OOP' },
  development: { icon: '⌘', skills: 'HTML/CSS · JavaScript · Git · React · Node · Docker', fresh: true },
  debugging: { icon: '🐞', skills: 'Error messages · off-by-one · mutation · exceptions', fresh: true },
  ai: { icon: '✦', skills: 'Python data · stats · ML · LLMs · RAG · agents', fresh: true },
  'system-design': { icon: '⛁', skills: 'HTTP · caching · queues · scaling · sharding', fresh: true },
  cybersecurity: { icon: '⛨', skills: 'phishing · auth · injection · XSS · crypto', fresh: true },
  'mixed-tech': { icon: '✱', skills: 'Concepts from every arena, no code language needed', fresh: true },
};

const MODE_INFO = [
  { id: MODES.SOLO, name: 'Solo', blurb: 'Every player for themselves' },
  { id: MODES.DUO, name: 'Duo', blurb: '4 teams of 2' },
  { id: MODES.SQUAD, name: 'Squad', blurb: '2 teams of 4' },
];

function ModeRules({ mode }) {
  const intro = <span className="font-bold text-fg">Battle royale · {MODE_INFO.find((m) => m.id === mode).name}.</span>;
  const notes = (
    <>
      After the match, <span className="font-bold text-fg">Battle Notes</span> explain every question you faced.
    </>
  );
  if (mode === MODES.SOLO) {
    return (
      <>
        {intro} 8 players drop in with 100 HP. Every wrong or late answer costs HP, and the zone tightens each round, so the damage grows. Last one
        standing wins. {notes} Ranked unlocks at level 5.
      </>
    );
  }
  return (
    <>
      {intro} 8 players in teams of {teamSizeFor(mode)}, 100 HP each. Your party is one team; solo players get teammates, and bots fill empty seats.{' '}
      <span className="font-bold text-fg">Cover:</span> when a teammate answers right, your wrong answer costs only {Math.round(COVER_FACTOR * 100)}% of
      the damage. A team is out when its last player falls, and the last team standing wins. {notes} Duo and Squad are casual.
    </>
  );
}

// Four languages don't fit one row on a small phone ("JavaScript" gets cut), so they wrap to 2 × 2 there.
const LANGUAGE_COLUMNS = { 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-2 sm:grid-cols-4' };

/** Real people only, straight from the server: never padded, bots never counted. */
export function onlineText({ online, inMatch, searching }) {
  const parts = [`${online} ${online === 1 ? 'player' : 'players'} online`];
  if (inMatch) parts.push(`${inMatch} in a match`);
  if (searching) parts.push(`${searching} searching`);
  return parts.join(' · ');
}

export default function HomeScreen({ me, profile, arenas, screen, queue, lastQueue, party, onLeaveParty, partyChat = null, onOpenLeaderboard, onQueue, onLeaveQueue, onSignOut, onOpenAccount = null, cup = null, onOpenCup = null, onOpenNotes = null, onOpenSkills = null, onPlacement = null, onPractise = null, online = null, onOpenTracks = null, onOpenCampus = null, onOpenSkillCard = null, onOpenCommunity = null, onSetLoadout = null, warOpen = false, showdown = null, showdownEntry = null, onJoinShowdown = null, onLeaveShowdown = null, onOpenProfile = null }) {
  const [arena, setArena] = useState(lastQueue?.arena ?? 'dsa');
  const [chosenMode, setMode] = useState(lastQueue?.mode ?? MODES.SOLO);
  const [sheet, setSheet] = useState(null); // 'match' | 'learn' | 'character' | 'events' | 'chat'
  const [finding, setFinding] = useState(false);
  const calm = useReducedMotion();
  // A party is one team: it can't play a mode whose teams are smaller.
  const fits = (id) => id === MODES.SOLO || (party?.members.length ?? 1) <= teamSizeFor(id);
  const mode = fits(chosenMode) ? chosenMode : MODES.SOLO;
  // The level picks the questions: the server queues you in your learning tier.
  // A placement test can raise it in one arena; characters and ranked use the real level.
  const level = profile?.level.level ?? 0;
  const levelIn = (id) => learningLevel(level, profile?.placements, id);
  const tier = tierForLevel(levelIn(arena));
  // The server says which arenas its question bank can run; until it does, nothing is playable.
  const isOpen = (id) => Boolean(arenas?.find((a) => a.id === id)?.tiers.includes(tierForLevel(levelIn(id)).id));
  const canStart = Boolean(profile) && isOpen(arena);
  // Languages the server has enough questions in for this arena. A picker appears only when there is a choice.
  const [languageByArena, setLanguageByArena] = useState(loadLanguages);
  const offered = arenas?.find((a) => a.id === arena)?.languages ?? [];
  const language = offered.includes(languageByArena[arena]) ? languageByArena[arena] : (offered[0] ?? null);
  const pickLanguage = (id) => {
    const next = { ...languageByArena, [arena]: id };
    setLanguageByArena(next);
    saveLanguages(next);
  };
  const [picked, setPicked] = useState(lastQueue?.characterId ?? null);
  const characterId = picked ?? profile?.characterId ?? DEFAULT_CHARACTER_ID;
  const character = characterById(characterId);
  const searching = screen === 'queue';
  // In a party only the leader starts the search; everyone else waits for them.
  const leader = party ? party.members.find((m) => m.uid === party.leader) : null;
  const follower = Boolean(party && party.leader !== me.uid);
  const arenaName = ARENAS.find((a) => a.id === arena)?.name.replace(' Arena', '') ?? arena;
  const modeName = MODE_INFO.find((m) => m.id === mode).name;
  const slots = stageSlots({ me, party, characterId, level });
  const full = (party?.members.length ?? 1) >= MAX_PARTY_SIZE;
  const close = () => setSheet(null);

  const rail = [
    { label: 'Ranks', icon: '🏆', onClick: onOpenLeaderboard, tone: 'text-warn' },
    { label: 'Learn', icon: '📚', onClick: () => setSheet('learn'), tone: 'text-accent' },
    onOpenNotes && { label: 'Notes', icon: '📘', onClick: onOpenNotes },
    onOpenCampus && { label: 'Campus', icon: '🎓', onClick: onOpenCampus, tone: 'text-success', badge: warOpen ? 'War' : null },
    onOpenCup && { label: 'Cup', icon: '⚔', onClick: onOpenCup, tone: 'text-accent', badge: cup && cup.status !== 'complete' ? '•' : null },
    onOpenSkillCard && { label: 'Card', icon: '🪪', onClick: onOpenSkillCard },
    onOpenCommunity && { label: 'Write', icon: '✍', onClick: onOpenCommunity },
  ].filter(Boolean);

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
          <span className="clip-corner-sm hidden items-center gap-1.5 border border-warn/40 bg-ink/70 px-2.5 py-1 font-mono text-sm font-bold backdrop-blur sm:flex" title="Coins">
            <span className="text-warn">◆</span> {profile.coins}
          </span>
        )}
        {online && (
          <span className="clip-corner-sm hidden items-center gap-1.5 border border-success/40 bg-ink/70 px-2.5 py-1 text-xs backdrop-blur md:flex" aria-live="polite" title={onlineText(online)}>
            <span className="inline-block size-2 rounded-full bg-success shadow-[0_0_6px] shadow-success" aria-hidden />
            {online.online} online
          </span>
        )}
        {onOpenProfile && <HudIcon label="Find a player" icon="🔍" onClick={() => setFinding(true)} />}
        <HudIcon label="Friends" icon="👥" onClick={openFriends} />
        <SoundToggle className="size-9 bg-ink/70 backdrop-blur" />
        <SettingsMenu onOpenAccount={onOpenAccount} onSignOut={onSignOut} />
      </div>

      {/* left rail */}
      <nav aria-label="Menu" className="absolute left-2 top-[64px] z-20 flex flex-col gap-1 lg:left-4 lg:top-28 lg:gap-2 short:gap-0.5 portrait:inset-x-2 portrait:top-[72px] portrait:flex-row">
        {rail.map((m) => (
          <MenuButton key={m.label} {...m} />
        ))}
      </nav>

      {/* the stage: you, your party and open seats */}
      <LobbyStage
        bare
        slots={slots}
        searching={searching}
        rating={profile?.rating ?? null}
        onInvite={full ? null : openFriends}
        className="bottom-0 left-16 right-[236px] top-12 sm:right-[270px] lg:left-28 lg:right-[360px] lg:top-16 portrait:bottom-56 portrait:left-2 portrait:right-2 portrait:top-32"
      />

      {/* bottom left: character and party */}
      <div className="absolute bottom-2 left-2 z-20 flex max-w-[45%] flex-col items-start gap-1.5 lg:bottom-4 lg:left-4 portrait:bottom-[200px]">
        {party && (
          <div className="clip-corner-sm flex items-center gap-2 border border-success/50 bg-ink/80 px-2.5 py-1 text-xs backdrop-blur">
            <span className="font-display font-bold uppercase tracking-wider text-success">
              Party {party.members.length}/{MAX_PARTY_SIZE}
            </span>
            {party.invited.length > 0 && <span className="text-muted">{party.invited.length} invited</span>}
            {partyChat && (
              <button type="button" onClick={() => setSheet('chat')} className="font-bold text-accent hover:underline">
                💬 Chat
              </button>
            )}
            <button type="button" onClick={onLeaveParty} className="text-muted underline hover:text-danger">
              Leave
            </button>
          </div>
        )}
        {!searching && (
          <button
            type="button"
            onClick={() => setSheet('character')}
            className="clip-corner-sm flex items-center gap-2 border bg-ink/80 px-3 py-1.5 backdrop-blur hover:bg-ink"
            style={{ borderColor: `${character.primary}99` }}
          >
            <span aria-hidden>🎭</span>
            <span className="text-left leading-tight">
              <span className="block font-display text-sm font-bold uppercase tracking-wider" style={{ color: character.primary }}>
                {character.name}
              </span>
              <span className="block text-[10px] text-muted">Change character</span>
            </span>
          </button>
        )}
        <p className="hidden text-[10px] text-muted/80 sm:block short:hidden">⟲ Drag your character to turn it</p>
      </div>

      {/* bottom right: events, the match you'll play, and PLAY */}
      <div className="absolute bottom-2 right-2 z-20 flex w-[228px] flex-col gap-1.5 sm:w-[262px] lg:bottom-4 lg:right-4 lg:w-[340px] lg:gap-2 2xl:bottom-6 2xl:right-6 2xl:w-[400px] portrait:inset-x-2 portrait:w-auto">
        {showdown && onJoinShowdown && (
          <button type="button" onClick={() => setSheet('events')} className="clip-corner-sm flex items-center justify-between gap-2 border border-accent/50 bg-ink/80 px-3 py-1.5 text-left text-xs backdrop-blur hover:bg-ink">
            <span className="truncate">
              ⚡ <b className="font-display uppercase tracking-wider">Daily Showdown</b>
              {showdownEntry ? <span className="text-success"> · You're in</span> : null}
            </span>
            <span className="shrink-0 font-display font-bold uppercase text-accent">View →</span>
          </button>
        )}
        {cup && onOpenCup && (
          <button type="button" onClick={onOpenCup} className="clip-corner-sm flex items-center justify-between gap-2 border border-warn/60 bg-ink/80 px-3 py-1.5 text-left text-xs backdrop-blur">
            <span className="truncate">
              ⚔ <b>Friends Cup</b> · {cup.status === 'open' ? `${cup.entrants.length} in` : cup.status === 'running' ? 'in progress' : 'finished'}
            </span>
            <span className="shrink-0 font-display font-bold uppercase text-warn">Open →</span>
          </button>
        )}

        {searching ? (
          <SearchPanel queue={queue} arena={arena} tierName={tier.name} language={language} onCancel={onLeaveQueue} />
        ) : (
          <>
            <button
              type="button"
              onClick={() => setSheet('match')}
              className="clip-corner-sm flex items-center gap-3 border border-line bg-ink/80 px-3 py-2 text-left backdrop-blur hover:border-accent"
            >
              <span aria-hidden className="grid size-10 shrink-0 place-items-center border border-accent/50 bg-accent/10 font-mono text-lg text-accent">
                {ARENA_INFO[arena]?.icon ?? '•'}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-display text-base font-bold uppercase tracking-wider">{arenaName}</span>
                <span className="block truncate text-[11px] text-muted">
                  {setupSummary({ arenaName: modeName, modeName: tier.name, languageName: offered.length > 1 && language ? languageName(language) : null })}
                </span>
              </span>
              <span className="shrink-0 font-display text-xs font-bold uppercase tracking-wider text-accent">Mode ▸</span>
            </button>
            {follower ? (
              <p className="clip-corner border border-line bg-ink/80 py-3 text-center font-display text-sm font-bold uppercase tracking-wider text-muted backdrop-blur">
                Waiting for {leader?.username ?? 'the leader'}
              </p>
            ) : (
              <PlayButton
                disabled={!canStart}
                label={!arenas ? 'Connecting…' : party ? `Play · ${party.members.length}` : 'Play'}
                onClick={() => onQueue({ mode, arena, characterId, ...(language ? { language } : {}) })}
              />
            )}
          </>
        )}
      </div>

      <Sheet open={sheet === 'match'} title="Choose your match" onClose={close} wide>
        <section className="mt-4">
          <h3 className="text-xs font-bold uppercase tracking-widest text-muted">Arena</h3>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ARENAS.map((a) => {
              const open = isOpen(a.id);
              const active = arena === a.id;
              const info = ARENA_INFO[a.id] ?? { icon: '•', skills: '' };
              return (
                <button
                  key={a.id}
                  type="button"
                  disabled={!open}
                  onClick={() => setArena(a.id)}
                  aria-pressed={active}
                  className={`clip-corner-sm relative border-2 px-3 py-2.5 text-left ${active ? 'border-accent bg-accent/10' : 'border-line bg-panel-2'} disabled:opacity-40`}
                >
                  {info.fresh && open && <span className="absolute right-1.5 top-1.5 bg-warn px-1 font-display text-[9px] font-bold uppercase tracking-wider text-ink">New</span>}
                  <div className="flex items-center gap-1.5 text-sm font-bold">
                    <span aria-hidden className={`font-mono ${active ? 'text-accent' : 'text-muted'}`}>
                      {info.icon}
                    </span>
                    {a.name.replace(' Arena', '')}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-tight text-muted">{open ? info.skills : '🔒 Coming soon'}</div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="mt-5">
          <h3 className="text-xs font-bold uppercase tracking-widest text-muted">Mode</h3>
          <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Mode">
            {MODE_INFO.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={mode === m.id}
                disabled={!fits(m.id)}
                onClick={() => setMode(m.id)}
                className={`clip-corner-sm border-2 px-2 py-2 text-left disabled:opacity-40 ${mode === m.id ? 'border-accent bg-accent/10' : 'border-line bg-panel-2'}`}
              >
                <div className="font-display text-sm font-bold uppercase tracking-wider">{m.name}</div>
                <div className="text-[11px] leading-tight text-muted">{fits(m.id) ? m.blurb : `Party too big (max ${teamSizeFor(m.id)})`}</div>
              </button>
            ))}
          </div>
        </section>

        {offered.length > 1 && (
          <section className="mt-5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-muted">Language</h3>
            <div className={`mt-2 grid gap-2 ${LANGUAGE_COLUMNS[offered.length] ?? 'grid-cols-2 sm:grid-cols-4'}`} role="radiogroup" aria-label="Language">
              {offered.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={language === id}
                  onClick={() => pickLanguage(id)}
                  className={`clip-corner-sm border-2 py-2.5 font-mono text-sm font-bold ${language === id ? 'border-accent bg-accent/10' : 'border-line bg-panel-2'}`}
                >
                  {languageName(id)}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-muted">
              Everyone in a match gets the same questions. You meet players who chose {languageName(language)} first; after {MATCHMAKING.LANGUAGE_MIX_AFTER_MS / 1000}s, players of any language,
              with language-free questions only.
            </p>
          </section>
        )}

        {onSetLoadout && profile && <AbilityPicker profile={profile} arena={arena} arenaName={arenaName} onChange={onSetLoadout} />}

        <section className="clip-corner mt-5 border border-line bg-panel-2 p-4 text-sm text-muted">
          <ModeRules mode={mode} />
        </section>
      </Sheet>

      <Sheet open={sheet === 'learn'} title={`Learn · ${arenaName}`} onClose={close} wide>
        {profile && onOpenTracks && <TrackCard profile={profile} arenas={arenas} onOpen={onOpenTracks} onPractise={onPractise && !party ? onPractise : null} />}
        <LearningPath
          arena={arena}
          level={levelIn(arena)}
          realLevel={level}
          placement={profile?.placements?.[arena] ?? null}
          onPlacement={onPlacement && isOpen(arena) && !party && CURRICULUM[arena]?.length ? () => onPlacement({ arena, language }) : null}
          onOpenSkills={onOpenSkills}
          onPractise={onPractise && !party ? (chapter) => onPractise({ kind: 'chapter', arena, chapter, language }) : null}
        />
        <p className="mt-4 text-[11px] text-muted">Learning follows the arena picked under Mode ▸.</p>
      </Sheet>

      <Sheet open={sheet === 'character'} title="Characters" onClose={close}>
        <CharacterPicker level={level} selected={characterId} onSelect={setPicked} />
        <p className="mt-3 text-[11px] text-muted">Cosmetic only: every character plays the same. Your pick is saved with your next match.</p>
      </Sheet>

      <Sheet open={sheet === 'events'} title="Events" onClose={close}>
        {showdown && onJoinShowdown && <ShowdownCard status={showdown} entry={showdownEntry} profile={profile} onJoin={onJoinShowdown} onLeave={onLeaveShowdown} />}
      </Sheet>

      <Sheet open={sheet === 'chat' && Boolean(partyChat)} title="Party chat" onClose={close}>
        {partyChat}
      </Sheet>

      {onOpenProfile && <FindPlayer open={finding} onClose={() => setFinding(false)} onFind={onOpenProfile} />}
    </main>
  );
}

function HudIcon({ label, icon, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="grid size-9 shrink-0 place-items-center border border-line bg-ink/70 text-base backdrop-blur hover:border-accent">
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
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label="Settings" title="Settings" className="grid size-9 place-items-center border border-line bg-ink/70 text-base backdrop-blur hover:border-accent">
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

function MenuButton({ label, icon, onClick, tone = 'text-fg', badge = null }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="clip-corner-sm relative flex w-12 shrink-0 flex-col items-center gap-0.5 border border-line bg-ink/75 py-1 backdrop-blur hover:border-fg/40 lg:w-16 lg:py-2 2xl:w-20 2xl:py-3 short:gap-0 short:py-0.5 portrait:min-w-0 portrait:flex-1"
    >
      <span aria-hidden className="text-base leading-none lg:text-xl 2xl:text-2xl short:text-sm">
        {icon}
      </span>
      <span className={`font-display text-[9px] font-bold uppercase tracking-wider lg:text-[11px] 2xl:text-xs short:text-[8px] ${tone}`}>{label}</span>
      {badge && <span className="absolute -right-0.5 -top-0.5 bg-success px-1 font-display text-[9px] font-bold uppercase text-ink">{badge}</span>}
    </button>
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
      className="clip-corner relative w-full overflow-hidden py-3.5 font-display text-2xl font-bold uppercase tracking-[0.25em] text-ink shadow-[0_0_30px_-6px] shadow-orange-500 disabled:opacity-40 disabled:shadow-none lg:py-5 lg:text-3xl"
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
