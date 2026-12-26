// Friends Cup: a 1v1 knockout among friends. Create one, invite online friends,
// start it, and follow the bracket. Each duel opens by itself (the match
// screen takes over); between rounds the bracket shows who meets whom next.
import { useState } from 'react';
import { motion } from 'framer-motion';
import { ARENAS, CUP_MAX_PLAYERS, PRESENCE, languageName, tierForLevel } from '@firetech/shared/constants';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import { useNow } from '../../lib/useNow.js';

const arenaName = (id) => ARENAS.find((a) => a.id === id)?.name.replace(' Arena', '') ?? id;

export default function CupScreen({ me, cup, friends, arenas, profile, defaultArena, defaultLanguage, actions, onBack }) {
  return (
    <main className="mx-auto max-w-xl px-4 lg:max-w-3xl pb-24 pt-5 xl:pb-10">
      <header className="flex items-center gap-3">
        <button type="button" onClick={onBack} className="clip-corner-sm border border-line px-3 py-1 text-sm font-bold uppercase" aria-label="Back to home">
          ← Back
        </button>
        <h1 className="font-display text-2xl font-bold uppercase tracking-wider">
          Friends <span className="text-accent">Cup</span>
        </h1>
      </header>
      {!cup ? (
        <CreateCup arenas={arenas} profile={profile} defaultArena={defaultArena} defaultLanguage={defaultLanguage} onCreate={actions.createCup} />
      ) : cup.status === 'open' ? (
        <OpenCup me={me} cup={cup} friends={friends} actions={actions} />
      ) : (
        <Bracket me={me} cup={cup} actions={actions} />
      )}
    </main>
  );
}

function CreateCup({ arenas, profile, defaultArena, defaultLanguage, onCreate }) {
  const tier = tierForLevel(profile?.level.level ?? 0);
  const open = ARENAS.filter((a) => arenas?.find((x) => x.id === a.id)?.tiers.includes(tier.id));
  const [arena, setArena] = useState(open.some((a) => a.id === defaultArena) ? defaultArena : (open[0]?.id ?? 'dsa'));
  const offered = arenas?.find((a) => a.id === arena)?.languages ?? [];
  const [picked, setPicked] = useState(defaultLanguage);
  const language = offered.includes(picked) ? picked : (offered[0] ?? null);

  return (
    <section className="mt-5 space-y-5">
      <p className="clip-corner border border-line bg-panel p-4 text-sm text-muted">
        A <b className="text-fg">1v1 knockout</b> for up to {CUP_MAX_PLAYERS} friends. Every duel is a normal match between two players: 100 HP each,
        last one standing goes through. Top seeds get byes when the bracket isn&apos;t full. Duels earn the usual XP; the cup itself is for bragging
        rights.
      </p>
      <div>
        <h2 className="text-xs font-bold uppercase tracking-widest text-muted">Arena</h2>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {open.map((a) => (
            <button
              key={a.id}
              type="button"
              aria-pressed={arena === a.id}
              onClick={() => setArena(a.id)}
              className={`clip-corner-sm border-2 px-3 py-2 text-left text-sm font-bold ${arena === a.id ? 'border-accent bg-accent/10' : 'border-line bg-panel'}`}
            >
              {arenaName(a.id)}
            </button>
          ))}
        </div>
      </div>
      {offered.length > 1 && (
        <div>
          <h2 className="text-xs font-bold uppercase tracking-widest text-muted">Language</h2>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Language">
            {offered.map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={language === id}
                onClick={() => setPicked(id)}
                className={`clip-corner-sm border-2 py-2 font-mono text-sm font-bold ${language === id ? 'border-accent bg-accent/10' : 'border-line bg-panel'}`}
              >
                {languageName(id)}
              </button>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-muted">Everyone in the cup gets code in this language.</p>
        </div>
      )}
      <button
        type="button"
        disabled={!arenas || !open.length}
        onClick={() => onCreate({ arena, language })}
        className="clip-corner w-full bg-accent py-4 font-display text-lg font-bold uppercase tracking-wider text-ink disabled:opacity-40"
      >
        Create cup
      </button>
    </section>
  );
}

function OpenCup({ me, cup, friends, actions }) {
  const host = cup.host === me.uid;
  const inCup = new Set(cup.entrants.map((e) => e.uid));
  const invitable = (friends?.friends ?? []).filter((f) => f.status !== PRESENCE.OFFLINE && !inCup.has(f.uid));
  const full = cup.entrants.length >= CUP_MAX_PLAYERS;
  return (
    <section className="mt-5 space-y-5">
      <p className="text-sm text-muted">
        {arenaName(cup.arena)}
        {cup.language && ` · ${languageName(cup.language)}`} · {cup.entrants.length}/{CUP_MAX_PLAYERS} players
        {!host && ` · waiting for ${cup.entrants.find((e) => e.uid === cup.host)?.username ?? 'the host'} to start`}
      </p>
      <ul className="grid grid-cols-2 gap-2">
        {cup.entrants.map((e) => (
          <li key={e.uid} className={`clip-corner-sm flex items-center gap-2 border bg-panel p-2 ${e.uid === me.uid ? 'border-accent/70' : 'border-line'}`}>
            <CharacterAvatar characterId={e.characterId} size={32} />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{e.username}</span>
            {e.uid === cup.host && <span className="text-[10px] font-bold uppercase text-warn">host</span>}
          </li>
        ))}
      </ul>
      {host && (
        <div>
          <h2 className="text-xs font-bold uppercase tracking-widest text-muted">Invite online friends</h2>
          {invitable.length ? (
            <ul className="mt-2 space-y-1.5">
              {invitable.map((f) => (
                <li key={f.uid} className="clip-corner-sm flex items-center gap-2 border border-line bg-panel px-2 py-1.5 text-sm">
                  <CharacterAvatar characterId={f.characterId} size={28} />
                  <span className="flex-1 truncate">{f.username}</span>
                  {cup.invited.includes(f.uid) ? (
                    <span className="text-[11px] text-muted">Invited</span>
                  ) : (
                    <button
                      type="button"
                      disabled={full}
                      onClick={() => actions.inviteToCup(f.uid)}
                      className="clip-corner-sm border border-accent px-2 py-0.5 font-display text-[11px] font-bold uppercase text-accent disabled:opacity-40"
                    >
                      Invite
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted">No friends online right now. Add friends by UID from the Friends panel.</p>
          )}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={actions.leaveCup} className="clip-corner-sm border border-line py-3 font-bold uppercase text-muted hover:text-fg">
          {host ? 'Cancel cup' : 'Leave'}
        </button>
        {host && (
          <button
            type="button"
            disabled={cup.entrants.length < 2}
            onClick={actions.startCup}
            className="clip-corner-sm bg-accent py-3 font-display font-bold uppercase text-ink disabled:opacity-40"
          >
            Start · {cup.entrants.length} players
          </button>
        )}
      </div>
    </section>
  );
}

function Bracket({ me, cup, actions }) {
  const now = useNow(500);
  const name = (uid) => cup.entrants.find((e) => e.uid === uid)?.username ?? '—';
  const champion = cup.championId;
  const nextIn = cup.nextRoundAt ? Math.max(0, Math.ceil((cup.nextRoundAt - now) / 1000)) : null;
  const out = cup.forfeited.includes(me.uid) || cup.rounds.some((r) => r.pairings.some((p) => p.winner && p.winner !== me.uid && (p.a === me.uid || p.b === me.uid)));
  const columns = Array.from({ length: cup.totalRounds }, (_, i) => cup.rounds[i] ?? null);
  const roundName = (i) => (i === cup.totalRounds - 1 ? 'Final' : i === cup.totalRounds - 2 ? 'Semis' : `Round ${i + 1}`);

  return (
    <section className="mt-5 space-y-4">
      {champion ? (
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="clip-corner border-2 border-warn bg-warn/10 p-4 text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-warn">Cup champion</p>
          <p className="mt-1 font-display text-3xl font-bold uppercase">{name(champion)} 🏆</p>
        </motion.div>
      ) : (
        <p className="text-sm text-muted" aria-live="polite">
          {arenaName(cup.arena)} · {out ? "You're out — watch the rest of the bracket." : nextIn !== null ? `Next round in ${nextIn}s.` : 'Duels in progress. Yours opens by itself.'}
        </p>
      )}
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
        {columns.map((round, i) => (
          <div key={i} className="w-40 shrink-0">
            <h2 className="mb-2 text-[11px] font-bold uppercase tracking-widest text-muted">{roundName(i)}</h2>
            <ul className="flex flex-col justify-around gap-2" style={{ minHeight: '100%' }}>
              {(round?.pairings ?? Array.from({ length: 2 ** (cup.totalRounds - i - 1) }, (_, k) => ({ id: `tbd${k}` }))).map((p) => (
                <li key={p.id} className={`clip-corner-sm border bg-panel text-sm ${p.live ? 'border-accent' : 'border-line'}`}>
                  {[p.a, p.b].map((uid, k) => (
                    <div
                      key={k}
                      className={`flex items-center justify-between gap-1 px-2 py-1 ${k === 0 ? 'border-b border-line' : ''} ${
                        p.winner && p.winner === uid ? 'font-bold text-fg' : p.winner ? 'text-muted line-through' : ''
                      } ${uid === me.uid ? 'text-accent' : ''}`}
                    >
                      <span className="truncate">{uid ? name(uid) : p.bye ? 'bye' : 'TBD'}</span>
                      {p.winner && p.winner === uid && <span aria-label="through">✓</span>}
                    </div>
                  ))}
                  {p.live && <div className="bg-accent/15 px-2 text-center text-[10px] font-bold uppercase tracking-widest text-accent">Live</div>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <button type="button" onClick={actions.leaveCup} className="clip-corner-sm w-full border border-line py-3 font-bold uppercase text-muted hover:text-fg">
        {champion || out ? 'Close cup' : 'Forfeit and leave'}
      </button>
    </section>
  );
}
