import GameScreen from '../../components/GameScreen.jsx';
import ShowdownCard from './ShowdownCard.jsx';

/** Events: today's Showdown and your friends' cup. */
export default function EventsScreen({ me, profile, characterId, showdown, showdownEntry, onJoinShowdown, onLeaveShowdown, cup = null, onOpenCup = null, onClose }) {
  return (
    <GameScreen title="Events" icon="⚡" me={me} profile={profile} characterId={characterId} onClose={onClose}>
      <div className="mx-auto grid max-w-4xl gap-3 sm:grid-cols-2 lg:gap-4">
        <div className="clip-corner border border-accent/50 p-3 lg:p-5" style={{ background: 'linear-gradient(160deg, #7c2d12cc, #17171c 70%)' }}>
          <p className="font-display text-xs font-bold uppercase tracking-[0.3em] text-accent">Daily</p>
          {showdown && onJoinShowdown ? (
            <ShowdownCard status={showdown} entry={showdownEntry} profile={profile} onJoin={onJoinShowdown} onLeave={onLeaveShowdown} />
          ) : (
            <p className="mt-2 text-sm text-muted">No Showdown right now. Check back later.</p>
          )}
        </div>
        <div className="clip-corner border border-warn/50 p-3 lg:p-5" style={{ background: 'linear-gradient(160deg, #9a3412cc, #17171c 70%)' }}>
          <p className="font-display text-xs font-bold uppercase tracking-[0.3em] text-warn">Friends Cup</p>
          {cup ? (
            <p className="mt-2 text-sm">
              {cup.status === 'open' ? `${cup.entrants.length} players in, waiting to start.` : cup.status === 'running' ? 'In progress.' : 'Finished.'}
            </p>
          ) : (
            <p className="mt-2 text-sm text-fg/80">Make a bracket and battle your friends, one duel at a time.</p>
          )}
          {onOpenCup && (
            <button type="button" onClick={onOpenCup} className="clip-corner-sm mt-3 bg-warn px-4 py-2 font-display text-sm font-bold uppercase tracking-wider text-ink">
              {cup ? 'Open cup →' : 'Start a cup →'}
            </button>
          )}
        </div>
      </div>
    </GameScreen>
  );
}
