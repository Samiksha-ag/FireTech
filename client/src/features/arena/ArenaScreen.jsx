import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ARENAS, DAMAGE_CAP, LEAVE_XP_PENALTY, LEAVE_RATING_PENALTY, REVIVE, characterById, languageName, tierById, abilityById } from '@firetech/shared/constants';

/** A match's `difficulty` is its learning tier id (older matches: a plain difficulty). */
const tierLabel = (key) => tierById(key)?.name ?? key;
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import CharacterFigure from '../../components/CharacterFigure.jsx';
import RankBadge from '../../components/RankBadge.jsx';
import CountdownRing from '../../components/CountdownRing.jsx';
import SoundToggle from '../../components/SoundToggle.jsx';
import OptionCard from '../../components/OptionCard.jsx';
import PlayerTile from '../../components/PlayerTile.jsx';
import CodeBlock from '../../components/CodeBlock.jsx';
import { useNow } from '../../lib/useNow.js';
import { warVersus } from '../campus/warText.js';
import TeamChatDock from '../chat/TeamChatDock.jsx';

// Staged reveal: correct option → your outcome → HP drains → eliminations.
const STAGE = { outcome: 0.3, hp: 0.6, eliminations: 0.9 };

export default function ArenaScreen({ state, actions }) {
  const { me, match, players, round, reveal, feed, connection } = state;
  const mine = players.find((p) => p.uid === me.uid);
  // Duo/Squad: you, then your team, then the other teams together.
  const team = mine?.team ?? null;
  const rank = (p) => (p.uid === me.uid ? 0 : team && p.team === team ? 1 : 2);
  const ordered = [...players].sort((a, b) => rank(a) - rank(b) || String(a.team ?? '').localeCompare(String(b.team ?? '')));
  const teamPlaysOn = Boolean(team) && players.some((p) => p.team === team && p.alive);
  const resolving = match.phase === 'ROUND_RESOLVE';
  const spectating = mine && !mine.alive;
  // Squad revive round: still out, but this round's question can bring you back.
  const reviving = Boolean(spectating && round?.revive);
  const inRounds = match.phase !== 'LOBBY' && !(match.phase === 'COUNTDOWN' && !round);
  const [confirmLeave, setConfirmLeave] = useState(false);
  // Team chat and voice: only with at least one other human on your team.
  const hasMates = Boolean(team) && players.some((p) => p.team === team && !p.isBot && p.uid !== me.uid);

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-3 pb-6 pt-3 sm:px-4 lg:max-w-6xl lg:px-6 short:max-w-none short:px-4 short:pb-3 short:pt-2">
      <div className="mb-2 flex items-center justify-between gap-3 short:mb-1">
        <span className="truncate text-[11px] font-bold uppercase tracking-widest text-muted">
          {ARENAS.find((a) => a.id === match.arena)?.name.replace(' Arena', '')} · {match.topic ? match.topic.title : 'Mix'} · {match.level ? `${match.level[0].toUpperCase()}${match.level.slice(1)}` : tierLabel(match.difficulty)}
          {match.language && <span className="normal-case"> · {languageName(match.language)}</span>}
          {match.war && team && <span className="normal-case text-accent"> · ⚔ {warVersus(match.war, team)}</span>}
        </span>
        <SoundToggle className="ml-auto" />
        <button
          type="button"
          onClick={() => setConfirmLeave(true)}
          className="clip-corner-sm shrink-0 border border-danger/50 px-3 py-1 font-display text-sm font-bold uppercase tracking-wider text-danger hover:bg-danger/10"
        >
          Exit
        </button>
      </div>
      {confirmLeave && (
        <LeaveDialog
          spectating={spectating}
          placement={players.filter((p) => p.alive).length}
          teamPlaysOn={Boolean(team) && players.some((p) => p.team === team && p.alive && p.uid !== me.uid)}
          rated={match.ranked && !players.some((p) => p.isBot)}
          onStay={() => setConfirmLeave(false)}
          onLeave={() => {
            setConfirmLeave(false);
            actions.leaveMatch();
          }}
        />
      )}

      {connection !== 'connected' && (
        <div className="clip-corner-sm mb-2 border border-warn/60 bg-warn/10 px-3 py-2 text-center text-sm text-warn" role="status">
          Connection lost — reconnecting. Your HP is safe for 45 s.
        </div>
      )}

      {inRounds && <BattleHud players={players} mine={mine} round={round} resolving={resolving} teams={Boolean(team)} />}
      {resolving && reveal?.you && <HitFlash key={reveal.roundIndex} correct={reveal.you.correct} />}
      <AnimatePresence>
        {resolving && reveal?.you?.correct && mine?.streak >= 2 && <StreakBurst key={`s${reveal.roundIndex}`} streak={mine.streak} />}
      </AnimatePresence>
      {spectating && !state.reviveChance && (
        <EliminatedBanner
          key={mine.placement ?? 'team'}
          placement={mine.placement}
          total={team ? new Set(players.map((p) => p.team)).size : players.length}
          teamPlaysOn={teamPlaysOn}
          notes={state.notes}
          onLeave={actions.leaveMatch}
        />
      )}

      {/* Phones and tablets: the players in a row above the question (sideways phones: question left, answers right). Laptops: a side column with your fighter on top. */}
      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-x-6">
      {inRounds && <section aria-label="Players" className={`-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid ${players.length > 8 ? 'sm:grid-cols-5' : 'sm:grid-cols-4'} sm:overflow-visible sm:px-0 lg:sticky lg:top-3 lg:col-start-2 lg:row-span-4 lg:row-start-1 lg:mt-3 lg:grid-cols-1 lg:gap-1.5`}>
        {mine && <MyFighter player={mine} level={state.profile?.level.level ?? 0} outfit={state.profile?.outfit ?? null} />}
        {ordered.map((p) => (
          <div key={p.uid} className="w-36 shrink-0 sm:w-auto">
            <PlayerTile player={p} isMe={p.uid === me.uid} ally={Boolean(team) && p.team === team && p.uid !== me.uid} revealDelay={resolving ? STAGE.hp : 0} />
          </div>
        ))}
      </section>}

      {spectating && (
        <div className="clip-corner-sm mt-3 border border-line bg-panel-2 px-3 py-2 text-center text-sm lg:col-start-1">
          <span className="font-bold text-danger">Eliminated</span>
          {state.reviveChance
            ? ` — but your team is still in. Get ${REVIVE.STREAK} right in a row to come back with ${REVIVE.HP} HP (once a match).`
            : teamPlaysOn
              ? ' — your team plays on, and you share its result. Cheer them on!'
              : ` — ${team ? 'your team' : 'you'} placed #${mine.placement}. Spectating until the end.`}
        </div>
      )}

      <div className={`mt-3 flex-1 lg:col-start-1 short:mt-1 ${inRounds ? '' : 'lg:col-span-2'}`}>
        {/* The lineup stays up through the first countdown; the lobby itself lasts only until everyone loads. */}
        {(match.phase === 'LOBBY' || (match.phase === 'COUNTDOWN' && !round)) && (
          <Lobby match={match} players={players} me={me} startsAt={match.phase === 'COUNTDOWN' ? match.phaseEndsAt : null} />
        )}
        {match.phase === 'COUNTDOWN' && round && <Countdown endsAt={match.phaseEndsAt} resuming />}
        {/* Spectators don't get new questions; they still see the round that knocked them out. */}
        {(match.phase === 'ROUND_ACTIVE' || resolving) && round && (!spectating || reveal?.you || reviving) && (
          <Round
            round={round}
            reveal={resolving ? reveal : null}
            spectating={spectating && !round.revive}
            actions={actions}
            abilities={spectating ? [] : (match.abilities ?? [])}
            othersUsed={feed.filter((e) => e.ability && e.roundIndex === round.roundIndex && e.uid !== me.uid).map((e) => ({ ...e, username: players.find((p) => p.uid === e.uid)?.username ?? 'A player' }))}
          />
        )}
      </div>

      <AnimatePresence>
        {feed.length > 0 && resolving && (
          <motion.ul
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: { delay: STAGE.eliminations } }}
            exit={{ opacity: 0 }}
            className="mt-3 space-y-1 text-sm lg:col-start-1"
            aria-live="polite"
          >
            {feed
              .filter((e) => (e.revived ? reveal?.revived?.includes(e.uid) : reveal?.eliminated?.includes(e.uid)))
              .filter((e, i, all) => all.findLastIndex((x) => x.uid === e.uid && Boolean(x.revived) === Boolean(e.revived)) === i) // knocked out twice: the latest
              .map((e) =>
                e.revived ? (
                  <li key={`r${e.uid}`} className="clip-corner-sm flex items-center gap-2 border border-success/50 bg-success/10 px-3 py-1.5">
                    <span aria-hidden>✚</span>
                    <span className="flex-1">
                      <b>{players.find((p) => p.uid === e.uid)?.username ?? e.uid}</b> is back in the fight with {REVIVE.HP} HP
                    </span>
                  </li>
                ) : (
                  <li key={e.uid} className="clip-corner-sm flex items-center gap-2 border border-danger/50 bg-danger/10 px-3 py-1.5">
                    <span aria-hidden>💀</span>
                    <span className="flex-1">
                      <b>{players.find((p) => p.uid === e.uid)?.username ?? e.uid}</b>{' '}
                      {e.reason === 'disconnect' ? 'dropped out (disconnected)' : e.reason === 'left' ? 'left the match' : 'knocked out by the zone'}
                    </span>
                    {e.placement != null && <span className="font-mono font-bold">#{e.placement}</span>}
                  </li>
                ),
              )}
          </motion.ul>
        )}
      </AnimatePresence>
      </div>
      {hasMates && <TeamChatDock state={state} actions={actions} level={state.profile?.level.level ?? 0} questionOpen={match.phase === 'ROUND_ACTIVE'} />}
    </main>
  );
}

/** The lineup: every fighter's card drops in, one after another. */
/** Laptops only: your character, in the look your level has earned, above the player list. */
function MyFighter({ player, level, outfit }) {
  const c = characterById(player.characterId);
  return (
    <div
      className="clip-corner relative hidden h-56 items-end justify-center overflow-hidden border border-line lg:flex short:hidden"
      style={{ background: `radial-gradient(ellipse 60% 55% at 50% 70%, ${c.primary}40, transparent 70%), linear-gradient(180deg, #1a1512, #0a0a0c)` }}
    >
      <CharacterFigure characterId={c.id} level={level} outfit={outfit} height={200} locked={!player.alive} className="mb-1" />
      <div className="absolute left-2 top-2 font-display text-xs font-bold uppercase tracking-wider" style={{ color: c.primary }}>
        {c.name}
      </div>
      <div className="absolute right-2 top-2 text-right font-mono text-[10px] text-muted">
        LV {level}
        <div className={`font-display text-lg font-bold ${player.alive ? 'text-fg' : 'text-danger'}`}>{player.alive ? `${player.hp} HP` : 'OUT'}</div>
      </div>
    </div>
  );
}

function Lobby({ match, players, me, startsAt }) {
  const reduce = useReducedMotion();
  const arena = ARENAS.find((a) => a.id === match.arena)?.name;
  return (
    <section className="text-center">
      <p className="text-xs font-bold uppercase tracking-widest text-accent">Match found</p>
      <h2 className="mt-1 text-2xl font-display font-bold uppercase tracking-wider">{arena}</h2>
      <p className="mt-0.5 text-sm capitalize text-muted">
        {tierLabel(match.difficulty)} · {players.length} players · {players.filter((p) => p.isBot).length} bots
      </p>
      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {players.map((p, i) => {
          const c = characterById(p.characterId);
          const isMe = p.uid === me.uid;
          const partner = !isMe && match.party?.includes(p.uid);
          const mate = !isMe && !partner && p.team && p.team === players.find((x) => x.uid === me.uid)?.team;
          return (
            <motion.div
              key={p.uid}
              initial={reduce ? false : { opacity: 0, y: -24, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: i * 0.12, type: 'spring', stiffness: 380, damping: 26 }}
              className="clip-corner relative overflow-hidden border-2 bg-panel"
              style={{ borderColor: isMe ? c.primary : 'var(--color-line)', boxShadow: isMe ? `0 0 18px ${c.primary}55` : undefined }}
            >
              <CharacterAvatar characterId={p.characterId} size={160} className="block h-auto w-full" />
              {partner && (
                <span className="absolute left-1.5 top-1.5 bg-success px-1 font-display text-[10px] font-bold uppercase tracking-wider text-ink">Party</span>
              )}
              {mate && (
                <span className="absolute left-1.5 top-1.5 bg-success px-1 font-display text-[10px] font-bold uppercase tracking-wider text-ink">Teammate</span>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/85 to-transparent px-2 pb-1.5 pt-6 text-left">
                <div className="truncate text-sm font-display font-bold uppercase">
                  {p.username}
                  {isMe && <span style={{ color: c.primary }}> ★</span>}
                </div>
                <div className="flex items-center gap-1 text-[10px] text-muted">
                  {p.rating != null && <RankBadge rating={p.rating} size={14} />}
                  <span className="truncate">{p.isBot ? 'BOT · ' : ''}{c.name}</span>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
      {startsAt ? <DropIn endsAt={startsAt} /> : <p className="mt-4 text-sm text-muted">Waiting for everyone to load in…</p>}
    </section>
  );
}

function DropIn({ endsAt }) {
  const now = useNow(100);
  const n = Math.max(0, Math.ceil((endsAt - now) / 1000));
  return (
    <div className="mt-4 flex items-center justify-center gap-3" aria-live="assertive">
      <span className="text-xs font-bold uppercase tracking-widest text-muted">Dropping in</span>
      <AnimatePresence mode="popLayout">
        <motion.span
          key={n}
          initial={{ scale: 1.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.6, opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="font-mono text-5xl font-black tabular-nums text-accent"
        >
          {n || 'GO'}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

function Countdown({ endsAt, resuming }) {
  const now = useNow(100);
  const n = Math.max(0, Math.ceil((endsAt - now) / 1000));
  return (
    <section className="grid place-items-center py-16 text-center" aria-live="assertive">
      <p className="text-xs font-bold uppercase tracking-widest text-muted">{resuming ? 'Resuming match' : 'Get ready'}</p>
      <AnimatePresence mode="popLayout">
        <motion.div
          key={n}
          initial={{ scale: 1.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.6, opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="font-mono text-8xl font-black text-accent tabular-nums"
        >
          {n || 'GO'}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

const FORMAT_HINT = { 'output-prediction': 'Predict the output', debugging: 'Find the bug' };

function Round({ round, reveal, spectating, actions, abilities = [], othersUsed = [] }) {
  const reduce = useReducedMotion();
  const { question } = round;
  const locked = Boolean(round.submitted) || Boolean(reveal) || spectating;
  const isCode = question.format === 'output-prediction' || question.format === 'debugging';

  useEffect(() => {
    if (locked) return undefined;
    function onKey(e) {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= question.options.length) {
        e.preventDefault();
        actions.select(question.options[n - 1].id); // the reducer ignores an option Scan removed
      } else if (e.key === 'Enter' && round.selected) {
        e.preventDefault();
        actions.submit(round.selected);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [locked, question, round.selected, actions]);

  function optionState(id) {
    if (reveal?.correctOptionId) {
      if (id === reveal.correctOptionId) return 'correct';
      if (id === round.submitted) return 'wrong';
      return 'dim';
    }
    if (id === round.submitted) return 'locked';
    if (round.removed?.includes(id)) return 'dim';
    if (id === round.selected) return 'selected';
    return 'idle';
  }

  return (
    <section aria-label={`Round ${round.roundIndex + 1}`} className="short:grid short:grid-flow-dense short:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] short:content-start short:gap-x-3 short:[&>*]:col-start-1">
      <header className="flex items-center gap-3">
        <CountdownRing deadlineAt={round.deadlineAt} windowMs={round.windowMs} frozen={Boolean(reveal)} tick={!round.submitted} />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold uppercase tracking-widest text-muted">
            Round {round.roundIndex + 1}
            {round.totalRounds ? ` / ${round.totalRounds}` : ''}
            {round.difficulty && <span className="ml-2 capitalize text-fg">{round.difficulty}</span>}
          </div>
          <div className="truncate text-sm text-muted">{FORMAT_HINT[question.format] ?? 'Pick one answer'}</div>
        </div>
      </header>
      {round.revive && !reveal && (
        <p className="clip-corner-sm mt-2 border border-success/60 bg-success/10 px-3 py-1.5 text-sm font-bold text-success" role="status">
          ✚ Revive round: {round.revive.needed - round.revive.streak} more right in a row brings you back with {round.revive.hp} HP.
        </p>
      )}

      <motion.div
        key={round.roundIndex}
        initial={reduce ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="clip-corner mt-3 border border-line bg-panel p-4 short:mt-2 short:p-3"
      >
        <p className="text-[15px] font-semibold leading-snug">{question.prompt}</p>
        {question.codeBlock && (
          <CodeBlock code={question.codeBlock} language={question.language} label={question.codeLabel} numbered={question.format === 'debugging'} className="mt-3" />
        )}
      </motion.div>

      {abilities.length > 0 && !reveal && !round.revive && (
        <AbilityBar abilities={abilities} active={round.ability} disabled={Boolean(round.submitted) || Boolean(round.ability)} onUse={actions.activateAbility} />
      )}
      {othersUsed.length > 0 && !reveal && (
        <p className="mt-2 text-xs text-muted" aria-live="polite">
          {othersUsed.map((e) => `${e.username} used ${abilityById(e.ability)?.icon ?? ''} ${abilityById(e.ability)?.name ?? e.ability}`).join(' · ')}
        </p>
      )}

      <div className="mt-3 space-y-2 lg:grid lg:grid-cols-2 lg:gap-2 lg:space-y-0 short:col-start-2! short:row-span-6 short:row-start-1 short:mt-0 short:space-y-1.5">
        {question.options.map((o, i) => (
          <OptionCard
            key={o.id}
            index={i}
            option={o}
            code={isCode}
            state={optionState(o.id)}
            disabled={locked || Boolean(round.removed?.includes(o.id))}
            onPick={actions.submit}
          />
        ))}
      </div>

      <div className="mt-3 min-h-14" aria-live="polite">
        {!reveal && round.submitted && !spectating && (
          <p className="text-center text-sm text-muted">Locked in. Results when the round closes…</p>
        )}
        {!reveal && !round.submitted && !spectating && (
          <p className="hidden text-center text-xs text-muted sm:block">Tap an answer, or press 1–{question.options.length} then Enter.</p>
        )}
        {reveal && <Outcome reveal={reveal} answered={Boolean(round.submitted)} />}
      </div>
    </section>
  );
}

/** Knowledge Abilities: one per round, each once a match, before answering. */
function AbilityBar({ abilities, active, disabled, onUse }) {
  return (
    <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Abilities">
      {abilities.map(({ id, used }) => {
        const a = abilityById(id);
        const on = active === id;
        return (
          <button
            key={id}
            type="button"
            disabled={used || disabled}
            onClick={() => onUse(id)}
            title={a?.blurb}
            className={`clip-corner-sm border px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider ${
              on ? 'border-warn bg-warn/20 text-warn' : used ? 'border-line text-muted line-through opacity-50' : 'border-accent/70 text-accent hover:bg-accent/10 disabled:opacity-40'
            }`}
            aria-pressed={on}
          >
            {a?.icon} {a?.name ?? id}
            {on && ' · on'}
          </button>
        );
      })}
    </div>
  );
}

function Outcome({ reveal, answered }) {
  const you = reveal.you;
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: STAGE.outcome, duration: 0.25 }}
      className="clip-corner-sm border border-line bg-panel-2 p-3"
    >
      {you?.revive && (
        <p className="font-bold">
          {you.revive.revived ? (
            <span className="text-success">✚ Back in the fight! {you.hp} HP</span>
          ) : you.correct ? (
            <span className="text-success">
              ✓ Correct · {you.revive.streak} of {you.revive.needed} toward your revive
            </span>
          ) : (
            <span className="text-danger">{answered ? '✗ Wrong' : '⏱ Too late'} · the revive count starts again</span>
          )}
        </p>
      )}
      {you && !you.revive && (
        <p className="flex items-baseline justify-between font-bold">
          {you.correct ? (
            <span className="text-success">✓ Correct</span>
          ) : (
            <span className="text-danger">{answered ? '✗ Wrong' : '⏱ Too late'}</span>
          )}
          <span className="font-mono tabular-nums">
            {you.correct ? <span className="text-success">+{you.points} pts</span> : <span className="text-danger">−{you.damage} HP</span>}
          </span>
        </p>
      )}
      {you?.covered && <p className="mt-1 text-xs text-success">🛡 Covered: a teammate got theirs right, so you took half damage.</p>}
      {you?.shielded && <p className="mt-1 text-xs text-success">🛡 Shield held: no HP lost, and your streak lives on.</p>}
      {you?.ability === 'overclock' && you.correct && <p className="mt-1 text-xs text-warn">⚡ Overclocked: double points.</p>}
      {reveal.explanation && (
        <div className="mt-2 border-l-2 border-accent pl-2.5 text-sm">
          <div className="text-[10px] font-display font-bold uppercase tracking-widest text-accent">
            💡 Learn{reveal.topic && <span className="ml-1.5 font-mono normal-case tracking-normal text-muted">#{reveal.topic}</span>}
          </div>
          <p className="mt-0.5 text-fg/85">{reveal.explanation}</p>
        </div>
      )}
    </motion.div>
  );
}

/** Delays a value, so counters change in step with the staged reveal instead of spoiling it. */
function useDelayed(value, ms) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (ms <= 0) {
      setShown(value);
      return undefined;
    }
    const id = setTimeout(() => setShown(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return shown;
}

/** Battle-royale strip: survivors, the zone (this round's miss damage), your score and streak. */
function BattleHud({ players, mine, round, resolving, teams = false }) {
  // In Duo and Squad the count that matters is teams still in.
  const standing = players.filter((p) => p.alive);
  const alive = useDelayed(teams ? new Set(standing.map((p) => p.team)).size : standing.length, resolving ? STAGE.eliminations * 1000 : 0);
  const damage = round?.damage ?? 0;
  const zone = Math.min(1, damage / DAMAGE_CAP);
  return (
    <section aria-label="Battle status" className="clip-corner-sm mb-2 grid grid-cols-[auto_1fr_auto] items-center gap-3 border border-line bg-panel px-3 py-1.5 short:mb-1 short:py-1">
      <div className="text-center leading-none">
        <motion.div key={alive} initial={{ scale: 1.5, color: '#f43f5e' }} animate={{ scale: 1, color: '#e6edf3' }} className="font-mono text-xl font-black tabular-nums">
          {alive}
        </motion.div>
        <div className="mt-0.5 text-[9px] font-bold uppercase tracking-widest text-muted">{teams ? 'Teams' : 'Alive'}</div>
      </div>
      <div className="min-w-0">
        <div className="flex items-baseline justify-between text-[10px] font-bold uppercase tracking-widest">
          <span className="text-danger">Zone</span>
          <span className="font-mono normal-case tracking-normal text-muted">miss = −{damage} HP</span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden bg-ink" role="meter" aria-label="Zone damage" aria-valuemin={0} aria-valuemax={DAMAGE_CAP} aria-valuenow={damage}>
          <motion.div
            className="h-full"
            style={{ background: 'linear-gradient(90deg, #f59e0b, #f43f5e)' }}
            initial={false}
            animate={{ width: `${Math.max(6, zone * 100)}%` }}
            transition={{ duration: 0.6 }}
          />
        </div>
      </div>
      <div className="text-right leading-none">
        <div className="font-mono text-xl font-black tabular-nums text-accent">{mine?.score ?? 0}</div>
        <div className="mt-0.5 text-[9px] font-bold uppercase tracking-widest text-muted">
          {mine?.streak >= 2 ? <span className="text-warn">🔥 ×{mine.streak}</span> : 'Points'}
        </div>
      </div>
    </section>
  );
}

/** A screen-edge flash as the outcome lands: green for a hit, red for taking damage. */
function HitFlash({ correct }) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  const color = correct ? '34,197,94' : '244,63,94';
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-40"
      style={{ boxShadow: `inset 0 0 120px 30px rgba(${color},0.55)` }}
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 0] }}
      transition={{ delay: STAGE.outcome, duration: 0.7, times: [0, 0.25, 1] }}
    />
  );
}

function StreakBurst({ streak }) {
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-1/3 z-40 text-center"
      initial={{ opacity: 0, scale: 2.2 }}
      animate={{ opacity: [0, 1, 1, 0], scale: [2.2, 1, 1, 0.9] }}
      transition={{ delay: STAGE.outcome + 0.1, duration: 1.4, times: [0, 0.2, 0.75, 1] }}
    >
      <span className="text-5xl font-display font-bold uppercase italic tracking-wider text-warn" style={{ textShadow: '0 0 24px rgba(245,158,11,.7)' }}>
        🔥 Streak ×{streak}
      </span>
    </motion.div>
  );
}

/**
 * Confirms the Exit button. Leaving while alive is a forfeit with a real cost;
 * once you are knocked out it is free, you only stop watching.
 */
function LeaveDialog({ spectating, placement, teamPlaysOn = false, rated, onStay, onLeave }) {
  const stayRef = useRef(null);
  useEffect(() => {
    stayRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onStay();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStay]);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="leave-title" className="fixed inset-0 z-50 grid place-items-center bg-ink/80 px-6 backdrop-blur-sm">
      <div className="clip-corner w-full max-w-sm border border-danger/50 bg-panel p-5">
        <h2 id="leave-title" className="font-display text-2xl font-bold uppercase tracking-wider">
          {spectating ? 'Leave the match?' : 'Quit the match?'}
        </h2>
        {spectating ? (
          <p className="mt-2 text-sm text-muted">You are already out, so leaving costs nothing. Your place still counts when the match ends.</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted">The others keep playing. If you quit now:</p>
            <ul className="mt-2 space-y-1 text-sm">
              <li>
                {teamPlaysOn ? (
                  <>⚠ You are knocked out. Your team plays on without you, one player short.</>
                ) : (
                  <>
                    ⚠ You are knocked out and placed <b>#{placement}</b>, last of the players still in.
                  </>
                )}
              </li>
              <li>
                ⚠ You lose <b className="text-danger">{LEAVE_XP_PENALTY} XP</b> and earn no coins for this match.
              </li>
              {rated && (
                <li>
                  ⚠ You lose <b className="text-danger">{LEAVE_RATING_PENALTY} rating</b> on top of the last-place loss.
                </li>
              )}
            </ul>
          </>
        )}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button ref={stayRef} type="button" onClick={onStay} className="clip-corner-sm bg-accent py-2.5 font-display font-bold uppercase tracking-wider text-ink">
            {spectating ? 'Keep watching' : 'Keep playing'}
          </button>
          <button type="button" onClick={onLeave} className="clip-corner-sm border border-danger/60 py-2.5 font-display font-bold uppercase tracking-wider text-danger hover:bg-danger/10">
            {spectating ? 'Leave' : 'Quit'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Shown once when you're knocked out; dismissing leaves you spectating. */
function EliminatedBanner({ placement, total, teamPlaysOn = false, notes, onLeave }) {
  const [open, setOpen] = useState(true);
  const reduce = useReducedMotion();
  const right = notes.filter((n) => n.correct).length;
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-label="Eliminated"
          className="fixed inset-0 z-50 grid place-items-center bg-ink/80 px-6 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { delay: reduce ? 0 : STAGE.eliminations + 0.5 } }}
          exit={{ opacity: 0 }}
        >
          <div className="w-full max-w-sm text-center">
            <motion.p
              initial={reduce ? false : { scale: 2, opacity: 0 }}
              animate={{ scale: 1, opacity: 1, transition: { delay: STAGE.eliminations + 0.6 } }}
              className="text-4xl font-display font-bold uppercase italic tracking-wider text-danger"
              style={{ textShadow: '0 0 24px rgba(244,63,94,.6)' }}
            >
              Eliminated
            </motion.p>
            {teamPlaysOn ? (
              <p className="mt-2 text-lg font-bold text-success">Your team is still in. You share its result.</p>
            ) : (
              <p className="mt-2 font-mono text-5xl font-black">
                #{placement}
                <span className="text-lg text-muted"> / {total}</span>
              </p>
            )}
            <p className="mt-3 text-sm text-muted">
              {right} of {notes.length} answered right. Every question is waiting in your <b className="text-fg">Battle Notes</b> at the
              end, with the answer and why.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setOpen(false)} className="clip-corner-sm border border-line bg-panel py-3 font-bold uppercase">
                Spectate
              </button>
              <button type="button" onClick={onLeave} className="clip-corner-sm border border-line bg-panel py-3 font-bold uppercase text-muted">
                Leave match
              </button>
            </div>
            <p className="mt-2 text-xs text-muted">Leaving now is free: you are already out.</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
