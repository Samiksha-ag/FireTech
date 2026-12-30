// Friends Cup: a 1v1 knockout among friends. Create one, invite online friends,
// start it, and follow the bracket. Each duel opens by itself (the match
// screen takes over); between rounds the bracket shows who meets whom next.
import { useState } from 'react';
import { motion } from 'framer-motion';
import { ARENAS, CUP_MAX_PLAYERS, PRESENCE, languageName, tierForLevel } from '@firetech/shared/constants';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import GameScreen from '../../components/GameScreen.jsx';
import { arenaLook } from '../modes/arenaLook.js';
import { useNow } from '../../lib/useNow.js';

const arenaName = (id) => ARENAS.find((a) => a.id === id)?.name.replace(' Arena', '') ?? id;

export default function CupScreen({ me, cup, friends, arenas, profile, defaultArena, defaultLanguage, actions, onBack }) {
  return (
    <GameScreen title="Friends Cup" icon="🏆" me={me} profile={profile} onClose={onBack}>
      {!cup ? (
        <CreateCup arenas={arenas} profile={profile} defaultArena={defaultArena} defaultLanguage={defaultLanguage} onCreate={actions.createCup} />
      ) : cup.status === 'open' ? (
        <OpenCup me={me} cup={cup} friends={friends} actions={actions} />
      ) : (
        <Bracket me={me} cup={cup} actions={actions} />
      )}
    </GameScreen>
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
    <section className="mx-auto grid max-w-5xl gap-3 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-5">
      <div
        className="clip-corner relative h-fit overflow-hidden border border-accent/45 p-4 lg:p-6"
        style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 120%, #ff5a1f55, transparent 70%), linear-gradient(160deg, #ffb40026, #121216 60%)', boxShadow: '0 0 40px -18px #ffb400' }}
      >
        <span aria-hidden className="pointer-events-none absolute -right-3 -top-4 text-[110px] leading-none opacity-20 lg:text-[150px]">
          🏆
        </span>
        <p className="relative font-display text-xs font-bold uppercase tracking-[0.3em] text-accent">1v1 knockout</p>
        <h2 className="relative mt-1 font-display text-2xl font-bold uppercase leading-tight tracking-wider text-white lg:text-4xl">
          Who is the best
          <br />
          among your friends?
        </h2>
        <ul className="relative mt-3 space-y-1.5 text-sm text-fg/85">
          <li>⚔ Up to {CUP_MAX_PLAYERS} friends, one duel at a time</li>
          <li>❤ 100 HP each, last one standing goes through</li>
          <li>🎟 Top seeds get byes when the bracket isn&apos;t full</li>
          <li>⭐ Duels earn the usual XP; the cup is for bragging rights</li>
        </ul>
      </div>
      <div className="space-y-4">
      <div>
        <h2 className="font-display text-xs font-bold uppercase tracking-widest text-fg/80 lg:text-sm">Arena</h2>
        <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:gap-2">
          {open.map((a) => {
            const look = arenaLook(a.id);
            const on = arena === a.id;
            return (
              <button
                key={a.id}
                type="button"
                aria-pressed={on}
                onClick={() => setArena(a.id)}
                className="clip-corner-sm flex items-center gap-2 border-2 px-2.5 py-2 text-left font-display text-sm font-bold uppercase tracking-wide transition-[filter] hover:brightness-125"
                style={on ? { borderColor: look.hue, background: `linear-gradient(135deg, ${look.hue}44, #121216 80%)`, boxShadow: `0 0 16px -6px ${look.hue}` } : { borderColor: `${look.hue}33`, background: '#121216e6' }}
              >
                <span aria-hidden style={{ color: look.hue }}>
                  {look.icon}
                </span>
                <span className="truncate text-white">{arenaName(a.id)}</span>
              </button>
            );
          })}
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
                className={`clip-corner-sm border-2 py-2 font-mono text-sm font-bold ${language === id ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-[#121216e6]'}`}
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
        className="clip-corner w-full py-4 font-display text-lg font-bold uppercase tracking-widest text-ink hover:brightness-110 disabled:opacity-40"
        style={{ background: 'linear-gradient(100deg, #ff5a1f, #ffb400)' }}
      >
        🏆 Create cup
      </button>
      </div>
    </section>
  );
}

function OpenCup({ me, cup, friends, actions }) {
  const host = cup.host === me.uid;
  const inCup = new Set(cup.entrants.map((e) => e.uid));
  const invitable = (friends?.friends ?? []).filter((f) => f.status !== PRESENCE.OFFLINE && !inCup.has(f.uid));
  const full = cup.entrants.length >= CUP_MAX_PLAYERS;
  return (
    <section className="mx-auto max-w-4xl space-y-4">
      <p className="clip-corner-sm border border-accent/40 bg-accent/5 px-3 py-2 text-sm text-fg/85">
        <b className="font-display uppercase tracking-wider text-accent">{arenaLook(cup.arena).icon} {arenaName(cup.arena)}</b>
        {cup.language && ` · ${languageName(cup.language)}`} · {cup.entrants.length}/{CUP_MAX_PLAYERS} players
        {!host && ` · waiting for ${cup.entrants.find((e) => e.uid === cup.host)?.username ?? 'the host'} to start`}
      </p>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {cup.entrants.map((e) => (
          <li key={e.uid} className={`clip-corner-sm flex items-center gap-2 border p-2 ${e.uid === me.uid ? 'border-accent/70 bg-accent/10' : 'border-line bg-[#121216e6]'}`}>
            <CharacterAvatar characterId={e.characterId} size={36} />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{e.username}</span>
            {e.uid === cup.host && <span className="text-[10px] font-bold uppercase text-warn">host</span>}
          </li>
        ))}
      </ul>
      {host && (
        <div>
          <h2 className="font-display text-xs font-bold uppercase tracking-widest text-fg/80 lg:text-sm">Invite online friends</h2>
          {invitable.length ? (
            <ul className="mt-2 space-y-1.5">
              {invitable.map((f) => (
                <li key={f.uid} className="clip-corner-sm flex items-center gap-2 border border-line bg-[#121216e6] px-2 py-1.5 text-sm">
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
            className="clip-corner-sm py-3 font-display font-bold uppercase tracking-wider text-ink hover:brightness-110 disabled:opacity-40"
            style={{ background: 'linear-gradient(100deg, #ff5a1f, #ffb400)' }}
          >
            ⚔ Start · {cup.entrants.length} players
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
    <section className="mx-auto max-w-5xl space-y-4">
      {champion ? (
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="clip-corner border-2 border-warn p-4 text-center"
          style={{ background: 'radial-gradient(ellipse 80% 70% at 50% 120%, #ff5a1f66, transparent 70%), linear-gradient(160deg, #ffb40033, #121216 60%)', boxShadow: '0 0 40px -12px #ffb400' }}
        >
          <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-warn">Cup champion</p>
          <p className="mt-1 font-display text-3xl font-bold uppercase">{name(champion)} 🏆</p>
        </motion.div>
      ) : (
        <p className="clip-corner-sm border border-accent/40 bg-accent/5 px-3 py-2 text-sm text-fg/85" aria-live="polite">
          {arenaName(cup.arena)} · {out ? "You're out — watch the rest of the bracket." : nextIn !== null ? `Next round in ${nextIn}s.` : 'Duels in progress. Yours opens by itself.'}
        </p>
      )}
      <div className="flex gap-3 overflow-x-auto pb-2">
        {columns.map((round, i) => (
          <div key={i} className="w-44 shrink-0 lg:w-52">
            <h2 className="mb-2 font-display text-xs font-bold uppercase tracking-widest" style={{ color: i === cup.totalRounds - 1 ? '#ffb400' : '#ffffffaa' }}>
              {i === cup.totalRounds - 1 ? '🏆 ' : ''}
              {roundName(i)}
            </h2>
            <ul className="flex flex-col justify-around gap-2" style={{ minHeight: '100%' }}>
              {(round?.pairings ?? Array.from({ length: 2 ** (cup.totalRounds - i - 1) }, (_, k) => ({ id: `tbd${k}` }))).map((p) => (
                <li key={p.id} className={`clip-corner-sm border bg-[#121216e6] text-sm ${p.live ? 'border-accent shadow-[0_0_16px_-6px_#ffb400]' : 'border-line'}`}>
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
