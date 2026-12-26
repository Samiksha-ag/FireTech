import { useState } from 'react';
import AbilityPicker from './AbilityPicker.jsx';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ARENAS, MATCHMAKING, DEFAULT_CHARACTER_ID, MAX_PARTY_SIZE, MODES, COVER_FACTOR, characterById, languageName, teamSizeFor, tierForLevel, learningLevel, CURRICULUM } from '@firetech/shared/constants';
import ProfileCard from './ProfileCard.jsx';
import CharacterPicker from './CharacterPicker.jsx';
import LearningPath from './LearningPath.jsx';
import LobbyStage from './LobbyStage.jsx';
import { stageSlots, setupSummary } from './lobbyText.js';
import SoundToggle from '../../components/SoundToggle.jsx';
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

function OnlineNow(counts) {
  return (
    <p className="mt-2 flex items-center gap-2 text-xs text-muted" aria-live="polite">
      <span className="inline-block h-2 w-2 rounded-full bg-success shadow-[0_0_6px] shadow-success" aria-hidden="true" />
      {onlineText(counts)}
    </p>
  );
}

export default function HomeScreen({ me, profile, arenas, screen, queue, lastQueue, party, onLeaveParty, partyChat = null, onOpenLeaderboard, onQueue, onLeaveQueue, onSignOut, onOpenAccount = null, cup = null, onOpenCup = null, onOpenNotes = null, onOpenSkills = null, onPlacement = null, onPractise = null, online = null, onOpenTracks = null, onOpenCampus = null, onOpenSkillCard = null, onOpenCommunity = null, onSetLoadout = null, warOpen = false, showdown = null, showdownEntry = null, onJoinShowdown = null, onLeaveShowdown = null, onOpenProfile = null }) {
  const [arena, setArena] = useState(lastQueue?.arena ?? 'dsa');
  const [chosenMode, setMode] = useState(lastQueue?.mode ?? MODES.SOLO);
  const [picking, setPicking] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [finding, setFinding] = useState(false);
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

  const menu = [
    { label: 'Ranks', icon: '🏆', onClick: onOpenLeaderboard, tone: 'text-warn' },
    onOpenProfile && { label: 'Find', icon: '🔍', onClick: () => setFinding(true), tone: 'text-accent' },
    onOpenCampus && { label: 'Campus', icon: '🎓', onClick: onOpenCampus, tone: 'text-success', badge: warOpen ? 'War' : null },
    onOpenCup && { label: 'Cup', icon: '⚔', onClick: onOpenCup, tone: 'text-accent', badge: cup && cup.status !== 'complete' ? '•' : null },
    onOpenNotes && { label: 'Notes', icon: '📘', onClick: onOpenNotes },
    onOpenCommunity && { label: 'Write', icon: '✍', onClick: onOpenCommunity },
    onOpenSkillCard && { label: 'Card', icon: '🪪', onClick: onOpenSkillCard, tone: 'text-accent' },
  ].filter(Boolean);

  return (
    <main className="px-3 pb-24 pt-4 sm:px-4 lg:px-6 xl:pb-10">
      <div className="mx-auto max-w-2xl md:max-w-3xl lg:max-w-6xl 2xl:max-w-none">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold uppercase tracking-wider">
          Fire<span className="text-accent">Tech</span>
        </h1>
        <div className="flex items-center gap-3">
          <SoundToggle />
          {onOpenAccount && (
            <button type="button" onClick={onOpenAccount} className="text-xs text-muted underline hover:text-fg">
              Account
            </button>
          )}
          <button type="button" onClick={onSignOut} className="text-xs text-muted underline hover:text-fg">
            Sign out
          </button>
        </div>
      </header>

      <div className="mt-3">
        <ProfileCard me={me} profile={profile} characterId={characterId} />
      </div>
      {online && <OnlineNow {...online} />}

      {/* Phones and tablets: one column. Laptops: the stage on the left stays in view, everything else on the right. */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
      <div className="min-w-0 lg:sticky lg:top-4">
      <div className="relative mt-3">
        <nav aria-label="Menu" className="mb-2 flex gap-1.5 sm:absolute sm:left-3 sm:top-3 sm:z-10 sm:mb-0 sm:flex-col sm:gap-2">
          {menu.map((m) => (
            <MenuButton key={m.label} {...m} />
          ))}
        </nav>
        <LobbyStage slots={slots} searching={searching} onInvite={full ? null : openFriends} />
      </div>

      {!searching && (
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-sm">
            <span className="font-display font-bold uppercase tracking-wider" style={{ color: character.primary }}>
              {character.name}
            </span>{' '}
            <span className="text-muted">· {character.title}</span>
          </p>
          <button
            type="button"
            onClick={() => setPicking((v) => !v)}
            aria-expanded={picking}
            className="clip-corner-sm shrink-0 border border-line px-3 py-1 font-display text-xs font-bold uppercase tracking-wider hover:border-fg/40"
          >
            {picking ? 'Done' : '🎭 Change'}
          </button>
        </div>
      )}
      {!searching && picking && <CharacterPicker level={level} selected={characterId} onSelect={setPicked} />}

      </div>
      <div className="min-w-0">
      {party && (
        <div className="clip-corner-sm mt-3 flex items-center justify-between border border-success/50 bg-success/5 px-3 py-2 text-sm">
          <span>
            <span className="font-display font-bold uppercase tracking-wider text-success">Party</span>{' '}
            <span className="font-mono text-xs">
              {party.members.length}/{MAX_PARTY_SIZE}
            </span>
            {party.invited.length > 0 && <span className="text-xs text-muted"> · {party.invited.length} invited</span>}
          </span>
          <button type="button" onClick={onLeaveParty} className="text-xs text-muted underline hover:text-danger">
            Leave party
          </button>
        </div>
      )}
      {party && partyChat}

      {searching ? (
        <SearchPanel queue={queue} arena={arena} tierName={tier.name} language={language} onCancel={onLeaveQueue} />
      ) : (
        <>
          <button
            type="button"
            onClick={() => setSetupOpen((v) => !v)}
            aria-expanded={setupOpen}
            className="clip-corner-sm mt-3 flex w-full items-center justify-between gap-3 border border-line bg-panel px-3 py-2.5 text-left hover:border-fg/40"
          >
            <span className="min-w-0">
              <span className="block text-[10px] font-bold uppercase tracking-widest text-muted">Match</span>
              <span className="flex items-center gap-2 truncate text-sm font-bold">
                <span aria-hidden className="font-mono text-accent">
                  {ARENA_INFO[arena]?.icon ?? '•'}
                </span>
                {setupSummary({ arenaName, modeName, languageName: offered.length > 1 && language ? languageName(language) : null })}
              </span>
            </span>
            <span className="shrink-0 font-display text-xs font-bold uppercase tracking-wider text-accent">{setupOpen ? 'Done ▴' : 'Change ▾'}</span>
          </button>

          <AnimatePresence initial={false}>
            {setupOpen && (
              <motion.div key="setup" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <section className="mt-4">
                  <h2 className="text-xs font-bold uppercase tracking-widest text-muted">Arena</h2>
                  <div className="mt-2 grid grid-cols-2 gap-2">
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
                          className={`clip-corner-sm relative border-2 px-3 py-2.5 text-left ${active ? 'border-accent bg-accent/10' : 'border-line bg-panel'} disabled:opacity-40`}
                        >
                          {info.fresh && open && (
                            <span className="absolute right-1.5 top-1.5 bg-warn px-1 font-display text-[9px] font-bold uppercase tracking-wider text-ink">New skills</span>
                          )}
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
                  <h2 className="text-xs font-bold uppercase tracking-widest text-muted">Mode</h2>
                  <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Mode">
                    {MODE_INFO.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        role="radio"
                        aria-checked={mode === m.id}
                        disabled={!fits(m.id)}
                        onClick={() => setMode(m.id)}
                        className={`clip-corner-sm border-2 px-2 py-2 text-left disabled:opacity-40 ${mode === m.id ? 'border-accent bg-accent/10' : 'border-line bg-panel'}`}
                      >
                        <div className="font-display text-sm font-bold uppercase tracking-wider">{m.name}</div>
                        <div className="text-[11px] leading-tight text-muted">{fits(m.id) ? m.blurb : `Party too big (max ${teamSizeFor(m.id)})`}</div>
                      </button>
                    ))}
                  </div>
                </section>

                {offered.length > 1 && (
                  <section className="mt-5">
                    <h2 className="text-xs font-bold uppercase tracking-widest text-muted">Language</h2>
                    <div className={`mt-2 grid gap-2 ${LANGUAGE_COLUMNS[offered.length] ?? 'grid-cols-2 sm:grid-cols-4'}`} role="radiogroup" aria-label="Language">
                      {offered.map((id) => (
                        <button
                          key={id}
                          type="button"
                          role="radio"
                          aria-checked={language === id}
                          onClick={() => pickLanguage(id)}
                          className={`clip-corner-sm border-2 py-2.5 font-mono text-sm font-bold ${language === id ? 'border-accent bg-accent/10' : 'border-line bg-panel'}`}
                        >
                          {languageName(id)}
                        </button>
                      ))}
                    </div>
                    <p className="mt-1.5 text-[11px] text-muted">
                      Everyone in a match gets the same questions. You meet players who chose {languageName(language)} first; after {MATCHMAKING.LANGUAGE_MIX_AFTER_MS / 1000}s, players of any
                      language, with language-free questions only.
                    </p>
                  </section>
                )}

                {onSetLoadout && profile && <AbilityPicker profile={profile} arena={arena} arenaName={arenaName} onChange={onSetLoadout} />}

                <section className="clip-corner mt-5 border border-line bg-panel p-4 text-sm text-muted">
                  <ModeRules mode={mode} />
                </section>
              </motion.div>
            )}
          </AnimatePresence>

          {follower ? (
            <p className="clip-corner mt-3 border border-line bg-panel py-4 text-center font-display text-sm font-bold uppercase tracking-wider text-muted">
              Waiting for {leader?.username ?? 'the leader'} to start
            </p>
          ) : (
            <PlayButton
              disabled={!canStart}
              label={!arenas ? 'Connecting…' : party ? `Play · party of ${party.members.length}` : 'Play'}
              onClick={() => onQueue({ mode, arena, characterId, ...(language ? { language } : {}) })}
            />
          )}
        </>
      )}

      {showdown && onJoinShowdown && <ShowdownCard status={showdown} entry={showdownEntry} profile={profile} onJoin={onJoinShowdown} onLeave={onLeaveShowdown} />}
      {cup && onOpenCup && (
        <button
          type="button"
          onClick={onOpenCup}
          className="clip-corner-sm mt-3 flex w-full items-center justify-between border border-warn/60 bg-warn/10 px-3 py-2 text-left text-sm"
        >
          <span>
            ⚔ <b>Friends Cup</b> · {cup.status === 'open' ? `${cup.entrants.length} in, waiting to start` : cup.status === 'running' ? 'in progress' : 'finished'}
          </span>
          <span className="font-display text-xs font-bold uppercase text-warn">Open →</span>
        </button>
      )}

      {!searching && (
        <>
          <h2 className="mt-8 font-display text-lg font-bold uppercase tracking-wider">
            Learn <span className="text-accent">·</span> <span className="text-muted">{arenaName}</span>
          </h2>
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
        </>
      )}

      </div>
      </div>
      {onOpenProfile && <FindPlayer open={finding} onClose={() => setFinding(false)} onFind={onOpenProfile} />}
      <p className="mt-8 text-center text-[11px] text-muted">
        <a href="/privacy" className="underline hover:text-fg">
          Privacy
        </a>{' '}
        ·{' '}
        <a href="/terms" className="underline hover:text-fg">
          Terms
        </a>
      </p>
      </div>
    </main>
  );
}

function MenuButton({ label, icon, onClick, tone = 'text-fg', badge = null }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="clip-corner-sm relative flex min-w-0 flex-1 flex-col sm:w-14 sm:flex-none items-center gap-0.5 border border-line bg-ink/75 py-1.5 backdrop-blur hover:border-fg/40"
    >
      <span aria-hidden className="text-lg leading-none">
        {icon}
      </span>
      <span className={`font-display text-[10px] font-bold uppercase tracking-wider ${tone}`}>{label}</span>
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
      whileTap={{ scale: 0.98 }}
      className="clip-corner relative mt-3 w-full overflow-hidden bg-accent py-4 font-display text-2xl font-bold uppercase tracking-[0.25em] text-ink shadow-[0_0_28px_-4px] shadow-accent disabled:opacity-40 disabled:shadow-none"
    >
      {!calm && !disabled && (
        <motion.span
          aria-hidden
          className="absolute inset-y-0 w-1/3 -skew-x-12 bg-white/35"
          initial={{ left: '-40%' }}
          animate={{ left: '140%' }}
          transition={{ repeat: Infinity, duration: 2.4, repeatDelay: 1.2, ease: 'easeInOut' }}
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
    <section className="clip-corner mt-3 border border-accent/50 bg-panel p-4 text-center" aria-live="polite">
      <p className="text-sm capitalize text-muted">
        {ARENAS.find((a) => a.id === arena)?.name} · {tierName}
        {language && <span className="normal-case"> · {languageName(language)}</span>}
      </p>
      <dl className="mt-3 grid grid-cols-3 gap-2 font-mono text-sm">
        <div>
          <dt className="text-[10px] uppercase tracking-widest text-muted">Time</dt>
          <dd className="text-lg tabular-nums">{seconds}s</dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-widest text-muted">Position</dt>
          <dd className="text-lg tabular-nums">{queue?.position ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-widest text-muted">Range</dt>
          <dd className="text-lg tabular-nums">±{queue ? Math.round(queue.searchWidth) : '—'}</dd>
        </div>
      </dl>
      <p className="mt-3 text-xs text-muted">
        Searching worldwide. Players at your level come first; nearby levels join after {MATCHMAKING.TIER_REACH_STEP_MS / 1000}s, with questions open to everyone.
        Labelled bots fill empty seats after {backfillAt}s once two players are waiting, or after {hardStartAt}s if you are alone.
      </p>
      <button type="button" onClick={onCancel} className="clip-corner-sm mt-4 border border-line px-6 py-2 text-sm font-bold uppercase hover:border-danger hover:text-danger">
        Cancel
      </button>
    </section>
  );
}
