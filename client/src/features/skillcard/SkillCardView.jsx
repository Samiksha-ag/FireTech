import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import RankBadge from '../../components/RankBadge.jsx';
import { arenaLine, trustLine } from './skillText.js';

/** The card itself: the same in the app and on the public page. */
export default function SkillCardView({ owner, stats }) {
  return (
    <article className="clip-corner-sm border border-accent/60 bg-panel px-4 py-4" aria-label="Proof-of-Skill card">
      <div className="flex items-center gap-3">
        <CharacterAvatar characterId={owner.characterId} size={56} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-xl font-bold">{owner.username}</h2>
          <p className="text-xs text-muted">
            Level {owner.level}
            {owner.college && ` · 🎓 ${owner.collegeName ?? owner.college}`}
          </p>
        </div>
        <div className="text-center">
          <RankBadge rating={stats.rating} size={44} />
          <p className="mt-0.5 text-[11px] font-bold uppercase tracking-wider">{stats.rank}</p>
        </div>
      </div>

      {stats.arenas.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No ranked matches yet. The card fills in as ranked matches are played against real players.</p>
      ) : (
        <ul className="mt-4 space-y-1.5">
          {stats.arenas.map((a) => (
            <li key={a.arena} className={`clip-corner-sm border px-3 py-2 text-sm ${a.enough ? 'border-line bg-ink' : 'border-line/50 text-muted'}`}>
              {arenaLine(a)}
              {a.enough && (
                <div className="mt-1 h-1.5 bg-line" aria-hidden="true">
                  <div className="h-full bg-accent" style={{ width: `${a.accuracy ?? 0}%` }} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[11px] leading-tight text-muted">✔ {trustLine(stats)}</p>
    </article>
  );
}
