export const MODES = Object.freeze({ SOLO: 'solo', DUO: 'duo', SQUAD: 'squad' });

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

export const QUESTION_FORMATS = Object.freeze([
  'mcq',
  'output-prediction',
  'debugging',
  'rapid-fire',
  'code-completion',
  'puzzle',
  'team-challenge',
]);
