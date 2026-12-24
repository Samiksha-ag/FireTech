// What a Proof-of-Skill card says. Plain functions, so they are tested without a browser.
import { ARENAS, SKILL_CARD } from '@firetech/shared/constants';

export const arenaName = (id) => ARENAS.find((a) => a.id === id)?.name.replace(' Arena', '') ?? id;

/** "DSA · 78% accuracy · 140 matches · 12 wins", or how many more it needs. */
export function arenaLine(a) {
  if (!a.enough) {
    const left = SKILL_CARD.MIN_ARENA_MATCHES - a.matches;
    return `${arenaName(a.arena)} · ${left} more ranked ${left === 1 ? 'match' : 'matches'} to show`;
  }
  return `${arenaName(a.arena)} · ${a.accuracy ?? 0}% accuracy · ${a.matches} matches · ${a.wins} ${a.wins === 1 ? 'win' : 'wins'}`;
}

/** Why a reader can trust the numbers, in one line. */
export function trustLine(stats) {
  const base = `${stats.counted} ranked ${stats.counted === 1 ? 'match' : 'matches'} against ${stats.opponents} different ${stats.opponents === 1 ? 'player' : 'players'}, never bots`;
  if (!stats.notCounted) return base;
  return `${base}. ${stats.notCounted} more left out: the same opponent over and over in a day.`;
}

/** The public link of a card. */
export const cardUrl = (origin, id) => `${String(origin).replace(/\/+$/, '')}/card/${id}`;

/** The card id in a /card/<id> path, or null. */
export function cardIdFromPath(path) {
  const m = /^\/card\/([^/]+)\/?$/.exec(path ?? '');
  return m && SKILL_CARD.ID_PATTERN.test(m[1]) ? m[1] : null;
}

/** What to paste on LinkedIn or a resume. */
export function shareText(stats, url) {
  const best = stats.arenas.find((a) => a.enough);
  const lead = best ? `${arenaName(best.arena)}: ${best.accuracy ?? 0}% accuracy over ${best.matches} ranked matches` : `${stats.counted} ranked matches`;
  return `FireTech ${stats.rank} · ${lead}. Verified Proof-of-Skill card: ${url}`;
}
