import { motion } from 'framer-motion';
import { characterById } from '@firetech/shared/constants';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import RankBadge from '../../components/RankBadge.jsx';

/** The lobby's top-left chip: who you are, your level and XP, and your rank. Tap to see your profile. */
export default function ProfileCard({ me, profile, characterId, onOpen = null }) {
  const c = characterById(characterId);
  const Tag = onOpen ? 'button' : 'div';
  return (
    <Tag
      {...(onOpen ? { type: 'button', onClick: onOpen, title: 'Your profile' } : {})}
      className="clip-corner-sm relative flex w-[230px] items-center gap-2 overflow-hidden border border-line py-1 pl-1 pr-2 text-left backdrop-blur hover:border-accent/70 lg:w-[300px] lg:gap-3 2xl:w-[360px] portrait:w-[min(230px,calc(100vw-188px))] lg:py-1.5 lg:pl-1.5"
      style={{ background: `linear-gradient(100deg, ${c.secondary}aa, rgba(7,9,13,0.75) 70%)` }}
    >
      <div className="shrink-0 overflow-hidden border-2" style={{ borderColor: c.primary }}>
        <CharacterAvatar characterId={c.id} size={40} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-1.5">
          <span className="truncate font-display text-sm font-bold uppercase tracking-wide lg:text-base">{me.username}</span>
          <span className="hidden font-mono text-[9px] text-muted lg:inline">UID {me.uid}</span>
        </div>
        {profile ? (
          <div className="flex items-center gap-1.5">
            <span className="clip-corner-sm bg-accent px-1 font-mono text-[10px] font-black text-ink">LV {profile.level.level}</span>
            <div className="min-w-0 flex-1">
              <Bar fraction={profile.level.fraction} color="var(--color-accent)" label="Level progress" />
              <div className="mt-0.5 font-mono text-[9px] text-muted">
                {profile.level.max ? `MAX · ${profile.xp} XP` : `${profile.level.into} / ${profile.level.needed} XP`}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-1 h-4 animate-pulse bg-panel-2" />
        )}
      </div>
      {profile && (
        <div className="flex shrink-0 flex-col items-center leading-none" title={profile.rank.label}>
          <RankBadge rating={profile.rating} size={30} />
          <span className="mt-0.5 max-w-14 truncate font-display text-[9px] font-bold uppercase tracking-wider text-muted">{profile.rank.label}</span>
        </div>
      )}
    </Tag>
  );
}

export function Bar({ fraction, color, label, delay = 0 }) {
  return (
    <div className="mt-1 h-1.5 w-full overflow-hidden bg-line" role="progressbar" aria-label={label} aria-valuenow={Math.round(fraction * 100)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className="h-full" style={{ background: color }} initial={false} animate={{ width: `${fraction * 100}%` }} transition={{ duration: 0.6, delay }} />
    </div>
  );
}
