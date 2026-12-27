// Pure helpers for the Missions page and the lobby badge.
import { missionById } from '@firetech/shared/constants';

const ICONS = { match: '🎮', win: '🏆', top3: '🥉', correct: '✅', team: '👥', friend: '🤝', arenas: '🗺', practice: '📚', ranked: '⚔' };

export const missionIcon = (id) => ICONS[missionById(id)?.counts] ?? '🎯';

/** How many rewards are waiting: finished missions, the bonus chest and today's login reward. */
export function claimableCount(missions) {
  if (!missions) return 0;
  const done = missions.missions.filter((m) => !m.claimed && m.progress >= m.goal).length;
  return done + (missions.bonus?.ready ? 1 : 0) + (missions.login && !missions.login.claimedToday ? 1 : 0);
}

/** "Resets in 5h 12m" (or "in 12m" in the last hour). */
export function resetText(ms) {
  const mins = Math.max(0, Math.ceil(ms / 60_000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `Resets in ${h}h ${m}m` : `Resets in ${m}m`;
}

/**
 * The 7 calendar tiles: each day's coins and whether it is claimed, today's, or later.
 * @param {{ streak: number, claimedToday: boolean, rewards: number[] }} login
 */
export function calendarTiles(login) {
  const done = login.claimedToday ? login.streak : login.streak - 1;
  return login.rewards.map((coins, i) => ({ day: i + 1, coins, state: i < done ? 'claimed' : i === done && !login.claimedToday ? 'today' : 'later' }));
}
