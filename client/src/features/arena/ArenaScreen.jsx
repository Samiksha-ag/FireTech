import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ARENAS, DAMAGE_CAP, LEAVE_XP_PENALTY, LEAVE_RATING_PENALTY, REVIVE, characterById, languageName, tierById, abilityById } from '@firetech/shared/constants';

/** A match's `difficulty` is its learning tier id (older matches: a plain difficulty). */
const tierLabel = (key) => tierById(key)?.name ?? key;
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import RankBadge from '../../components/RankBadge.jsx';
import CountdownRing from '../../components/CountdownRing.jsx';
import SoundToggle from '../../components/SoundToggle.jsx';
import OptionCard from '../../components/OptionCard.jsx';
import HPBar from '../../components/HPBar.jsx';
import { GameBackdrop } from '../../components/GameScreen.jsx';
import { MY_HUE, RIVAL_HUES } from '../results/resultText.js';
import CodeBlock from '../../components/CodeBlock.jsx';
import { useNow } from '../../lib/useNow.js';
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

  const hues = teamHues(ordered, team);
  const arenaLine = (
    <>
      {ARENAS.find((a) => a.id === match.arena)?.name.replace(' Arena', '')} · {match.topic ? match.topic.title : 'Mix'} · {match.level ? `${match.level[0].toUpperCase()}${match.level.slice(1)}` : tierLabel(match.difficulty)}
      {match.language && <span className="normal-case"> · {languageName(match.language)}</span>}
    </>
  );
  const knocked = resolving
    ? feed
        .filter((e) => (e.revived ? reveal?.revived?.includes(e.uid) : reveal?.eliminated?.includes(e.uid)))
        .filter((e, i, all) => all.findLastIndex((x) => x.uid === e.uid && Boolean(x.revived) === Boolean(e.revived)) === i) // knocked out twice: the latest
    : [];

  return (
    <main className="relative flex h-dvh w-full select-none flex-col overflow-hidden">
      <GameBackdrop />
      {/* top: what you're playing, the battle bar, your points and the way out */}
      <header className="relative z-20 grid shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-2 pt-1.5 lg:px-4 lg:pt-3">
        <span className="truncate font-display text-[10px] font-bold uppercase tracking-widest text-fg/55 lg:text-xs">{arenaLine}</span>
        {inRounds ? <BattleHud players={ordered} mine={mine} round={round} resolving={resolving} team={team} hues={hues} /> : <span />}
        <div className="flex items-center justify-end gap-1.5 lg:gap-2">
          {inRounds && (
            <div className="mr-1 text-right leading-none">
              <div className="font-mono text-lg font-black tabular-nums text-accent lg:text-2xl">{mine?.score ?? 0}</div>
              <div className="mt-0.5 font-display text-[9px] font-bold uppercase tracking-widest text-fg/55 lg:text-[11px]">
                {mine?.streak >= 2 ? <span className="text-warn">🔥 ×{mine.streak}</span> : 'Points'}
              </div>
            </div>
          )}
          <SoundToggle />
          <button
            type="button"
            onClick={() => setConfirmLeave(true)}
            className="clip-corner-sm h-9 shrink-0 border border-danger/60 bg-ink/70 px-3 font-display text-sm font-bold uppercase tracking-wider text-danger hover:bg-danger/10"
          >
            Exit
          </button>
        </div>
      </header>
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

      <div className="relative z-10 flex min-h-0 flex-1 gap-2 px-2 pb-2 pt-1.5 lg:gap-4 lg:px-4 lg:pb-4 lg:pt-3 portrait:flex-col">
        {/* left: everyone in the match, and the team chat under them */}
        {inRounds && (
          <aside className="flex w-40 shrink-0 flex-col gap-1.5 lg:w-64 portrait:w-full" aria-label="Players">
            <PlayerList players={ordered} me={me} team={team} hues={hues} revealDelay={resolving ? STAGE.hp : 0} />
            {hasMates && <TeamChatDock state={state} actions={actions} level={state.profile?.level.level ?? 0} questionOpen={match.phase === 'ROUND_ACTIVE'} inline />}
          </aside>
        )}

        {/* the middle: the question */}
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
          {connection !== 'connected' && (
            <div className="clip-corner-sm mb-2 border border-warn/60 bg-warn/10 px-3 py-1.5 text-center text-sm text-warn" role="status">
              Connection lost — reconnecting. Your HP is safe for 45 s.
            </div>
          )}
          {spectating && (
            <div className="clip-corner-sm mb-1.5 border border-line bg-ink/70 px-3 py-1.5 text-center text-xs lg:text-sm">
              <span className="font-bold text-danger">Eliminated</span>
              {state.reviveChance
                ? ` — but your team is still in. Get ${REVIVE.STREAK} right in a row to come back with ${REVIVE.HP} HP (once a match).`
                : teamPlaysOn
                  ? ' — your team plays on, and you share its result. Cheer them on!'
                  : ` — ${team ? 'your team' : 'you'} placed #${mine.placement}. Spectating until the end.`}
            </div>
          )}
          {/* The lineup stays up through the first countdown; the lobby itself lasts only until everyone loads. */}
          {(match.phase === 'LOBBY' || (match.phase === 'COUNTDOWN' && !round)) && (
            <div className="m-auto w-full max-w-4xl">
              <Lobby match={match} players={players} me={me} startsAt={match.phase === 'COUNTDOWN' ? match.phaseEndsAt : null} />
            </div>
          )}
          {match.phase === 'COUNTDOWN' && round && <Countdown endsAt={match.phaseEndsAt} resuming />}
          {/* Spectators don't get new questions; they still see the round that knocked them out. */}
          {(match.phase === 'ROUND_ACTIVE' || resolving) && round && (!spectating || reveal?.you || reviving) && (
            <div className="mx-auto w-full max-w-5xl lg:my-auto">
              <Round
                round={round}
                reveal={resolving ? reveal : null}
                spectating={spectating && !round.revive}
                actions={actions}
                abilities={spectating ? [] : (match.abilities ?? [])}
                othersUsed={feed.filter((e) => e.ability && e.roundIndex === round.roundIndex && e.uid !== me.uid).map((e) => ({ ...e, username: players.find((p) => p.uid === e.uid)?.username ?? 'A player' }))}
              />
            </div>
          )}
        </div>

        {/* knock-outs and revives this round, in the top corner */}
        <AnimatePresence>
          {knocked.length > 0 && (
            <motion.ul
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0, transition: { delay: STAGE.eliminations } }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute bottom-2 right-2 z-30 w-56 space-y-1 text-xs lg:bottom-4 lg:right-4 lg:w-72 lg:text-sm"
              aria-live="polite"
            >
              {knocked.map((e) => {
                const name = players.find((p) => p.uid === e.uid)?.username ?? e.uid;
                return e.revived ? (
                  <li key={`r${e.uid}`} className="clip-corner-sm flex items-center gap-2 border border-success/50 bg-ink/90 px-2.5 py-1">
                    <span aria-hidden>✚</span>
                    <span className="min-w-0 flex-1 truncate">
                      <b>{name}</b> is back with {REVIVE.HP} HP
                    </span>
                  </li>
                ) : (
                  <li key={e.uid} className="clip-corner-sm flex items-center gap-2 border border-danger/50 bg-ink/90 px-2.5 py-1">
                    <span aria-hidden>💀</span>
                    <span className="min-w-0 flex-1 truncate">
                      <b>{name}</b> {e.reason === 'disconnect' ? 'dropped out' : e.reason === 'left' ? 'left' : 'knocked out'}
                    </span>
                    {e.placement != null && <span className="font-mono font-bold">#{e.placement}</span>}
                  </li>
                );
              })}
            </motion.ul>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}

/** Team colours for the bar and the list: yours teal, each rival team its own warm colour. */
function teamHues(players, myTeam) {
  const hues = new Map();
  let i = 0;
  for (const p of players) {
    if (!p.team || hues.has(p.team)) continue;
    hues.set(p.team, p.team === myTeam ? MY_HUE : RIVAL_HUES[i++ % RIVAL_HUES.length]);
  }
  return hues;
}

/** Everyone in the match, small: number, name, HP. You and your team on top. */
function PlayerList({ players, me, team, hues, revealDelay }) {
  const groups = team
    ? [
        { label: 'Your team', list: players.filter((p) => p.team === team) },
        { label: 'Rivals', list: players.filter((p) => p.team !== team) },
      ]
    : [{ label: null, list: players }];
  let n = 0;
  return (
    <div className="clip-corner-sm min-h-0 flex-1 overflow-hidden border border-white/10 bg-[#0b0b0ecc] py-1 backdrop-blur-sm portrait:grid portrait:grid-cols-2 portrait:gap-x-2">
      {groups.map((g) => (
        <div key={g.label ?? 'all'} className="portrait:col-span-2 portrait:grid portrait:grid-cols-2 portrait:gap-x-2">
          {g.label && <p className="px-2 py-0.5 font-display text-[9px] font-bold uppercase leading-none tracking-widest text-fg/50 lg:py-1 lg:text-[11px] portrait:col-span-2">{g.label}</p>}
          {g.list.map((p) => {
            n += 1;
            return <PlayerRow key={p.uid} n={n} player={p} isMe={p.uid === me.uid} hue={p.team ? hues.get(p.team) : p.uid === me.uid ? '#ffb400' : '#ffffff40'} revealDelay={revealDelay} />;
          })}
        </div>
      ))}
    </div>
  );
}

function PlayerRow({ n, player, isMe, hue, revealDelay }) {
  const out = !player.alive;
  const hp = useDelayed(player.hp, revealDelay * 1000);
  return (
    <motion.div
      animate={{ opacity: out ? 0.45 : 1 }}
      transition={{ duration: 0.4, delay: out ? revealDelay + 0.6 : 0 }}
      className={`relative flex items-center gap-1.5 px-1.5 py-[3px] short:py-px lg:gap-2 lg:px-2 lg:py-1.5 ${isMe ? 'bg-accent/10' : ''}`}
    >
      {isMe && <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-accent" />}
      <span className="grid size-4 shrink-0 place-items-center font-mono text-[10px] font-bold text-ink lg:size-6 lg:text-xs" style={{ background: hue }}>
        {n}
      </span>
      <CharacterAvatar characterId={player.characterId} size={26} className={`hidden shrink-0 lg:block ${out ? 'grayscale' : ''}`} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1">
          <span className={`min-w-0 flex-1 truncate text-[11px] font-semibold leading-tight lg:text-sm ${isMe ? 'text-accent' : 'text-fg/90'} ${out ? 'line-through' : ''}`}>
            {player.username}
          </span>
          {!player.connected && !out && (
            <span className="text-[10px] text-warn" title="Reconnecting">
              ⚠<span className="sr-only">disconnected</span>
            </span>
          )}
          {player.answered && !out && (
            <span className="text-[10px] text-accent" title="Answered">
              ●<span className="sr-only">answered</span>
            </span>
          )}
          {out ? (
            <span className="font-display text-[10px] font-bold uppercase text-danger">{player.placement != null ? `#${player.placement}` : 'Out'}</span>
          ) : (
            <span className="w-5 text-right font-mono text-[10px] tabular-nums text-fg/60 lg:w-7 lg:text-xs">{hp}</span>
          )}
        </div>
        <div className="mt-0.5 short:mt-0">
          <HPBar hp={player.hp} own={isMe} delay={revealDelay} thin />
        </div>
      </div>
    </motion.div>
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
  // A question with code: on a laptop the code sits left and the answers right, so nothing scrolls.
  const wide = Boolean(question.codeBlock);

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
    <section
      aria-label={`Round ${round.roundIndex + 1}`}
      className={`short:grid short:grid-flow-dense short:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] short:content-start short:gap-x-3 short:[&>*]:col-start-1 ${wide ? 'lg:grid lg:grid-flow-dense lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:content-start lg:gap-x-5 lg:[&>*]:col-start-1' : ''}`}
    >
      <header className="flex items-center gap-3">
        <CountdownRing deadlineAt={round.deadlineAt} windowMs={round.windowMs} frozen={Boolean(reveal)} tick={!round.submitted} />
        <div className="min-w-0 flex-1">
          <div className="font-display text-xs font-bold uppercase tracking-widest text-fg/60 lg:text-sm">
            Round {round.roundIndex + 1}
            {round.difficulty && <span className="ml-2 capitalize text-accent">{round.difficulty}</span>}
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
        className="clip-corner mt-3 border border-accent/30 p-4 shadow-[inset_0_0_30px_-18px_#ffb400] short:mt-2 short:p-3 lg:p-6"
        style={{ background: 'linear-gradient(150deg, #ffb4001a, #121216f0 55%)' }}
      >
        <p className="text-base font-semibold leading-snug text-white lg:text-2xl">{question.prompt}</p>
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

      <div className={`mt-3 space-y-2 lg:grid lg:gap-2 lg:space-y-0 short:col-start-2! short:row-span-6 short:row-start-1 short:mt-0 short:space-y-1.5 ${wide ? 'lg:col-start-2! lg:row-span-6 lg:row-start-1 lg:mt-0 lg:grid-cols-1 lg:content-center' : 'lg:grid-cols-2'}`}>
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

/**
 * The battle bar on top: your side on the left, the round and the zone in the
 * middle, the rivals on the right. One block per player: lit while they are in.
 * Solo: everyone still standing on the left.
 */
function BattleHud({ players, mine, round, resolving, team, hues }) {
  const delay = resolving ? STAGE.eliminations * 1000 : 0;
  const ours = team ? players.filter((p) => p.team === team) : players;
  const theirs = team ? players.filter((p) => p.team !== team) : [];
  const oursIn = useDelayed(ours.filter((p) => p.alive).length, delay);
  // Both sides count players still in, so a 4v4 reads 4 against 4.
  const theirsIn = useDelayed(theirs.filter((p) => p.alive).length, delay);
  const alive = useDelayed(players.map((p) => (p.alive ? 1 : 0)).join(''), delay);
  const damage = round?.damage ?? 0;
  const zone = Math.min(1, damage / DAMAGE_CAP);
  const seg = (p, hue) => (
    <span
      key={p.uid}
      className="h-2.5 w-5 lg:h-3.5 lg:w-9"
      style={{ background: alive[players.indexOf(p)] === '1' ? hue : '#ffffff1a', boxShadow: alive[players.indexOf(p)] === '1' ? `0 0 6px ${hue}88` : 'none', transform: 'skewX(-20deg)' }}
    />
  );
  return (
    <section aria-label="Battle status" className="flex items-center gap-1.5 lg:gap-2.5">
      <div className="hidden items-center gap-0.5 sm:flex lg:gap-1">{ours.map((p) => seg(p, team ? MY_HUE : '#ffb400'))}</div>
      <Count value={oursIn} hue={team ? MY_HUE : '#ffb400'} label={team ? 'Your team' : 'Alive'} />
      <div className="clip-corner-sm min-w-24 border border-white/10 bg-ink/80 px-2.5 py-0.5 text-center leading-none lg:min-w-40 lg:px-4 lg:py-1.5">
        <div className="font-display text-sm font-bold uppercase tracking-wider text-white lg:text-xl">
          R {round ? round.roundIndex + 1 : '–'}
          <span className="text-fg/50">/{round?.totalRounds ?? '–'}</span>
        </div>
        <div className="mt-0.5 h-1 overflow-hidden bg-white/10" role="meter" aria-label="Zone damage" aria-valuemin={0} aria-valuemax={DAMAGE_CAP} aria-valuenow={damage}>
          <motion.div className="h-full" style={{ background: 'linear-gradient(90deg, #f59e0b, #f43f5e)' }} initial={false} animate={{ width: `${Math.max(6, zone * 100)}%` }} transition={{ duration: 0.6 }} />
        </div>
        <div className="mt-0.5 font-mono text-[9px] text-danger lg:text-[11px]">zone · miss −{damage} HP</div>
      </div>
      {team ? (
        <>
          <Count value={theirsIn} hue="#ff5a1f" label="Rivals" />
          <div className="hidden items-center gap-0.5 sm:flex lg:gap-1">{theirs.map((p) => seg(p, hues.get(p.team) ?? '#ff5a1f'))}</div>
        </>
      ) : (
        <Count value={mine?.placement && !mine.alive ? `#${mine.placement}` : players.length} hue="#ffffff99" label="Players" />
      )}
    </section>
  );
}

function Count({ value, hue, label }) {
  return (
    <div className="text-center leading-none">
      <motion.div key={value} initial={{ scale: 1.5 }} animate={{ scale: 1 }} className="font-mono text-xl font-black tabular-nums lg:text-3xl" style={{ color: hue, textShadow: `0 0 10px ${hue}66` }}>
        {value}
      </motion.div>
      <div className="mt-0.5 font-display text-[8px] font-bold uppercase tracking-widest text-fg/55 lg:text-[10px]">{label}</div>
    </div>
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
              {right} of {notes.length} answered right. Every question is waiting in <b className="text-fg">Review</b> at the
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
