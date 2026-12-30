// The match result: one screen, no scrolling. The big word and your rewards on
// top, the scoreboard (your team against the rest) in the middle, and the way
// out at the bottom. Review and MVP & rewards are tabs of the same screen.
import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ARENAS, CHARACTERS, CURRICULUM, characterById, rankFor, rankProgress, tierForLevel } from '@firetech/shared/constants';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import CodeBlock from '../../components/CodeBlock.jsx';
import RankBadge from '../../components/RankBadge.jsx';
import ReportButton from '../../components/ReportButton.jsx';
import { GameBackdrop } from '../../components/GameScreen.jsx';
import { Bar } from '../home/ProfileCard.jsx';
import { RelationButton } from '../friends/FriendsPanel.jsx';
import { relationIn } from '../../realtime/matchReducer.js';
import { openFriends } from '../../lib/uiEvents.js';
import { topicName } from '../../lib/topicName.js';
import ShareResult from './ShareResult.jsx';
import MvpCard from './MvpCard.jsx';
import { MY_HUE, headline, scoreboard, seconds } from './resultText.js';

const FIRE = 'linear-gradient(100deg, #ff5a1f, #ffb400)';
const MODE_NAME = { solo: 'Solo', duo: 'Duo', squad: 'Squad' };
const arenaName = (id) => ARENAS.find((a) => a.id === id)?.name.replace(' Arena', '') ?? id;

export default function ResultScreen({
  me,
  end,
  characterId,
  profile,
  profileAtStart,
  arena,
  mode = null,
  players = [],
  notes = [],
  friends = null,
  friendActions = null,
  reported = [],
  matchId = null,
  liked = [],
  onLike = null,
  playAgainLabel = null,
  onPlayAgain,
  onHome,
}) {
  const reduce = useReducedMotion();
  const [tab, setTab] = useState('board');
  const [picked, setPicked] = useState(null); // a player's card: like, add, report

  if (end.void) {
    return (
      <main className="relative grid h-dvh w-full place-items-center overflow-hidden px-4">
        <GameBackdrop />
        <div className="clip-corner relative w-full max-w-md border border-line bg-[#121216e6] p-6 text-center">
          <div aria-hidden className="text-5xl">
            📡
          </div>
          <h1 className="mt-2 font-display text-3xl font-bold uppercase tracking-wider">Match voided</h1>
          <p className="mt-2 text-sm text-muted">Everyone disconnected. No rating change.</p>
          <button type="button" onClick={onHome} className="clip-corner-sm mt-6 w-full py-3 font-display font-bold uppercase tracking-wider text-ink" style={{ background: FIRE }}>
            Lobby
          </button>
        </div>
      </main>
    );
  }

  const c = characterById(characterId);
  const { you, placements } = end;
  const won = you.placement === 1;
  const look = Object.fromEntries(players.map((p) => [p.uid, p.characterId]));
  const rows = placements.map((p) => ({ ...p, characterId: p.characterId ?? look[p.uid] ?? null }));
  const board = scoreboard(rows, me.uid);
  const teams = board.kind === 'teams' ? 1 + board.rivals.length : null;
  const ratingDelta = you.ratingAfter - you.ratingBefore;
  const right = notes.filter((n) => n.correct).length;

  const levelBefore = profileAtStart?.level.level ?? null;
  const levelNow = profile?.level.level ?? null;
  const levelledUp = levelBefore !== null && levelNow !== null && levelNow > levelBefore;
  const unlocked = levelledUp ? CHARACTERS.filter((x) => x.unlockLevel > levelBefore && x.unlockLevel <= levelNow) : [];
  const newTier = levelledUp && tierForLevel(levelNow).id !== tierForLevel(levelBefore).id ? tierForLevel(levelNow) : null;
  const newChapters = levelledUp ? (CURRICULUM[arena] ?? []).filter((ch) => ch.level > levelBefore && ch.level <= levelNow) : [];

  const share = {
    username: me.username,
    placement: you.placement,
    of: teams ?? placements.length,
    team: Boolean(teams),
    won,
    arena,
    right,
    answered: notes.length,
    level: levelNow,
  };
  const actionsFor = (p) => (!p.isBot && p.uid !== me.uid && (onLike || friendActions) ? () => setPicked(p) : null);
  const rowProps = { me, mvp: end.mvp?.uid, liked, onOpen: actionsFor };

  return (
    <main className="relative flex h-dvh w-full select-none flex-col overflow-hidden">
      <GameBackdrop />
      {won && <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-48" style={{ background: 'radial-gradient(ellipse 50% 100% at 50% 0%, #ffb40033, transparent 70%)' }} />}

      {/* the big word, and what this match gave you */}
      <header className="relative z-10 grid shrink-0 grid-cols-[1fr_auto_1fr] items-start gap-2 px-3 pt-1.5 lg:px-6 lg:pt-4">
        <p className="truncate pt-1 font-display text-[11px] font-bold uppercase tracking-[0.2em] text-fg/60 lg:text-sm">
          {arenaName(arena)}
          {mode && MODE_NAME[mode] ? ` · ${MODE_NAME[mode]}` : ''}
        </p>
        <div className="text-center">
          <motion.h1
            initial={reduce ? false : { scale: 1.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.35 }}
            className="font-display text-4xl font-bold uppercase italic leading-none tracking-wider short:text-3xl lg:text-7xl"
            style={
              won
                ? { background: 'linear-gradient(180deg, #fff3c4, #ffb400 55%, #ff7a1f)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', filter: 'drop-shadow(0 0 18px #ffb40066)' }
                : { color: '#fff' }
            }
          >
            {headline({ won, placement: you.placement })}
            {!won && <span className="ml-2 align-middle text-base not-italic text-fg/60 lg:text-2xl">place</span>}
          </motion.h1>
        </div>
        <div className="flex items-center justify-end gap-1.5">
          {levelledUp && (
            <button type="button" onClick={() => setTab('rewards')} className="clip-corner-sm animate-pulse bg-accent px-2 py-1 font-display text-xs font-bold uppercase tracking-wider text-ink lg:text-sm" title="See what the new level opens">
              ⬆ LV {levelNow}
            </button>
          )}
          <button type="button" onClick={() => openFriends()} aria-label="Friends" title="Friends" className="grid size-8 place-items-center border border-line bg-ink/70 text-sm hover:border-accent lg:size-10 lg:text-base">
            <span aria-hidden>👥</span>
          </button>
        </div>
      </header>
      <Ribbon>
        {teams ? `Your team placed ${you.placement} of ${teams}` : `You placed ${you.placement} of ${placements.length}`}
        {notes.length > 0 && (
          <>
            <Dot />
            <span className="text-success">✓ {right}</span>/{notes.length} right
          </>
        )}
        <Dot />
        <span className="text-accent">+{you.xp} XP</span>
        <Dot />
        <span className="text-accent">◆ +{you.coins}</span>
        {you.passXp > 0 && (
          <>
            <Dot />
            🎫 +{you.passXp}
          </>
        )}
      </Ribbon>

      {/* the middle: scoreboard, review or rewards */}
      <section className="relative z-10 mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col px-3 py-1.5 lg:px-6 lg:py-3 portrait:overflow-y-auto">
        {tab === 'board' &&
          (board.kind === 'teams' ? (
            <div className="my-auto grid min-h-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 lg:gap-4 portrait:grid-cols-1">
              <TeamTable team={board.mine} won={board.mine.placement === 1} rowProps={rowProps} side="left" />
              <div className="self-start pt-1 font-display text-2xl font-bold italic text-white/90 lg:pt-2 lg:text-5xl portrait:hidden" style={{ textShadow: '0 0 16px #ffb40088' }}>
                VS
              </div>
              <div className={`flex min-h-0 flex-col ${board.rivals.length > 1 ? 'gap-1 lg:gap-2' : ''}`}>
                {board.rivals.map((t, i) => (
                  <TeamTable key={t.id} team={t} won={t.placement === 1} rowProps={rowProps} side="right" compact={board.rivals.length > 1} labels={i === 0} />
                ))}
              </div>
            </div>
          ) : (
            <div className="my-auto grid min-h-0 grid-cols-2 items-start gap-2 lg:gap-4 portrait:grid-cols-1">
              {board.columns.map((col, i) =>
                col.length ? (
                  <div key={i} className="clip-corner-sm overflow-hidden border border-line/70 bg-[#0d0d10cc]">
                    <Labels />
                    {col.map((p, j) => (
                      <Row key={p.uid} p={p} hue={p.uid === me.uid ? MY_HUE : '#ffb400'} delay={0.2 + (i * col.length + j) * 0.05} {...rowProps} />
                    ))}
                  </div>
                ) : null,
              )}
            </div>
          ))}
        {tab === 'review' && <Review notes={notes} />}
        {tab === 'rewards' && (
          <Rewards
            mvp={end.mvp}
            me={me}
            you={you}
            profile={profile}
            ratingDelta={ratingDelta}
            levelledUp={levelledUp}
            levelNow={levelNow}
            newTier={newTier}
            newChapters={newChapters}
            unlocked={unlocked}
            share={share}
            accent={c.primary}
          />
        )}
      </section>

      {/* the bottom bar: tabs, the MVP and your rank, and the way out */}
      <footer className="relative z-10 flex shrink-0 items-center gap-2 px-3 pb-2 pt-1 lg:gap-3 lg:px-6 lg:pb-4">
        <div role="tablist" aria-label="Result" className="clip-corner-sm flex shrink-0 border border-line bg-ink/80 p-0.5">
          {[
            { id: 'board', icon: '🏆', label: 'Scoreboard' },
            { id: 'review', icon: '🔁', label: 'Review', badge: notes.length - right || null },
            { id: 'rewards', icon: '★', label: 'MVP' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-label={t.label}
              onClick={() => setTab(t.id)}
              className={`relative flex h-8 items-center gap-1.5 px-2.5 font-display text-xs font-bold uppercase tracking-wider lg:h-11 lg:px-4 lg:text-sm ${tab === t.id ? 'bg-accent text-ink' : 'text-fg/75 hover:text-fg'}`}
            >
              <span aria-hidden>{t.icon}</span>
              <span className="hidden sm:inline">{t.label}</span>
              {t.badge ? <span className={`px-1 font-mono text-[10px] ${tab === t.id ? 'bg-ink text-accent' : 'bg-danger text-white'}`}>{t.badge}</span> : null}
            </button>
          ))}
        </div>
        <RankChip rating={you.ratingAfter} delta={ratingDelta} />
        <div className="ml-auto flex shrink-0 gap-1.5 lg:gap-2">
          <button type="button" onClick={onHome} className="clip-corner-sm h-9 border border-white/25 bg-white/10 px-4 font-display text-sm font-bold uppercase tracking-widest text-white hover:bg-white/20 lg:h-12 lg:px-8 lg:text-lg">
            Lobby
          </button>
          <button
            type="button"
            onClick={onPlayAgain}
            className="clip-corner-sm h-9 px-4 font-display text-sm font-bold uppercase tracking-widest text-ink shadow-[0_0_20px_-6px_#ffb400] hover:brightness-110 lg:h-12 lg:px-10 lg:text-lg"
            style={{ background: FIRE }}
          >
            {playAgainLabel ?? 'Play again'}
          </button>
        </div>
      </footer>

      {picked && (
        <PlayerCard
          p={picked}
          me={me}
          liked={liked.includes(picked.uid)}
          onLike={onLike}
          friends={friends}
          friendActions={friendActions}
          reported={reported.includes(picked.uid)}
          matchId={matchId}
          onClose={() => setPicked(null)}
        />
      )}
    </main>
  );
}

const Dot = () => (
  <span aria-hidden className="mx-1.5 text-accent/60 lg:mx-2.5">
    ◆
  </span>
);

/** The gold banner under the big word. */
function Ribbon({ children }) {
  return (
    <div className="relative z-10 mx-auto mt-1 flex max-w-full items-center gap-1 px-3 lg:mt-2">
      <span aria-hidden className="hidden h-px w-10 bg-gradient-to-r from-transparent to-accent sm:block lg:w-24" />
      <p
        className="truncate border-y border-accent/60 px-4 py-0.5 text-center font-display text-xs font-bold uppercase tracking-wider text-fg/90 lg:px-8 lg:py-1.5 lg:text-base"
        style={{ background: 'linear-gradient(90deg, transparent, #ffb40030 15%, #ffb40030 85%, transparent)' }}
      >
        {children}
      </p>
      <span aria-hidden className="hidden h-px w-10 bg-gradient-to-l from-transparent to-accent sm:block lg:w-24" />
    </div>
  );
}

function Labels({ team = false }) {
  return (
    <div className="grid grid-cols-[1.5rem_minmax(0,1fr)_2.25rem_2.25rem_2.75rem_3rem_1.75rem] items-center gap-1.5 bg-black/40 px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-widest text-fg/55 lg:grid-cols-[2rem_minmax(0,1fr)_3rem_3.5rem_3.5rem_4rem_2.25rem] lg:gap-2 lg:px-3 lg:py-1 lg:text-xs">
      <span>{team ? '' : '#'}</span>
      <span>Player</span>
      <span className="text-center">HP</span>
      <span className="text-center">Right</span>
      <span className="text-center">Time</span>
      <span className="text-right">Pts</span>
      <span />
    </div>
  );
}

/** One team: a slanted banner with its name and place, then its players. */
function TeamTable({ team, won, rowProps, side, compact = false, labels = true }) {
  const left = side === 'left';
  return (
    <div className="clip-corner-sm overflow-hidden border bg-[#0d0d10cc]" style={{ borderColor: `${team.hue}55` }}>
      <div
        className={`flex items-center gap-2 px-3 font-display font-bold uppercase tracking-widest text-white ${compact ? 'h-6 text-xs short:h-5 lg:h-9 lg:text-base' : 'h-8 text-sm short:h-7 lg:h-14 lg:text-xl'} ${left ? '' : 'flex-row-reverse'}`}
        style={{ background: `linear-gradient(${left ? 100 : 260}deg, ${team.hue}, ${team.hue}aa 45%, ${team.hue}22)` }}
      >
        <span className="truncate drop-shadow">{team.name}</span>
        {team.mine && <span className="bg-ink/50 px-1 text-[10px] tracking-wider">You</span>}
        <span className={`${left ? 'ml-auto' : 'mr-auto'} flex items-center gap-1.5`}>
          {won && <span aria-hidden>🏆</span>}
          <span className={compact ? 'text-base lg:text-xl' : 'text-xl lg:text-3xl'}>#{team.placement}</span>
        </span>
      </div>
      {labels && <Labels team />}
      {team.players.map((p, i) => (
        <Row key={p.uid} p={p} hue={team.hue} compact={compact} inTeam delay={0.25 + i * 0.06} {...rowProps} />
      ))}
    </div>
  );
}

function Row({ p, hue, me, mvp, liked, onOpen, compact = false, inTeam = false, delay = 0 }) {
  const reduce = useReducedMotion();
  const mine = p.uid === me.uid;
  const c = characterById(p.characterId);
  const open = onOpen(p);
  const out = p.hp != null && p.hp <= 0;
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay }}
      className={`relative grid grid-cols-[1.5rem_minmax(0,1fr)_2.25rem_2.25rem_2.75rem_3rem_1.75rem] items-center gap-1.5 border-t border-white/5 px-2 lg:grid-cols-[2rem_minmax(0,1fr)_3rem_3.5rem_3.5rem_4rem_2.25rem] lg:gap-2 lg:px-3 ${compact ? 'h-7 short:h-[22px] lg:h-11' : 'h-9 short:h-8 lg:h-16'}`}
      style={mine ? { background: `linear-gradient(90deg, ${hue}55, ${hue}14 70%)` } : undefined}
    >
      {mine && <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ background: hue }} />}
      <span className="text-center">
        {mvp === p.uid ? (
          <span className="grid size-5 place-items-center bg-accent font-display text-[10px] font-bold text-ink lg:size-8 lg:text-sm" title="MVP: the best game of the match">
            ★
          </span>
        ) : inTeam ? null : (
          <span className="font-mono text-xs font-bold text-fg/70 lg:text-base">{p.placement}</span>
        )}
      </span>
      <span className="flex min-w-0 items-center gap-1.5 lg:gap-2.5">
        <span className={`shrink-0 overflow-hidden border ${out ? 'opacity-50 grayscale' : ''}`} style={{ borderColor: c.primary }}>
          <CharacterAvatar characterId={c.id} size={compact ? 18 : 28} className="block lg:hidden" />
          <CharacterAvatar characterId={c.id} size={compact ? 36 : 48} className="hidden lg:block" />
        </span>
        {open ? (
          <button type="button" onClick={open} className="min-w-0 truncate text-left text-xs font-semibold text-white hover:text-accent hover:underline lg:text-base" title="Like, add or report">
            {p.username}
          </button>
        ) : (
          <span className={`min-w-0 truncate text-xs font-semibold lg:text-base ${mine ? 'text-white' : 'text-fg/90'}`}>{p.username}</span>
        )}
        {mine && <span className="shrink-0 font-display text-[10px] font-bold uppercase lg:text-xs" style={{ color: hue }}>you</span>}
        {p.isBot && <span className="shrink-0 border border-line px-1 text-[9px] uppercase text-muted lg:text-[10px]">bot</span>}
        {liked.includes(p.uid) && <span aria-label="Liked" className="shrink-0 text-[10px]">👍</span>}
      </span>
      <span className={`text-center font-mono text-xs tabular-nums lg:text-base ${out ? 'font-display font-bold uppercase text-danger' : 'text-fg/85'}`}>{out ? 'Out' : (p.hp ?? '—')}</span>
      <span className="text-center font-mono text-xs tabular-nums text-success lg:text-base">{p.correct ?? '—'}</span>
      <span className="text-center font-mono text-xs tabular-nums text-fg/75 lg:text-base">{seconds(p.avgLatencyMs)}</span>
      <span className="text-right font-mono text-xs font-bold tabular-nums text-white lg:text-lg">{p.score}</span>
      <span className="text-center">
        {open && (
          <button type="button" onClick={open} aria-label={`Like, add or report ${p.username}`} className="grid size-6 place-items-center border border-line bg-ink/60 text-xs text-fg/80 hover:border-accent hover:text-accent lg:size-8 lg:text-sm">
            ⋯
          </button>
        )}
      </span>
    </motion.div>
  );
}

/** Your rank after the match, and how close the next division is. */
function RankChip({ rating, delta }) {
  const rp = rankProgress(rating);
  const next = rp.to != null ? rankFor(rp.to) : null;
  return (
    <div className="clip-corner-sm hidden min-w-0 items-center gap-2 border border-line bg-ink/80 py-0.5 pl-1 pr-3 sm:flex">
      <RankBadge rating={rating} size={30} className="shrink-0" />
      <div className="min-w-0 leading-tight">
        <p className="truncate font-display text-xs font-bold uppercase tracking-wider lg:text-sm">
          {rp.label}{' '}
          <span className={delta > 0 ? 'text-success' : delta < 0 ? 'text-danger' : 'text-muted'}>
            {delta > 0 ? `+${delta}` : delta < 0 ? delta : '±0'}
          </span>
        </p>
        <p className="truncate text-[10px] text-fg/60 lg:text-xs">{next ? `${rp.to - rating} to ${next.label}` : 'Top rank'}</p>
      </div>
    </div>
  );
}

/** The questions as tiles; tap one to read it, your pick, the answer and why. */
function Review({ notes }) {
  const firstMiss = notes.findIndex((n) => !n.correct);
  const [at, setAt] = useState(Math.max(0, firstMiss));
  useEffect(() => setAt((i) => Math.min(i, Math.max(0, notes.length - 1))), [notes.length]);
  if (!notes.length) {
    return <p className="m-auto text-sm text-muted">No questions to review: you were out before the first round ended.</p>;
  }
  const n = notes[at];
  const revise = [...new Set(notes.filter((x) => !x.correct && x.topic).map((x) => x.topic))];
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2 lg:my-auto lg:max-h-[28rem] lg:flex-none lg:gap-4 portrait:grid-cols-1">
      <div className="clip-corner-sm flex min-h-0 flex-col border border-line bg-[#0d0d10cc] p-2 lg:p-3">
        <p className="font-display text-[11px] font-bold uppercase tracking-widest text-fg/60 lg:text-sm">
          Your rounds · <span className="text-success">{notes.filter((x) => x.correct).length}</span>/{notes.length}
        </p>
        <div className="mt-1.5 grid grid-cols-6 gap-1 lg:mt-2 lg:gap-1.5">
          {notes.map((x, i) => (
            <button
              key={x.roundIndex}
              type="button"
              onClick={() => setAt(i)}
              aria-pressed={i === at}
              aria-label={`Question ${x.roundIndex + 1}: ${x.correct ? 'right' : 'missed'}`}
              className={`clip-corner-sm grid h-7 place-items-center border font-display text-xs font-bold lg:h-11 lg:text-base ${x.correct ? 'border-success/50 bg-success/15 text-success' : 'border-danger/60 bg-danger/15 text-danger'} ${i === at ? 'ring-2 ring-accent' : ''}`}
            >
              {x.correct ? '✓' : '✗'}
              <span className="sr-only">{x.roundIndex + 1}</span>
            </button>
          ))}
        </div>
        {revise.length > 0 && (
          <div className="mt-2 flex min-h-0 flex-wrap items-center gap-1 overflow-hidden lg:mt-3">
            <span className="font-display text-[10px] font-bold uppercase tracking-widest text-danger lg:text-xs">🔥 Revise</span>
            {revise.map((t) => (
              <span key={t} className="border border-danger/50 bg-danger/10 px-1.5 py-0.5 text-[10px] text-fg lg:text-xs">
                {topicName(t)}
              </span>
            ))}
          </div>
        )}
      </div>
      <article className={`clip-corner-sm min-h-0 overflow-y-auto border p-2.5 text-sm lg:p-4 ${n.correct ? 'border-success/40 bg-success/[0.05]' : 'border-danger/50 bg-danger/[0.06]'}`}>
        <p className="flex items-center gap-1.5 font-display text-[11px] font-bold uppercase tracking-wider">
          <span className={n.correct ? 'text-success' : 'text-danger'}>{n.correct ? '✓ Right' : n.picked ? '✗ Missed' : '⏱ No answer'}</span>
          <span className="bg-ink/80 px-1.5 text-fg/70">Q{n.roundIndex + 1}</span>
          {n.topic && <span className="border border-line bg-ink/70 px-1.5 text-fg/70">{topicName(n.topic)}</span>}
        </p>
        <p className="mt-1 font-semibold leading-snug text-white lg:mt-2 lg:text-xl">{n.question.prompt}</p>
        {n.question.codeBlock && <CodeBlock code={n.question.codeBlock} language={n.question.language} label={n.question.codeLabel} numbered={n.question.format === 'debugging'} compact className="mt-1.5" />}
        <ul className="mt-1.5 space-y-1">
          {[...n.question.options]
            .filter((o) => o.id === n.correctOptionId || o.id === n.picked)
            .sort((x, y) => (y.id === n.correctOptionId) - (x.id === n.correctOptionId))
            .map((o) => {
              const answer = o.id === n.correctOptionId;
              return (
                <li key={o.id} className={`flex items-start gap-2 border px-2 py-0.5 ${answer ? 'border-success/50 bg-success/10' : 'border-danger/50 bg-danger/10'}`}>
                  <span className={`shrink-0 font-display text-[10px] font-bold uppercase tracking-wider ${answer ? 'text-success' : 'text-danger'}`}>
                    {answer ? (o.id === n.picked ? '✓ You + answer' : '✓ Answer') : '✗ You'}
                  </span>
                  <span className="font-mono text-[13px] lg:text-base">{o.text}</span>
                </li>
              );
            })}
        </ul>
        {n.explanation && (
          <div className="mt-1.5 border-l-4 border-accent bg-accent/[0.07] px-2.5 py-1.5 text-fg/90 lg:mt-3 lg:px-4 lg:py-3 lg:text-base">
            <b className="font-display text-[10px] uppercase tracking-widest text-accent">💡 Why </b>
            {n.explanation}
          </div>
        )}
        {n.author && <p className="mt-1 text-[11px] text-muted">✍ Question by @{n.author} · from the community</p>}
      </article>
    </div>
  );
}

/** The MVP, your rank and your rewards side by side, with the share button. */
function Rewards({ mvp, me, you, profile, ratingDelta, levelledUp, levelNow, newTier, newChapters, unlocked, share, accent }) {
  const rp = rankProgress(you.ratingAfter);
  const next = rp.to != null ? rankFor(rp.to) : null;
  return (
    <div className="my-auto grid min-h-0 grid-cols-3 items-stretch gap-2 lg:gap-4 portrait:grid-cols-1">
      {mvp ? (
        <MvpCard mvp={mvp} me={me} className="h-full" />
      ) : (
        <div className="clip-corner grid h-full place-items-center border border-line bg-[#0d0d10cc] p-3 text-center text-sm text-muted">No MVP this time.</div>
      )}
      <div className="clip-corner h-full border border-warn/40 bg-[#0d0d10cc] p-3 lg:p-5" style={{ background: 'linear-gradient(160deg, #facc1518, #0d0d10cc 60%)' }}>
        <p className="font-display text-[11px] font-bold uppercase tracking-widest text-warn lg:text-sm">Rank</p>
        <div className="mt-1 flex items-center gap-2">
          <RankBadge rating={you.ratingAfter} size={48} />
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-bold uppercase lg:text-2xl">{rp.label}</p>
            <p className="font-mono text-xs text-muted lg:text-sm">
              {you.ratingAfter}{' '}
              <span className={ratingDelta > 0 ? 'text-success' : ratingDelta < 0 ? 'text-danger' : ''}>({ratingDelta > 0 ? `+${ratingDelta}` : ratingDelta < 0 ? ratingDelta : '±0'})</span>
            </p>
          </div>
        </div>
        <Bar fraction={rp.fraction} color="var(--color-warn)" label="Rank progress" delay={0.3} />
        <p className="mt-1 text-[11px] text-fg/70 lg:text-sm">{next ? `${rp.to - you.ratingAfter} more to ${next.label}` : 'You are at the top rank.'}</p>
        {ratingDelta === 0 && <p className="mt-1 text-[11px] text-muted">Casual and bot matches never change rating.</p>}
      </div>
      <div className="clip-corner h-full border border-accent/40 p-3 lg:p-5" style={{ background: 'linear-gradient(160deg, #ffb40022, #0d0d10cc 60%)' }}>
        <p className="font-display text-[11px] font-bold uppercase tracking-widest text-accent lg:text-sm">Rewards</p>
        <p className="mt-1 font-mono text-xl font-bold tabular-nums lg:text-3xl">
          +{you.xp} <span className="text-xs text-muted">XP</span> <span className="text-warn">◆</span> +{you.coins}
        </p>
        {profile && <Bar fraction={profile.level.fraction} color="var(--color-accent)" label="Level progress" delay={0.5} />}
        {levelledUp ? (
          <div className="mt-1 text-[11px] leading-snug lg:text-sm" role="status">
            <b className="font-display uppercase tracking-wider text-accent">⬆ Level up! LV {levelNow}</b>
            {newTier && <div>New tier: <b className="text-accent">{newTier.name}</b></div>}
            {newChapters.slice(0, 2).map((ch) => (
              <div key={ch.title} className="truncate">New chapter: <b>{ch.title}</b></div>
            ))}
            {unlocked.map((u) => (
              <div key={u.id} className="truncate">Unlocked: <b style={{ color: u.primary }}>{u.name}</b></div>
            ))}
          </div>
        ) : (
          you.passXp > 0 && <p className="mt-1 text-[11px] text-fg/75 lg:text-sm">🎫 +{you.passXp} Tech Pass XP</p>
        )}
        <ShareResult accent={accent} result={share} />
      </div>
    </div>
  );
}

/** A tap on a player: like them, add them, or report them. */
function PlayerCard({ p, me, liked, onLike, friends, friendActions, reported, matchId, onClose }) {
  const c = characterById(p.characterId);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={p.username}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-ink/75" onClick={onClose} />
      <div className="clip-corner relative w-full max-w-xs border-2 p-4" style={{ borderColor: c.primary, background: `linear-gradient(150deg, ${c.secondary}aa, #121216 60%)` }}>
        <div className="flex items-center gap-3">
          <span className="overflow-hidden border-2" style={{ borderColor: c.primary }}>
            <CharacterAvatar characterId={c.id} size={52} />
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-xl font-bold uppercase tracking-wide text-white">{p.username}</p>
            <p className="text-xs text-fg/70">
              #{p.placement} · {p.score} pts · ✓ {p.correct ?? '—'}
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {onLike && (
            <button
              type="button"
              disabled={liked}
              onClick={() => onLike(p.uid)}
              className={`clip-corner-sm px-3 py-1.5 font-display text-sm font-bold uppercase ${liked ? 'bg-success text-ink' : 'border border-success text-success hover:bg-success/10'}`}
            >
              👍 {liked ? 'Liked' : 'Like'}
            </button>
          )}
          {friends && friendActions && <RelationButton player={{ uid: p.uid, username: p.username, relation: relationIn(friends, p.uid, me.uid) }} actions={friendActions} />}
          {friendActions && (
            <span className="ml-auto">
              <ReportButton player={p} reported={reported} onReport={(reason) => friendActions.reportPlayer(p.uid, reason, matchId)} />
            </span>
          )}
        </div>
        <button type="button" onClick={onClose} className="absolute right-2 top-1.5 text-lg text-fg/60 hover:text-fg" aria-label="Close">
          ✕
        </button>
      </div>
    </div>
  );
}
