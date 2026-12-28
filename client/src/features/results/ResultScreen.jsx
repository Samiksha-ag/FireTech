import { motion, useReducedMotion } from 'framer-motion';
import { CHARACTERS, CURRICULUM, characterById, tierForLevel } from '@firetech/shared/constants';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import RankBadge from '../../components/RankBadge.jsx';
import { Bar } from '../home/ProfileCard.jsx';
import BattleNotes from './BattleNotes.jsx';
import { RelationButton } from '../friends/FriendsPanel.jsx';
import ReportButton from '../../components/ReportButton.jsx';
import { relationIn } from '../../realtime/matchReducer.js';
import ShareResult from './ShareResult.jsx';
import MvpCard from './MvpCard.jsx';

export default function ResultScreen({ me, end, characterId, profile, profileAtStart, arena, notes = [], friends = null, friendActions = null, reported = [], matchId = null, liked = [], onLike = null, playAgainLabel = null, onPlayAgain, onHome }) {
  const reduce = useReducedMotion();

  if (end.void) {
    return (
      <main className="mx-auto max-w-md px-4 pt-16 text-center">
        <h1 className="text-3xl font-display font-bold uppercase tracking-wider">Match voided</h1>
        <p className="mt-2 text-muted">Everyone disconnected. No rating change.</p>
        <button type="button" onClick={onHome} className="clip-corner mt-8 w-full bg-accent py-3 font-display font-bold uppercase text-ink">
          Home
        </button>
      </main>
    );
  }

  const c = characterById(characterId);
  const { you, placements } = end;
  const won = you.placement === 1;
  // Duo/Squad: placements are per team, and the standings group each team.
  const myTeam = placements.find((p) => p.uid === me.uid)?.team ?? null;
  const teams = myTeam ? new Set(placements.map((p) => p.team)).size : null;
  const ratingDelta = you.ratingAfter - you.ratingBefore;
  const levelBefore = profileAtStart?.level.level ?? null;
  const levelNow = profile?.level.level ?? null;
  const levelledUp = levelBefore !== null && levelNow !== null && levelNow > levelBefore;
  const unlocked = levelledUp ? CHARACTERS.filter((x) => x.unlockLevel > levelBefore && x.unlockLevel <= levelNow) : [];
  // What the new level opens on the learning path: a harder tier, new chapters in this arena.
  const newTier = levelledUp && tierForLevel(levelNow).id !== tierForLevel(levelBefore).id ? tierForLevel(levelNow) : null;
  const newChapters = levelledUp ? (CURRICULUM[arena] ?? []).filter((ch) => ch.level > levelBefore && ch.level <= levelNow) : [];

  return (
    <main className="mx-auto max-w-md px-4 pb-24 pt-6 xl:pb-10">
      <section
        className="clip-corner relative overflow-hidden border-2 text-center"
        style={{
          borderColor: won ? c.primary : 'var(--color-line)',
          background: `radial-gradient(circle at 50% 35%, ${c.primary}${won ? '44' : '22'}, transparent 65%), var(--color-panel)`,
        }}
      >
        <motion.div
          initial={reduce ? false : { y: 30, opacity: 0, scale: 0.9 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
          className="mx-auto w-48"
        >
          <CharacterAvatar characterId={c.id} size={192} className="block h-auto w-full" />
        </motion.div>
        <div className="relative -mt-6 bg-gradient-to-t from-ink via-ink/90 to-transparent pb-3 pt-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.3em]" style={{ color: won ? c.primary : 'var(--color-muted)' }}>
            {won ? (myTeam ? 'Last team standing' : 'Last one standing') : 'Match over'}
          </p>
          <motion.h1
            initial={reduce ? false : { scale: 1.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.25, duration: 0.3 }}
            className="text-5xl font-display font-bold uppercase tracking-wider"
            style={won ? { color: c.primary, textShadow: `0 0 24px ${c.primary}88` } : undefined}
          >
            {won ? 'Champion' : `#${you.placement}`}
          </motion.h1>
          <p className="text-xs text-muted">
            {me.username} · {c.name} · {myTeam ? `your team placed ${you.placement} of ${teams}` : `placed ${you.placement} of ${placements.length}`}
          </p>
        </div>
      </section>

      {end.mvp && <MvpCard mvp={end.mvp} me={me} />}

      {levelledUp && (
        <motion.div
          initial={reduce ? false : { opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.6, type: 'spring' }}
          className="clip-corner-sm mt-3 border border-accent bg-accent/15 px-3 py-2 text-center"
          role="status"
        >
          <span className="font-display font-bold uppercase tracking-widest text-accent">Level up! LV {levelNow}</span>
          {newTier && (
            <div className="text-sm">
              New tier: <b className="text-accent">{newTier.name}</b>. {newTier.blurb}
            </div>
          )}
          {newChapters.map((ch) => (
            <div key={ch.title} className="text-sm">
              New chapter: <b>{ch.title}</b>
            </div>
          ))}
          {unlocked.map((u) => (
            <div key={u.id} className="text-sm">
              New character unlocked: <b style={{ color: u.primary }}>{u.name}</b>
            </div>
          ))}
        </motion.div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="clip-corner-sm border border-line bg-panel p-3">
          <div className="text-[10px] font-bold uppercase tracking-widest text-muted">Rank</div>
          <div className="mt-1 flex items-center gap-2">
            <RankBadge rating={you.ratingAfter} size={36} />
            <div className="min-w-0">
              <div className="truncate text-sm font-display font-bold uppercase">{profile?.rank.label ?? '…'}</div>
              <div className="font-mono text-xs text-muted">
                {you.ratingAfter}{' '}
                <span className={ratingDelta > 0 ? 'text-success' : ratingDelta < 0 ? 'text-danger' : ''}>
                  ({ratingDelta > 0 ? '+' : ratingDelta < 0 ? '' : '±'}
                  {ratingDelta})
                </span>
              </div>
            </div>
          </div>
          {profile && <Bar fraction={profile.rank.fraction} color="var(--color-warn)" label="Rank progress" delay={0.5} />}
        </div>
        <div className="clip-corner-sm border border-line bg-panel p-3">
          <div className="text-[10px] font-bold uppercase tracking-widest text-muted">Rewards</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums">
            +{you.xp} <span className="text-xs text-muted">XP</span>
          </div>
          <div className="font-mono text-sm tabular-nums">
            <span className="text-warn">◆</span> +{you.coins}
            {you.passXp > 0 && <span className="ml-2 text-accent" title="Tech Pass XP">🎫 +{you.passXp}</span>}
          </div>
          {profile && <Bar fraction={profile.level.fraction} color="var(--color-accent)" label="Level progress" delay={0.7} />}
        </div>
      </div>
      {ratingDelta === 0 && <p className="mt-2 text-center text-xs text-muted">Casual and bot matches never change rating.</p>}

      <ShareResult
        accent={c.primary}
        result={{
          username: me.username,
          placement: you.placement,
          of: myTeam ? teams : placements.length,
          team: Boolean(myTeam),
          won,
          arena,
          right: notes.filter((n) => n.correct).length,
          answered: notes.length,
          level: levelNow,
        }}
      />

      <ol className="mt-4 space-y-1.5">
        {placements.map((p, i) => (
          <motion.li
            key={p.uid}
            initial={reduce ? false : { opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.4 + i * 0.06 }}
            className={`clip-corner-sm flex items-center gap-3 border px-3 py-1.5 text-sm ${
              p.uid === me.uid ? 'border-accent bg-accent/10' : myTeam && p.team === myTeam ? 'border-success/60 bg-panel' : 'border-line bg-panel'
            } ${myTeam && i > 0 && placements[i - 1].team !== p.team ? 'mt-3' : ''}`}
          >
            <span className="w-7 font-mono font-bold tabular-nums">#{p.placement}</span>
            <span className="flex-1 truncate font-semibold">
              {p.username}
              {p.isBot && <span className="ml-2 border border-line px-1 text-[10px] uppercase text-muted">bot</span>}
              {end.mvp?.uid === p.uid && <span className="ml-2 bg-accent px-1 text-[10px] font-bold uppercase text-ink">★ MVP</span>}
              {myTeam && p.team === myTeam && p.uid !== me.uid && <span className="ml-2 bg-success px-1 text-[10px] uppercase text-ink">ally</span>}
            </span>
            <span className="font-mono tabular-nums text-muted">{p.score} pts</span>
            {/* Played well? A like adds to their profile: one per player, per match. Bots have no profile. */}
            {onLike && !p.isBot && p.uid !== me.uid && <LikeButton player={p} liked={liked.includes(p.uid)} onLike={() => onLike(p.uid)} />}
            {/* Met someone good? Add them straight from the standings. */}
            {friends && friendActions && !p.isBot && p.uid !== me.uid && (
              <RelationButton player={{ uid: p.uid, username: p.username, relation: relationIn(friends, p.uid, me.uid) }} actions={friendActions} compact />
            )}
            {friendActions && !p.isBot && p.uid !== me.uid && (
              <ReportButton player={p} reported={reported.includes(p.uid)} onReport={(reason) => friendActions.reportPlayer(p.uid, reason, matchId)} compact />
            )}
          </motion.li>
        ))}
      </ol>

      <BattleNotes notes={notes} />

      <div className="mt-6 grid grid-cols-2 gap-2">
        <button type="button" onClick={onHome} className="clip-corner-sm border border-line py-3 font-bold uppercase">
          Home
        </button>
        <button type="button" onClick={onPlayAgain} className="clip-corner-sm bg-accent py-3 font-display font-bold uppercase text-ink">
          {playAgainLabel ?? 'Play again'}
        </button>
      </div>
    </main>
  );
}

/** 👍 for one player of the match; once tapped it stays lit (one like per player per match). */
function LikeButton({ player, liked, onLike }) {
  return (
    <button
      type="button"
      onClick={onLike}
      disabled={liked}
      aria-label={liked ? `You liked ${player.username}` : `Like ${player.username}`}
      title={liked ? 'Liked: it shows on their profile' : 'Like: adds to their profile'}
      className={`clip-corner-sm flex items-center gap-1 border px-2 py-0.5 font-display text-[11px] font-bold uppercase ${liked ? 'border-success bg-success text-ink' : 'border-success/70 text-success hover:bg-success/10'}`}
    >
      <span aria-hidden>👍</span>
      {liked ? 'Liked' : 'Like'}
    </button>
  );
}
