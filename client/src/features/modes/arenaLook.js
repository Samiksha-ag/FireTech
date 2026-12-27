import { MODES } from '@firetech/shared/constants';

// Each arena has its own colours, art and a character on its card, so the
// modes screen reads like a game's map select, not a form.
export const ARENA_LOOK = Object.freeze({
  dsa: { icon: '⟨/⟩', skills: 'Arrays · stacks · graphs · DP', from: '#0e7490', to: '#1e1b4b', hue: '#22d3ee', mascot: 'kernel' },
  'core-cs': { icon: '⚙', skills: 'OS · DBMS · networks · OOP', from: '#5b21b6', to: '#1e1033', hue: '#a78bfa', mascot: 'lambda' },
  development: { icon: '⌘', skills: 'HTML/CSS · JS · React · Node', from: '#15803d', to: '#0f1f17', hue: '#4ade80', mascot: 'cipher', fresh: true },
  debugging: { icon: '🐞', skills: 'Errors · off-by-one · exceptions', from: '#be123c', to: '#2a0a14', hue: '#fb7185', mascot: 'glitch', fresh: true },
  ai: { icon: '✦', skills: 'Python data · ML · LLMs · RAG', from: '#be185d', to: '#2a0b22', hue: '#f472b6', mascot: 'pixel', fresh: true },
  'system-design': { icon: '⛁', skills: 'Caching · queues · scaling', from: '#c2410c', to: '#2a1206', hue: '#fb923c', mascot: 'vector', fresh: true },
  cybersecurity: { icon: '⛨', skills: 'Phishing · auth · XSS · crypto', from: '#047857', to: '#061f19', hue: '#34d399', mascot: 'overclock', fresh: true },
  'mixed-tech': { icon: '✱', skills: 'A bit of every arena', from: '#a16207', to: '#241605', hue: '#facc15', mascot: 'nibble', fresh: true },
});

const FALLBACK = { icon: '•', skills: '', from: '#34302c', to: '#17171c', hue: '#a8a29a', mascot: 'kernel' };

export const arenaLook = (id) => ARENA_LOOK[id] ?? FALLBACK;

export const MODE_LOOK = Object.freeze([
  { id: MODES.SOLO, name: 'Solo', blurb: 'Every player for themselves', hue: '#ffb400', icon: '👤' },
  { id: MODES.DUO, name: 'Duo', blurb: '4 teams of 2', hue: '#14e0c8', icon: '👥' },
  { id: MODES.SQUAD, name: 'Squad', blurb: '2 teams of 4', hue: '#b06cff', icon: '🛡' },
]);

export const modeLook = (id) => MODE_LOOK.find((m) => m.id === id) ?? MODE_LOOK[0];
