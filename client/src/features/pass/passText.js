// Pure helpers for the Tech Pass page and the lobby card.
import { PASS_TIERS, PASS_XP, passSeasonById, passReady, itemById } from '@firetech/shared/constants';

/** Tiers reached but not claimed yet: the number on the lobby card. */
export function passClaimable(pass) {
  if (!pass?.season) return 0;
  return passReady(pass.xp, pass.claimed).length;
}

/** XP into the current tier and what the next one needs; `maxed` once all 30 are reached. */
export function tierProgress(pass) {
  const per = pass?.perTier ?? 100;
  const tier = pass?.tier ?? 0;
  if (tier >= PASS_TIERS) return { tier, into: per, need: per, pct: 100, maxed: true };
  const into = (pass?.xp ?? 0) - tier * per;
  return { tier, into, need: per, pct: Math.round((into / per) * 100), maxed: false };
}

/** Where a tier stands: claimed | ready (reached, take it) | locked. */
export function tierState(pass, tier) {
  if (pass?.claimed?.includes(tier)) return 'claimed';
  return tier <= (pass?.tier ?? 0) ? 'ready' : 'locked';
}

/** A tier's reward with its item looked up: { tier, coins, item | null }. */
export function rewardAt(seasonId, tier) {
  const r = passSeasonById(seasonId)?.rewards[tier - 1];
  return r ? { tier: r.tier, coins: r.coins, item: r.item ? itemById(r.item) : null } : null;
}

/** The tier the page opens on: the first one waiting to be claimed, else the next to reach. */
export function startTier(pass) {
  const ready = pass?.season ? passReady(pass.xp, pass.claimed) : [];
  return ready[0] ?? Math.min(PASS_TIERS, (pass?.tier ?? 0) + 1);
}

/** "Ends in 12 days" / "Ends in 5 h" / "Ends in 20 min". */
export function timeLeftText(ms, verb = 'Ends') {
  const left = Math.max(0, ms);
  const days = Math.floor(left / 86_400_000);
  if (days >= 2) return `${verb} in ${days} days`;
  const hours = Math.floor(left / 3_600_000);
  if (hours >= 1) return `${verb} in ${hours} h`;
  return `${verb} in ${Math.max(1, Math.ceil(left / 60_000))} min`;
}

/** How Pass XP is earned, in one line. */
export const EARN_TEXT = `Every match: +${PASS_XP.match} XP, +${PASS_XP.perCorrect} per right answer (up to ${PASS_XP.correctMax}), +${PASS_XP.top3} for the top 3, +${PASS_XP.win} more for a win.`;
