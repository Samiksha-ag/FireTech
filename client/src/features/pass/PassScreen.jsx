import { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { PASS_TIERS, characterById } from '@firetech/shared/constants';
import GameScreen from '../../components/GameScreen.jsx';
import TurntableFigure from '../../components/TurntableFigure.jsx';
import ItemIcon from '../../components/outfit/ItemIcon.jsx';
import { Platform } from '../home/LobbyStage.jsx';
import { RARITY_LOOK, tryOn } from '../store/storeText.js';
import { passClaimable, tierProgress, tierState, rewardAt, startTier, timeLeftText, EARN_TEXT } from './passText.js';

const FIRE = 'linear-gradient(100deg, #ff5a1f, #ffb400)';

/**
 * 🎫 Tech Pass: one season, 30 tiers, climbed by playing matches. Tap a tier to
 * see its reward (items are tried on your character), claim what you've
 * reached. Free for everyone and never sold: the only way up is to play.
 */
export default function PassScreen({ me, profile, characterId, pass, onClaim, onPlay, onClose }) {
  const calm = useReducedMotion();
  const c = characterById(characterId);
  const [picked, setPicked] = useState(null);
  const season = pass?.season ?? null;
  const tier = picked ?? startTier(pass);
  const reward = season ? rewardAt(season.id, tier) : null;
  const state = tierState(pass, tier);
  const waiting = passClaimable(pass);
  const progress = tierProgress(pass);
  const rarity = reward?.item ? RARITY_LOOK[reward.item.rarity] : null;
  const hue = rarity?.hue ?? '#ffb400';

  // A new season (or the first view) opens on its own start tier.
  useEffect(() => setPicked(null), [season?.id]);

  if (!pass) {
    return (
      <GameScreen title="Tech Pass" icon="🎫" me={me} profile={profile} characterId={characterId} onClose={onClose}>
        <p className="py-10 text-center text-muted">Opening your pass…</p>
      </GameScreen>
    );
  }
  if (!season) return <BetweenSeasons me={me} profile={profile} characterId={characterId} next={pass.next} onClose={onClose} />;

  const footer = (
    <div className="flex items-center gap-2 border-t border-line/70 bg-ink/80 px-2 py-1.5 backdrop-blur lg:px-4 lg:py-2.5">
      <p className="min-w-0 flex-1 truncate text-[10px] text-muted lg:text-xs">🎁 Free for everyone · earned by playing, never sold</p>
      <button type="button" onClick={onPlay} className="clip-corner-sm border border-line bg-panel px-3 py-1 font-display text-xs font-bold uppercase tracking-wider hover:border-accent lg:text-sm">
        ▶ Play
      </button>
      <button type="button" disabled={!waiting} onClick={() => onClaim(null)} className="clip-corner px-5 py-2 font-display text-sm font-bold uppercase tracking-[0.2em] text-ink disabled:opacity-40 lg:px-8 lg:text-base" style={{ background: FIRE }}>
        Claim all{waiting ? ` · ${waiting}` : ''}
      </button>
    </div>
  );

  return (
    <GameScreen title="Tech Pass" icon="🎫" me={me} profile={profile} characterId={characterId} onClose={onClose} footer={footer} scroll={false}>
      <div className="grid h-full grid-cols-[minmax(150px,34%)_1fr] gap-2 lg:gap-4 portrait:grid-cols-1 portrait:grid-rows-[40%_1fr]">
        {/* the picked tier's reward, tried on */}
        <div className="relative min-h-0">
          <div aria-hidden className="absolute inset-0" style={{ background: `radial-gradient(ellipse 60% 60% at 50% 62%, ${hue}33, transparent 70%)` }} />
          {reward?.item ? (
            <div className="absolute bottom-[28%] left-1/2 top-[2%] flex -translate-x-1/2 flex-col items-center justify-end portrait:bottom-[32%]">
              <div className="relative min-h-0 flex-1">
                <TurntableFigure characterId={c.id} level={profile?.level.level ?? 0} outfit={tryOn(profile?.outfit, reward.item)} emote={reward.item.slot === 'emote' ? reward.item.style : null} emoteLoop className="h-full" />
              </div>
              <Platform hue={hue} calm={calm} />
            </div>
          ) : (
            <div className="absolute inset-x-0 bottom-[28%] top-[4%] grid place-items-center">
              <span className="grid place-items-center text-center">
                <span aria-hidden className="font-mono text-6xl font-bold text-accent drop-shadow-[0_0_18px_#ffb400aa] lg:text-8xl">◆</span>
                <span className="font-mono text-2xl font-bold lg:text-4xl">{reward?.coins ?? 0}</span>
                <span className="text-xs text-muted">coins</span>
              </span>
            </div>
          )}

          <div className="clip-corner absolute inset-x-0 bottom-0 border bg-ink/85 p-2 backdrop-blur lg:p-3" style={{ borderColor: `${hue}88` }}>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="truncate font-display text-base font-bold uppercase tracking-wide lg:text-xl">{reward?.item ? reward.item.name : `◆ ${reward?.coins} coins`}</h2>
              <span className="shrink-0 font-display text-[10px] font-bold uppercase tracking-widest lg:text-xs" style={{ color: hue }}>
                Tier {tier}
                {rarity ? ` · ${rarity.name}` : ''}
              </span>
            </div>
            {reward?.item && <p className="truncate text-[10px] text-muted lg:text-xs">Season {season.number} exclusive · not in the Store</p>}
            <TierButton state={state} tier={tier} onClaim={() => onClaim(tier)} />
          </div>
        </div>

        {/* the season and the tier track */}
        <div className="flex min-h-0 flex-col gap-2">
          <div className="clip-corner relative shrink-0 overflow-hidden border border-accent/50 px-3 py-1.5 lg:px-4 lg:py-3" style={{ background: 'linear-gradient(110deg, #3a1408ee, #17171cee 70%)' }}>
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-display text-[10px] font-bold uppercase tracking-[0.3em] text-accent lg:text-xs">Season {season.number}</p>
                <h2 className="truncate font-display text-xl font-bold uppercase leading-none tracking-wide lg:text-3xl">{season.name}</h2>
                <p className="mt-0.5 text-[10px] text-muted lg:text-xs">{timeLeftText(season.endsAt - Date.now())}</p>
              </div>
              <div className="shrink-0 text-right leading-none">
                <span className="block font-display text-[10px] uppercase tracking-widest text-muted">Tier</span>
                <span className="font-display text-3xl font-bold lg:text-5xl">{progress.tier}</span>
                <span className="font-display text-sm text-muted lg:text-lg">/{PASS_TIERS}</span>
              </div>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden bg-ink/80" role="progressbar" aria-valuemin={0} aria-valuemax={progress.need} aria-valuenow={progress.into} aria-label="Pass XP to the next tier">
              <div className="h-full" style={{ width: `${progress.pct}%`, background: FIRE }} />
            </div>
            <p className="mt-1 flex justify-between gap-2 text-[10px] lg:text-xs">
              <span className="shrink-0 whitespace-nowrap font-mono text-fg/85" title={EARN_TEXT}>{progress.maxed ? 'Pass complete! 🔥' : `${progress.into} / ${progress.need} XP to tier ${progress.tier + 1}`}</span>
              <span className="hidden truncate text-muted lg:inline">{EARN_TEXT}</span>
            </p>
          </div>

          <ol className="grid min-h-0 auto-rows-max grid-cols-6 gap-1 overflow-y-auto pr-1 sm:grid-cols-8 lg:grid-cols-10 lg:gap-1.5" aria-label="Tiers">
            {Array.from({ length: PASS_TIERS }, (_, i) => i + 1).map((t) => (
              <li key={t}>
                <TierTile reward={rewardAt(season.id, t)} state={tierState(pass, t)} picked={t === tier} onPick={() => setPicked(t)} />
              </li>
            ))}
          </ol>
        </div>
      </div>
    </GameScreen>
  );
}

function TierTile({ reward, state, picked, onPick }) {
  const r = reward.item ? RARITY_LOOK[reward.item.rarity] : null;
  const hue = r?.hue ?? '#ffb400';
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={picked}
      aria-label={`Tier ${reward.tier}: ${reward.item ? reward.item.name : `${reward.coins} coins`}, ${state}`}
      className={`clip-corner-sm relative flex w-full flex-col items-center border-2 px-0.5 pb-0.5 pt-1 transition-transform hover:-translate-y-0.5 ${picked ? 'shadow-[0_0_18px_-4px]' : ''}`}
      style={{
        borderColor: picked ? hue : state === 'ready' ? '#ffb400' : `${hue}${reward.item ? '66' : '33'}`,
        background: `linear-gradient(170deg, ${hue}${reward.item ? '33' : '14'}, #0d0d10 75%)`,
        color: hue,
      }}
    >
      <span className="grid aspect-square w-full place-items-center overflow-hidden">
        {reward.item ? (
          <ItemIcon item={reward.item} className={`h-full max-h-12 w-auto max-w-[85%] lg:max-h-16 ${state === 'locked' ? 'opacity-55 saturate-50' : ''}`} />
        ) : (
          <span className={`text-center font-mono leading-tight ${state === 'locked' ? 'opacity-55' : ''}`}>
            <span className="block text-lg text-accent lg:text-2xl">◆</span>
            <span className="text-[11px] font-bold text-fg lg:text-sm">{reward.coins}</span>
          </span>
        )}
      </span>
      <span className={`w-full text-center font-display text-[10px] font-bold uppercase tracking-wider lg:text-xs ${state === 'ready' ? 'bg-accent text-ink' : 'text-fg/75'}`}>{state === 'ready' ? 'Claim' : `Tier ${reward.tier}`}</span>
      {state === 'claimed' && (
        <span aria-hidden className="absolute inset-0 grid place-items-center bg-ink/55 text-xl text-success lg:text-3xl">
          ✓
        </span>
      )}
      {state === 'locked' && (
        <span aria-hidden className="absolute right-0.5 top-0.5 text-[10px] opacity-70">
          🔒
        </span>
      )}
    </button>
  );
}

function TierButton({ state, tier, onClaim }) {
  const base = 'clip-corner-sm mt-1.5 w-full py-2 text-center font-display text-sm font-bold uppercase tracking-wider lg:py-2.5 lg:text-base';
  if (state === 'claimed') return <p className={`${base} border border-success/50 text-success`}>✓ Claimed</p>;
  if (state === 'locked') return <p className={`${base} border border-line text-muted`}>🔒 Reach tier {tier} · play to earn XP</p>;
  return (
    <button type="button" onClick={onClaim} className={`${base} text-ink`} style={{ background: FIRE }}>
      Claim
    </button>
  );
}

function BetweenSeasons({ me, profile, characterId, next, onClose }) {
  return (
    <GameScreen title="Tech Pass" icon="🎫" me={me} profile={profile} characterId={characterId} onClose={onClose}>
      <div className="py-12 text-center">
        <p className="text-4xl" aria-hidden>
          🎫
        </p>
        <p className="mt-2 font-display text-lg font-bold uppercase tracking-wider">{next ? `Season ${next.number}: ${next.name}` : 'The next season is on its way'}</p>
        <p className="text-sm text-muted">{next ? timeLeftText(next.startsAt - Date.now(), 'Starts') : 'A new Tech Pass starts soon, with new rewards to earn by playing.'}</p>
        <p className="mt-1 text-xs text-muted">Anything you reached last season and didn't claim was added to your account.</p>
      </div>
    </GameScreen>
  );
}
