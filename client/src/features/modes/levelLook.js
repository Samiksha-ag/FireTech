import { enoughQuestions } from '@firetech/shared/constants';

// The question level picked on an arena page: Auto (the player's own ramp, easy
// to hard as the match goes) or every round at one difficulty.
export const LEVEL_LOOK = Object.freeze([
  { id: null, name: 'Auto', hue: '#14e0c8', blurb: 'Follows your level: easy first, harder as the match goes' },
  { id: 'easy', name: 'Easy', hue: '#4ade80', blurb: 'Every question easy' },
  { id: 'medium', name: 'Medium', hue: '#ffb400', blurb: 'Every question medium' },
  { id: 'hard', name: 'Hard', hue: '#ff5a1f', blurb: 'Every question hard, with more time to think' },
]);

export const levelLook = (id) => LEVEL_LOOK.find((l) => l.id === (id ?? null)) ?? LEVEL_LOOK[0];

/** What a player picked for an arena, in a few words: "Mix · Auto", "Sorting and recursion · Hard". */
export function pickText(topic, level) {
  return `${topic ? topic.title : 'Mix'} · ${levelLook(level).name}`;
}

/** Whether a topic (null: the mix, with the arena's counts) can be played at a level. */
export function canPlay(counts, level) {
  return enoughQuestions(counts, level ?? null);
}
