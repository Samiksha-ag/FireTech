import { motion } from 'framer-motion';
import { characterById } from '@firetech/shared/constants';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import RankBadge from '../../components/RankBadge.jsx';

/** The lobby's top strip: who you are, your level and XP, rank and coins. */
export default function ProfileCard({ me, profile, characterId }) {
  const c = characterById(characterId);
  return (
    <section
      className="clip-corner relative flex items-center gap-3 overflow-hidden border border-line bg-panel py-2 pl-2 pr-3"
      style={{ background: `linear-gradient(100deg, ${c.secondary}66, transparent 60%), var(--color-panel)` }}
    >
      <div className="shrink-0 overflow-hidden border-2" style={{ borderColor: c.primary }}>
        <CharacterAvatar characterId={c.id} size={48} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="truncate font-display text-base font-bold uppercase tracking-wide">{me.username}</span>
          <span className="font-mono text-[10px] text-muted">UID {me.uid}</span>
        </div>
        {profile ? (
          <div className="mt-0.5 flex items-center gap-2">
            <span className="clip-corner-sm bg-accent px-1.5 font-mono text-[11px] font-black text-ink">LV {profile.level.level}</span>
            <div className="min-w-0 flex-1">
              <Bar fraction={profile.level.fraction} color="var(--color-accent)" label="Level progress" />
              <div className="mt-0.5 font-mono text-[10px] text-muted">
                {profile.level.max ? `MAX LEVEL · ${profile.xp} XP` : `${profile.level.into} / ${profile.level.needed} XP`}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-1 h-5 animate-pulse bg-panel-2" />
        )}
      </div>
      {profile && (
        <div className="flex shrink-0 items-center gap-2">
          <div className="text-right font-mono text-[11px] leading-tight">
            <div className="font-display text-xs font-bold uppercase tracking-wider">{profile.rank.label}</div>
            <div className="text-muted">
              <span className="text-warn">◆</span> {profile.coins} · {profile.wins}W
            </div>
          </div>
          <RankBadge rating={profile.rating} size={36} />
        </div>
      )}
    </section>
  );
}

export function Bar({ fraction, color, label, delay = 0 }) {
  return (
    <div className="mt-1 h-1.5 w-full overflow-hidden bg-line" role="progressbar" aria-label={label} aria-valuenow={Math.round(fraction * 100)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className="h-full" style={{ background: color }} initial={false} animate={{ width: `${fraction * 100}%` }} transition={{ duration: 0.6, delay }} />
    </div>
  );
}
