export const MODES = Object.freeze({ SOLO: 'solo', DUO: 'duo', SQUAD: 'squad' });

/**
 * Players per team. Solo is every player for themselves (a party there still
 * plays as rivals); in Duo and Squad the 8-player lobby is split into teams,
 * a party always stays together, and solo players get random teammates.
 */
// 'war' is a College War (shared/constants/war.js): five a side, started by the server, never queued for.
export const TEAM_SIZES = Object.freeze({ [MODES.SOLO]: 1, [MODES.DUO]: 2, [MODES.SQUAD]: 4, war: 5 });
export const teamSizeFor = (mode) => TEAM_SIZES[mode] ?? null;
/** Ranked play is solo only: a team's result says little about one player's rating. */
export const RANKED_MODES = Object.freeze([MODES.SOLO]);

export const DIFFICULTIES = Object.freeze(['easy', 'medium', 'hard']);

/** `phase` is the roadmap phase in which the arena opens. */
export const ARENAS = Object.freeze([
  { id: 'dsa', name: 'DSA Arena', phase: 1 },
  { id: 'core-cs', name: 'Core CS Arena', phase: 1 },
  { id: 'development', name: 'Development Arena', phase: 2 },
  { id: 'debugging', name: 'Debugging Arena', phase: 2 },
  { id: 'ai', name: 'AI Arena', phase: 3 },
  { id: 'system-design', name: 'System Design Arena', phase: 3 },
  { id: 'cybersecurity', name: 'Cybersecurity Arena', phase: 4 },
  { id: 'mixed-tech', name: 'Mixed Tech Arena', phase: 4 },
]);

/**
 * Programming languages a code question can be written in. An arena offers a
 * language picker once its question bank has enough of that language (see
 * QuestionBank.languages); language-free questions (concept MCQs) go to everyone.
 */
export const LANGUAGES = Object.freeze([
  { id: 'python', name: 'Python' },
  { id: 'javascript', name: 'JavaScript' },
  { id: 'cpp', name: 'C++' },
  { id: 'java', name: 'Java' },
]);

export function languageName(id) {
  return LANGUAGES.find((l) => l.id === id)?.name ?? id;
}

export const QUESTION_FORMATS = Object.freeze([
  'mcq',
  'output-prediction',
  'debugging',
  'rapid-fire',
  'code-completion',
  'puzzle',
  'team-challenge',
]);

/**
 * Playable characters. Cosmetic only — no abilities, no stat changes — so a
 * character can never decide a ranked match. Four are open from level 0, later ones unlock by level;
 * the coin shop (Phase 4) adds outfits on top.
 * `gear` selects the portrait silhouette; colours drive the neon rim and visor.
 */
export const CHARACTERS = Object.freeze([
  { id: 'kernel', name: 'Kernel', title: 'The root process', unlockLevel: 0, gear: 'helmet', glyph: '{ }', primary: '#22d3ee', secondary: '#0e7490' },
  { id: 'cipher', name: 'Cipher', title: 'No lock stays shut', unlockLevel: 0, gear: 'hood', glyph: '#', primary: '#a3e635', secondary: '#3f6212' },
  { id: 'pixel', name: 'Pixel', title: 'Frontend sharpshooter', unlockLevel: 0, gear: 'headset', glyph: '</>', primary: '#f472b6', secondary: '#9d174d' },
  { id: 'vector', name: 'Vector', title: 'Always takes the shortest path', unlockLevel: 0, gear: 'cap', glyph: '→', primary: '#fb923c', secondary: '#9a3412' },
  { id: 'lambda', name: 'Lambda', title: 'Pure function, zero side effects', unlockLevel: 5, gear: 'visor', glyph: 'λ', primary: '#a78bfa', secondary: '#5b21b6' },
  { id: 'glitch', name: 'Glitch', title: 'Found the bug before you did', unlockLevel: 20, gear: 'mohawk', glyph: '!?', primary: '#f43f5e', secondary: '#9f1239' },
  { id: 'quanta', name: 'Quanta', title: 'Right and wrong until observed', unlockLevel: 40, gear: 'halo', glyph: 'ψ', primary: '#38bdf8', secondary: '#075985' },
  { id: 'nibble', name: 'Nibble', title: 'Four bits of pure chaos', unlockLevel: 60, gear: 'antenna', glyph: '01', primary: '#facc15', secondary: '#854d0e' },
  // Prestige: the long road's last rewards. Same cosmetic-only rule as the rest.
  { id: 'overclock', name: 'Overclock', title: 'Runs past every limit', unlockLevel: 80, gear: 'visor', glyph: '⚡', primary: '#34d399', secondary: '#065f46' },
  { id: 'singularity', name: 'Singularity', title: 'Level 100. Nothing left to prove', unlockLevel: 100, gear: 'helmet', glyph: '∞', primary: '#fde68a', secondary: '#7c2d12' },
]);

export const DEFAULT_CHARACTER_ID = 'kernel';

export function characterById(id) {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS.find((c) => c.id === DEFAULT_CHARACTER_ID);
}
