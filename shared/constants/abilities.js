// Knowledge Abilities: what you study becomes your power. Passing chapters in
// practice unlocks abilities for that arena; a player picks up to two (their
// loadout, saved to the account) and each can be used once a match, before
// answering a round. Casual Solo, Duo and Squad only: never in Ranked, the
// Daily Showdown, College Wars or cups, so rating and boards stay fair. They
// can never be bought.
import { CURRICULUM } from './learning.js';

export const ABILITIES = Object.freeze([
  { id: 'scan', name: 'Scan', icon: '🔍', chapters: 1, blurb: 'Removes two wrong options this round.' },
  { id: 'shield', name: 'Shield', icon: '🛡', chapters: 2, blurb: 'A wrong answer this round costs no HP, and keeps your streak.' },
  { id: 'overclock', name: 'Overclock', icon: '⚡', chapters: 3, blurb: 'Double points for a right answer this round.' },
]);

export const ABILITY_IDS = Object.freeze(ABILITIES.map((a) => a.id));
export const LOADOUT_SIZE = 2;
/** Modes where abilities work, in casual matches only. */
export const ABILITY_MODES = Object.freeze(['solo', 'duo', 'squad']);

export const abilityById = (id) => ABILITIES.find((a) => a.id === id) ?? null;

/** Chapters passed in practice that count for `arena`: its own, or every arena's for Mixed Tech (which has no chapters). */
export function chaptersPassed(chapters = [], arena) {
  const keys = [...new Set(chapters)];
  if (!CURRICULUM[arena]) return keys.length;
  return keys.filter((k) => k.startsWith(`${arena}:`)).length;
}

/** The abilities `chapters` (practice passes, 'arena:level') unlock in `arena`. */
export function unlockedAbilities(chapters, arena) {
  const n = chaptersPassed(chapters, arena);
  return ABILITIES.filter((a) => n >= a.chapters).map((a) => a.id);
}

/** Whether a match allows abilities at all. */
export const abilitiesAllowed = ({ mode, ranked, showdown = null, war = null, cup = null }) => ABILITY_MODES.includes(mode) && !ranked && !showdown && !war && !cup;

/** Of the options (in the order the player sees them), the wrong ones Scan removes: two, always leaving two on screen. */
export function scanRemoves(optionIds, correctOptionId) {
  const wrong = optionIds.filter((id) => id !== correctOptionId);
  return wrong.slice(0, Math.max(0, Math.min(2, optionIds.length - 2)));
}
