import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import GameScreen from '../../components/GameScreen.jsx';
import { useNow } from '../../lib/useNow.js';
import { calendarTiles, claimableCount, missionIcon, resetText } from './missionsText.js';

/** Daily Missions and the Login Calendar: finish missions by playing, then claim coins for the Store. */
export default function MissionsScreen({ me, profile, missions, onGet, onClaim, onPlay, onClose }) {
  const [tab, setTab] = useState('daily');
  useEffect(() => {
    onGet(); // a day may have turned since the last update
  }, [onGet]);
  const now = useNow(30_000);
  const loginWaiting = missions?.login && !missions.login.claimedToday;
  const missionsWaiting = claimableCount(missions) - (loginWaiting ? 1 : 0);
  const tabs = [
    { id: 'daily', label: 'Missions', icon: '📋', badge: missionsWaiting || null },
    { id: 'login', label: 'Login', icon: '📅', badge: loginWaiting ? '!' : null },
  ];

  return (
    <GameScreen title="Missions" icon="📋" me={me} profile={profile} onClose={onClose} tabs={tabs} tab={tab} onTab={setTab}>
      {!missions ? (
        <p className="p-6 text-center text-muted">Loading…</p>
      ) : tab === 'daily' ? (
        <div className="mx-auto flex max-w-3xl flex-col gap-2 lg:gap-3">
          <p className="text-right font-mono text-xs text-muted">⏳ {resetText(missions.resetsAt - now)}</p>
          {missions.missions.map((m) => (
            <MissionCard key={m.id} mission={m} onClaim={() => onClaim('mission', m.id)} onPlay={onPlay} />
          ))}
          <BonusChest bonus={missions.bonus} onClaim={() => onClaim('bonus')} />
        </div>
      ) : (
        <div className="mx-auto max-w-4xl">
          <p className="mb-2 text-sm text-fg/80">Open FireTech every day: the reward grows until day 7. Miss a day and it starts again from day 1.</p>
          <LoginCalendar login={missions.login} onClaim={() => onClaim('login')} />
        </div>
      )}
    </GameScreen>
  );
}

function MissionCard({ mission: m, onClaim, onPlay }) {
  const done = m.progress >= m.goal;
  const pct = Math.min(100, Math.round((m.progress / m.goal) * 100));
  return (
    <div className={`clip-corner flex items-center gap-3 border bg-panel/90 p-2.5 lg:gap-4 lg:p-4 ${done && !m.claimed ? 'border-accent shadow-[0_0_22px_-8px] shadow-accent' : 'border-line'}`}>
      <span aria-hidden className="grid size-10 shrink-0 place-items-center bg-ink/70 text-xl lg:size-14 lg:text-3xl">
        {missionIcon(m.id)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-sm font-bold uppercase tracking-wide lg:text-lg">{m.title}</p>
        <div className="mt-1 flex items-center gap-2">
          <div className="h-2 flex-1 overflow-hidden bg-ink" role="progressbar" aria-valuemin={0} aria-valuemax={m.goal} aria-valuenow={m.progress}>
            <div className="h-full" style={{ width: `${pct}%`, background: 'linear-gradient(90deg, #ff5a1f, #ffb400)' }} />
          </div>
          <span className="shrink-0 font-mono text-xs text-fg/80">
            {m.progress}/{m.goal}
          </span>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="font-mono text-sm font-bold text-accent">◆ {m.coins}</span>
        {m.claimed ? (
          <span className="font-display text-xs font-bold uppercase text-success">Claimed ✓</span>
        ) : done ? (
          <ClaimButton onClick={onClaim} />
        ) : (
          <button type="button" onClick={onPlay} className="clip-corner-sm border border-line px-3 py-1 font-display text-xs font-bold uppercase tracking-wider text-fg/80 hover:border-accent hover:text-accent">
            Go ▸
          </button>
        )}
      </div>
    </div>
  );
}

function BonusChest({ bonus, onClaim }) {
  const calm = useReducedMotion();
  return (
    <div className={`clip-corner flex items-center gap-3 border p-3 lg:p-4 ${bonus.ready ? 'border-accent' : 'border-line'}`} style={{ background: 'linear-gradient(100deg, #3a1a08e6, #17171ce6)' }}>
      <motion.span aria-hidden className="text-3xl lg:text-5xl" animate={bonus.ready && !calm ? { rotate: [0, -8, 8, 0], scale: [1, 1.1, 1] } : undefined} transition={{ repeat: Infinity, duration: 1.4 }}>
        🎁
      </motion.span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-base font-bold uppercase tracking-wide lg:text-xl">Daily chest</p>
        <p className="text-xs text-fg/75">Claim all three missions to open it.</p>
      </div>
      <span className="font-mono text-base font-bold text-accent">◆ {bonus.coins}</span>
      {bonus.claimed ? <span className="font-display text-xs font-bold uppercase text-success">Opened ✓</span> : bonus.ready ? <ClaimButton onClick={onClaim} label="Open" /> : <span className="text-xs text-muted">🔒</span>}
    </div>
  );
}

export function ClaimButton({ onClick, label = 'Claim', big = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`clip-corner-sm font-display font-bold uppercase tracking-wider text-ink shadow-[0_0_16px_-4px] shadow-orange-500 hover:brightness-110 ${big ? 'px-8 py-3 text-lg' : 'px-3 py-1 text-xs lg:text-sm'}`}
      style={{ background: 'linear-gradient(100deg, #ff5a1f, #ffb400)' }}
    >
      {label}
    </button>
  );
}

/** Seven tiles, day 7 the big one: claimed ones ticked, today's glowing, later ones dim. */
export function LoginCalendar({ login, onClaim }) {
  const calm = useReducedMotion();
  const tiles = calendarTiles(login);
  return (
    <div className="grid grid-cols-7 gap-1.5 lg:gap-2.5">
      {tiles.map((t) => {
        const big = t.day === 7;
        const today = t.state === 'today';
        return (
          <motion.div
            key={t.day}
            className={`clip-corner-sm relative flex flex-col items-center justify-between gap-1 border-2 px-1 py-2 text-center lg:py-3 ${today ? 'border-accent' : t.state === 'claimed' ? 'border-success/50 opacity-70' : 'border-line opacity-80'}`}
            style={{ background: big ? 'linear-gradient(170deg, #ff5a1f55, #17171c 75%)' : today ? 'linear-gradient(170deg, #ffb40040, #17171c 75%)' : '#17171ce6' }}
            animate={today && !calm ? { y: [0, -3, 0] } : undefined}
            transition={{ repeat: Infinity, duration: 1.6 }}
          >
            <span className="font-display text-[10px] font-bold uppercase tracking-widest text-fg/80 lg:text-xs">Day {t.day}</span>
            <span aria-hidden className={big ? 'text-2xl lg:text-4xl' : 'text-lg lg:text-2xl'}>
              {big ? '🎁' : '◆'}
            </span>
            <span className="font-mono text-xs font-bold text-accent lg:text-sm">{t.coins}</span>
            {t.state === 'claimed' && <span className="absolute right-1 top-1 text-xs text-success">✓</span>}
            {today && <ClaimButton onClick={onClaim} />}
          </motion.div>
        );
      })}
    </div>
  );
}
