import { useState } from 'react';
import AbilityPicker from './AbilityPicker.jsx';
import { motion } from 'framer-motion';
import { ARENAS, MATCHMAKING, DEFAULT_CHARACTER_ID, MODES, COVER_FACTOR, languageName, teamSizeFor, tierForLevel, learningLevel, CURRICULUM } from '@firetech/shared/constants';
import ProfileCard from './ProfileCard.jsx';
import CharacterPicker from './CharacterPicker.jsx';
import LearningPath from './LearningPath.jsx';
import PartyBar from '../party/PartyBar.jsx';
import SoundToggle from '../../components/SoundToggle.jsx';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import { useNow } from '../../lib/useNow.js';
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

export default function HomeScreen({ me, profile, arenas, screen, queue, lastQueue, party, onLeaveParty, partyChat = null, onOpenLeaderboard, onQueue, onLeaveQueue, onSignOut, onOpenAccount = null, cup = null, onOpenCup = null, onOpenNotes = null, onOpenSkills = null, onPlacement = null, onPractise = null, online = null, onOpenTracks = null, onOpenCampus = null, onOpenSkillCard = null, onOpenCommunity = null, onSetLoadout = null, warOpen = false, showdown = null, showdownEntry = null, onJoinShowdown = null, onLeaveShowdown = null }) {
  const [arena, setArena] = useState(lastQueue?.arena ?? 'dsa');
  const [chosenMode, setMode] = useState(lastQueue?.mode ?? MODES.SOLO);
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
  const searching = screen === 'queue';
  // In a party only the leader starts the search; everyone else waits for them.
  const leader = party ? party.members.find((m) => m.uid === party.leader) : null;
  const follower = Boolean(party && party.leader !== me.uid);

  return (
    <main className="mx-auto max-w-xl px-4 pb-24 pt-5 xl:pb-10">
      <header className="flex flex-wrap items-center justify-between gap-y-2">
        <h1 className="text-2xl font-display font-bold uppercase tracking-wider">
          Fire<span className="text-accent">Tech</span>
        </h1>
        <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="clip-corner-sm border border-warn/60 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-warn hover:bg-warn/10"
          >
            🏆 Leaderboard
          </button>
          {onOpenCampus && (
            <button
              type="button"
              onClick={onOpenCampus}
              className="clip-corner-sm border border-success/60 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-success hover:bg-success/10"
            >
              🎓 Campus
              {warOpen && <span className="ml-1.5 bg-success px-1 text-[10px] text-ink">⚔ War open</span>}
            </button>
          )}
          {onOpenSkillCard && (
            <button
              type="button"
              onClick={onOpenSkillCard}
              className="clip-corner-sm border border-accent/60 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-accent hover:bg-accent/10"
            >
              🪪 Skill card
            </button>
          )}
          {onOpenCommunity && (
            <button
              type="button"
              onClick={onOpenCommunity}
              className="clip-corner-sm border border-line px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-muted hover:border-fg/40 hover:text-fg"
            >
              ✍ Questions
            </button>
          )}
          {onOpenNotes && (
            <button
              type="button"
              onClick={onOpenNotes}
              className="clip-corner-sm border border-line px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-fg hover:bg-panel"
            >
              📘 Notes
            </button>
          )}
          {onOpenCup && (
            <button
              type="button"
              onClick={onOpenCup}
              className="clip-corner-sm border border-accent/60 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-accent hover:bg-accent/10"
            >
              ⚔ Cup
            </button>
          )}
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

      {online && <OnlineNow {...online} />}

      <div className="mt-4">
        <ProfileCard me={me} profile={profile} characterId={characterId} />
      </div>

      {party && <PartyBar party={party} me={me} onLeave={onLeaveParty} />}
      {party && partyChat}
      {showdown && onJoinShowdown && <ShowdownCard status={showdown} entry={showdownEntry} profile={profile} onJoin={onJoinShowdown} onLeave={onLeaveShowdown} />}
      {profile && onOpenTracks && !searching && <TrackCard profile={profile} arenas={arenas} onOpen={onOpenTracks} onPractise={onPractise && !party ? onPractise : null} />}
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

      {searching ? (
        <SearchPanel queue={queue} arena={arena} tierName={tier.name} language={language} characterId={characterId} onCancel={onLeaveQueue} />
      ) : (
        <>
          <CharacterPicker level={level} selected={characterId} onSelect={setPicked} />

          <section className="mt-6">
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
                    className={`clip-corner-sm relative border-2 px-3 py-2.5 text-left ${
                      active ? 'border-accent bg-accent/10' : 'border-line bg-panel'
                    } disabled:opacity-40`}
                  >
                    {info.fresh && open && (
                      <span className="absolute right-1.5 top-1.5 bg-warn px-1 text-[9px] font-display font-bold uppercase tracking-wider text-ink">
                        New skills
                      </span>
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

          <section className="mt-6">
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
            <section className="mt-6">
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
                Everyone in a match gets the same questions. You meet players who chose {languageName(language)} first; after {MATCHMAKING.LANGUAGE_MIX_AFTER_MS / 1000}s, players of any language, with language-free questions only.
              </p>
            </section>
          )}

          {onSetLoadout && profile && (
            <AbilityPicker profile={profile} arena={arena} arenaName={ARENAS.find((a) => a.id === arena)?.name.replace(' Arena', '') ?? arena} onChange={onSetLoadout} />
          )}

          <LearningPath
            arena={arena}
            level={levelIn(arena)}
            realLevel={level}
            placement={profile?.placements?.[arena] ?? null}
            onPlacement={onPlacement && isOpen(arena) && !party && CURRICULUM[arena]?.length ? () => onPlacement({ arena, language }) : null}
            onOpenSkills={onOpenSkills}
            onPractise={onPractise && !party ? (chapter) => onPractise({ kind: 'chapter', arena, chapter, language }) : null}
          />

          <section className="clip-corner mt-6 border border-line bg-panel p-4 text-sm text-muted">
            <ModeRules mode={mode} />
          </section>

          {follower ? (
            <p className="clip-corner mt-6 border border-line bg-panel py-4 text-center font-display text-sm font-bold uppercase tracking-wider text-muted">
              Waiting for {leader?.username ?? 'the leader'} to start
            </p>
          ) : (
            <button
              type="button"
              disabled={!canStart}
              onClick={() => onQueue({ mode, arena, characterId, ...(language ? { language } : {}) })}
              className="clip-corner mt-6 w-full bg-accent py-4 text-lg font-display font-bold uppercase tracking-wider text-ink active:scale-[0.99] disabled:opacity-40"
            >
              {!arenas ? 'Connecting…' : party ? `Find match · party of ${party.members.length}` : 'Find match'}
            </button>
          )}
        </>
      )}
      <p className="mt-8 text-center text-[11px] text-muted">
        <a href="/privacy" className="underline hover:text-fg">
          Privacy
        </a>{' '}
        ·{' '}
        <a href="/terms" className="underline hover:text-fg">
          Terms
        </a>
      </p>
    </main>
  );
}

function SearchPanel({ queue, arena, tierName, language, characterId, onCancel }) {
  const now = useNow(250);
  const elapsed = queue ? queue.elapsedMs + (now - queue.receivedAt) : 0;
  const seconds = Math.floor(elapsed / 1000);
  const backfillAt = MATCHMAKING.BACKFILL_AFTER_MS / 1000;
  const hardStartAt = MATCHMAKING.HARD_START_MS / 1000;

  return (
    <section className="clip-corner mt-8 border border-line bg-panel p-6 text-center" aria-live="polite">
      <div className="relative mx-auto grid size-28 place-items-center" aria-hidden>
        {[0, 0.6, 1.2].map((delay) => (
          <motion.span
            key={delay}
            className="absolute inset-0 border-2 border-accent"
            style={{ borderRadius: '50%' }}
            initial={{ scale: 0.6, opacity: 0.8 }}
            animate={{ scale: 1.25, opacity: 0 }}
            transition={{ repeat: Infinity, duration: 1.8, delay, ease: 'easeOut' }}
          />
        ))}
        <div className="overflow-hidden" style={{ borderRadius: '50%' }}>
          <CharacterAvatar characterId={characterId} size={80} />
        </div>
      </div>
      <h2 className="mt-5 text-xl font-display font-bold uppercase tracking-wider">Searching</h2>
      <p className="mt-1 text-sm capitalize text-muted">
        {ARENAS.find((a) => a.id === arena)?.name} · {tierName}
        {language && <span className="normal-case"> · {languageName(language)}</span>}
      </p>
      <dl className="mt-5 grid grid-cols-3 gap-2 font-mono text-sm">
        <div>
          <dt className="text-[10px] uppercase tracking-widest text-muted">Time</dt>
          <dd className="tabular-nums">{seconds}s</dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-widest text-muted">Position</dt>
          <dd className="tabular-nums">{queue?.position ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-widest text-muted">Range</dt>
          <dd className="tabular-nums">±{queue ? Math.round(queue.searchWidth) : '—'}</dd>
        </div>
      </dl>
      <p className="mt-4 text-xs text-muted">
        Searching worldwide. Players at your level come first; nearby levels join after {MATCHMAKING.TIER_REACH_STEP_MS / 1000}s, with questions open to
        everyone. Labelled bots fill empty seats after {backfillAt}s once two players are waiting, or after {hardStartAt}s if you
        are alone.
      </p>
      <button type="button" onClick={onCancel} className="clip-corner-sm mt-5 border border-line px-6 py-2 text-sm font-bold uppercase">
        Cancel
      </button>
    </section>
  );
}
