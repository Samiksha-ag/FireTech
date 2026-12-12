import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ARENAS } from '@firetech/shared/constants';
import CountdownRing from '../../components/CountdownRing.jsx';
import OptionCard from '../../components/OptionCard.jsx';
import PlayerTile from '../../components/PlayerTile.jsx';
import { useNow } from '../../lib/useNow.js';

// Staged reveal: correct option → your outcome → HP drains → eliminations.
const STAGE = { outcome: 0.3, hp: 0.6, eliminations: 0.9 };

export default function ArenaScreen({ state, actions }) {
  const { me, match, players, round, reveal, feed, connection } = state;
  const mine = players.find((p) => p.uid === me.uid);
  const ordered = [...players].sort((a, b) => (a.uid === me.uid ? -1 : b.uid === me.uid ? 1 : 0));
  const resolving = match.phase === 'ROUND_RESOLVE';
  const spectating = mine && !mine.alive;

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-3 pb-6 pt-3 sm:px-4">
      {connection !== 'connected' && (
        <div className="clip-corner-sm mb-2 border border-warn/60 bg-warn/10 px-3 py-2 text-center text-sm text-warn" role="status">
          Connection lost — reconnecting. Your HP is safe for 45 s.
        </div>
      )}

      <section aria-label="Players" className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0">
        {ordered.map((p) => (
          <div key={p.uid} className="w-36 shrink-0 sm:w-auto">
            <PlayerTile player={p} isMe={p.uid === me.uid} revealDelay={resolving ? STAGE.hp : 0} />
          </div>
        ))}
      </section>

      {spectating && (
        <div className="clip-corner-sm mt-3 border border-line bg-panel-2 px-3 py-2 text-center text-sm">
          <span className="font-bold text-danger">Eliminated</span> — you placed #{mine.placement}. Spectating until the end.
        </div>
      )}

      <div className="mt-3 flex-1">
        {match.phase === 'LOBBY' && <Lobby match={match} players={players} />}
        {match.phase === 'COUNTDOWN' && <Countdown endsAt={match.phaseEndsAt} resuming={Boolean(round)} />}
        {/* Spectators don't get new questions; they still see the round that knocked them out. */}
        {(match.phase === 'ROUND_ACTIVE' || resolving) && round && (!spectating || reveal?.you) && (
          <Round round={round} reveal={resolving ? reveal : null} spectating={spectating} actions={actions} />
        )}
      </div>

      <AnimatePresence>
        {feed.length > 0 && resolving && (
          <motion.ul
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: { delay: STAGE.eliminations } }}
            exit={{ opacity: 0 }}
            className="mt-3 space-y-1 text-sm"
            aria-live="polite"
          >
            {feed
              .filter((e) => reveal?.eliminated?.includes(e.uid))
              .map((e) => (
                <li key={e.uid} className="clip-corner-sm border border-danger/50 bg-danger/10 px-3 py-1.5">
                  ✗ {players.find((p) => p.uid === e.uid)?.username ?? e.uid} eliminated — #{e.placement}
                  {e.reason === 'disconnect' ? ' (disconnected)' : ''}
                </li>
              ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </main>
  );
}

function Lobby({ match, players }) {
  const arena = ARENAS.find((a) => a.id === match.arena)?.name;
  return (
    <section className="clip-corner border border-line bg-panel p-6 text-center">
      <p className="text-xs font-bold uppercase tracking-widest text-accent">Match found</p>
      <h2 className="mt-2 text-2xl font-black uppercase tracking-wider">{arena}</h2>
      <p className="mt-1 text-sm capitalize text-muted">
        {match.difficulty} · {players.length} players · {players.filter((p) => p.isBot).length} bots
      </p>
      <p className="mt-5 text-sm text-muted">Waiting for everyone to load in…</p>
    </section>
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

function Round({ round, reveal, spectating, actions }) {
  const reduce = useReducedMotion();
  const { question } = round;
  const locked = Boolean(round.submitted) || Boolean(reveal) || spectating;
  const isCode = question.format === 'output-prediction';

  useEffect(() => {
    if (locked) return undefined;
    function onKey(e) {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= question.options.length) {
        e.preventDefault();
        actions.select(question.options[n - 1].id);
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
    if (id === round.selected) return 'selected';
    return 'idle';
  }

  return (
    <section aria-label={`Round ${round.roundIndex + 1}`}>
      <header className="flex items-center gap-3">
        <CountdownRing deadlineAt={round.deadlineAt} windowMs={round.windowMs} frozen={Boolean(reveal)} />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold uppercase tracking-widest text-muted">
            Round {round.roundIndex + 1}
            {round.totalRounds ? ` / ${round.totalRounds}` : ''}
            {round.difficulty && <span className="ml-2 capitalize text-fg">{round.difficulty}</span>}
          </div>
          <div className="text-sm">
            Miss costs <span className="font-mono font-bold text-danger">−{round.damage} HP</span>
          </div>
        </div>
      </header>

      <motion.div
        key={round.roundIndex}
        initial={reduce ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="clip-corner mt-3 border border-line bg-panel p-4"
      >
        <p className="text-[15px] font-semibold leading-snug">{question.prompt}</p>
        {question.codeBlock && (
          <pre className="mt-3 max-h-64 overflow-auto border border-line bg-ink p-3 font-mono text-[13px] leading-relaxed">
            <code>{question.codeBlock}</code>
          </pre>
        )}
      </motion.div>

      <div className="mt-3 space-y-2">
        {question.options.map((o, i) => (
          <OptionCard
            key={o.id}
            index={i}
            option={o}
            code={isCode}
            state={optionState(o.id)}
            disabled={locked}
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
        {reveal && <Outcome reveal={reveal} />}
      </div>
    </section>
  );
}

function Outcome({ reveal }) {
  const you = reveal.you;
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: STAGE.outcome, duration: 0.25 }}
      className="clip-corner-sm border border-line bg-panel-2 p-3"
    >
      {you && (
        <p className="flex items-baseline justify-between font-bold">
          {you.correct ? (
            <span className="text-success">✓ Correct</span>
          ) : (
            <span className="text-danger">✗ {you.points === 0 && you.damage ? 'Wrong or too late' : 'Wrong'}</span>
          )}
          <span className="font-mono tabular-nums">
            {you.correct ? <span className="text-success">+{you.points} pts</span> : <span className="text-danger">−{you.damage} HP</span>}
          </span>
        </p>
      )}
      {reveal.explanation && <p className="mt-1.5 text-sm text-muted">{reveal.explanation}</p>}
    </motion.div>
  );
}
