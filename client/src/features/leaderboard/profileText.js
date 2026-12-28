// Pure helpers for the player profile card.
import { rankFor, PRESENCE, winMonthOf, victoryTier } from '@firetech/shared/constants';

/** Wins out of matches, as a whole percent (0 before the first match). */
export const winRate = (p) => (p?.matchesPlayed ? Math.round((p.wins / p.matchesPlayed) * 100) : 0);

/**
 * The badges along the top of a profile, most important first. Each is
 * { id, icon, label, hue }. Only earned ones show: a new player has just a rank.
 */
export function badgesOf(p) {
  if (!p) return [];
  const out = [{ id: 'rank', icon: '🏆', label: rankFor(p.rating).label, hue: '#ffb400' }];
  if (p.pass?.tier > 0) out.push({ id: 'pass', icon: '🎫', label: `S${p.pass.season} · Tier ${p.pass.tier}`, hue: '#ff7a1a' });
  if (p.mvps > 0) out.push({ id: 'mvp', icon: '★', label: `MVP ×${p.mvps}`, hue: '#ffd27a' });
  if (p.authored > 0) out.push({ id: 'author', icon: '✍', label: `Author · ${p.authored}`, hue: '#b06cff' });
  if (p.showdownBest >= 3) out.push({ id: 'showdown', icon: '⚡', label: `Showdown streak ${p.showdownBest}`, hue: '#14e0c8' });
  if (p.college) out.push({ id: 'college', icon: '🎓', label: p.college, hue: '#4ade80' });
  return out;
}

/** The six numbers on the stats grid: [label, value]. */
export function statsOf(p) {
  return [
    ['Matches', p.matchesPlayed ?? 0],
    ['Wins', p.wins ?? 0],
    ['Win rate', `${winRate(p)}%`],
    ['MVP', p.mvps ?? 0],
    ['Ranked', p.rankedMatches ?? 0],
    ['XP', p.xp ?? 0],
  ];
}

const STATUS = {
  [PRESENCE.ONLINE]: { label: 'Online', dot: 'bg-success', text: 'text-success' },
  [PRESENCE.IN_MATCH]: { label: 'In a match', dot: 'bg-warn', text: 'text-warn' },
  [PRESENCE.OFFLINE]: { label: 'Offline', dot: 'bg-muted/50', text: 'text-muted' },
};

/** A friend's online status for the card, or null for anyone who isn't a friend (it isn't shared). */
export function statusOf(friends, uid) {
  const f = friends?.friends?.find((x) => x.uid === uid);
  return f ? (STATUS[f.status] ?? STATUS[PRESENCE.OFFLINE]) : null;
}

/** Tapping 👍 (1) or 👎 (-1): the same one again takes the vote back. */
export const likeAfter = (mine, tapped) => (mine === tapped ? 0 : tapped);

/**
 * The Victory Badges on a profile's Gallery, newest first. This month always
 * leads: earned, or locked until the first win.
 */
export function galleryCrests(victories, now) {
  const month = winMonthOf(now);
  const list = (victories ?? []).map((v) => ({ ...v, tier: victoryTier(v.wins), locked: false }));
  return list[0]?.month === month ? list : [{ month, wins: 0, tier: null, locked: true }, ...list];
}
