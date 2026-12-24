// What the ability picker says. Plain functions, so they are tested without a browser.
import { LOADOUT_SIZE, chaptersPassed } from '@firetech/shared/constants';

/** What the picker says about one ability in this arena. */
export function abilityHint(ability, chapters, arena, arenaName) {
  const left = ability.chapters - chaptersPassed(chapters, arena);
  if (left <= 0) return ability.blurb;
  return `Pass ${left} more ${left === 1 ? 'chapter' : 'chapters'} in practice${arena === 'mixed-tech' ? ' (any arena)' : ` in ${arenaName}`} to unlock.`;
}

/** The next loadout after tapping `id`: on or off, never more than two. */
export function toggleLoadout(loadout, id) {
  if (loadout.includes(id)) return loadout.filter((x) => x !== id);
  return [...loadout, id].slice(-LOADOUT_SIZE);
}
