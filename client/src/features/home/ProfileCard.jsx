import { motion } from 'framer-motion';
import { characterById } from '@firetech/shared/constants';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import RankBadge from '../../components/RankBadge.jsx';

export default function ProfileCard({ me, profile, characterId }) {
  const c = characterById(characterId);
  return (
    <section
      className="clip-corner relative overflow-hidden border border-line bg-panel"
      style={{ background: `linear-gradient(110deg, ${c.secondary}55, transparent 55%), var(--color-panel)` }}
    >
      <div className="flex items-stretch">
        <motion.div key={c.id} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }}>
          <CharacterAvatar characterId={c.id} size={112} />
        </motion.div>
        <div className="min-w-0 flex-1 p-3">
          <div className="truncate text-lg font-display font-bold uppercase tracking-wide">{me.username}</div>
          <div className="font-mono text-[11px] text-muted">UID {me.uid}</div>
          <div className="text-xs" style={{ color: c.primary }}>
            {c.name} · <span className="text-muted">{c.title}</span>
          </div>
          {profile ? (
            <div className="mt-2 flex items-center gap-2">
              <RankBadge rating={profile.rating} size={34} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="font-display font-bold uppercase tracking-wider">{profile.rank.label}</span>
                  <span className="font-mono text-muted">{profile.rating}</span>
                </div>
                <Bar fraction={profile.rank.fraction} color="var(--color-warn)" label="Rank progress" />
              </div>
            </div>
          ) : (
            <div className="mt-3 h-8 animate-pulse bg-panel-2" />
          )}
        </div>
      </div>
      {profile && (
        <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3 border-t border-line px-3 py-2">
          <span className="clip-corner-sm bg-accent px-2 py-0.5 font-mono text-xs font-black text-ink">LV {profile.level.level}</span>
          <div>
            <Bar fraction={profile.level.fraction} color="var(--color-accent)" label="Level progress" />
            <div className="mt-0.5 font-mono text-[10px] text-muted">
              {profile.level.max ? `MAX LEVEL · ${profile.xp} XP` : `${profile.level.into} / ${profile.level.needed} XP`}
            </div>
          </div>
          <div className="text-right font-mono text-[11px] leading-tight text-muted">
            <div>
              <span className="text-warn">◆</span> {profile.coins}
            </div>
            <div>
              {profile.wins}W / {profile.matchesPlayed}
            </div>
          </div>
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
