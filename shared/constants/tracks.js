// Learning tracks: a goal ("crack placements", "become a web developer") turned
// into one ordered list of chapters across arenas, so a student who doesn't
// know where to start always has a next step.
//
// A step is a chapter of CURRICULUM. It is done when the player passes that
// chapter's practice (PRACTICE.PASS_RATIO of a full session), or when a
// placement test in that arena already got them past it. A step above their
// learning level is locked the same way the chapter is: play matches in that
// arena, or take its placement test. Tracks give no XP; they only point the way.
import { CURRICULUM, learningLevel } from './learning.js';

const steps = (arena, ...levels) => levels.map((level) => ({ arena, level }));

export const TRACKS = Object.freeze([
  {
    id: 'from-zero',
    name: 'Start from zero',
    goal: 'Never written code? How computers work, your first programs, your first web page and your first bug fixes.',
    steps: [
      ...steps('core-cs', 0, 2),
      ...steps('dsa', 0),
      ...steps('debugging', 0),
      ...steps('development', 0, 1),
      ...steps('debugging', 2),
      ...steps('dsa', 2),
      ...steps('core-cs', 5),
      ...steps('development', 2),
      ...steps('debugging', 6),
    ],
  },
  {
    id: 'placements',
    name: 'Crack campus placements',
    goal: 'The DSA patterns and CS fundamentals (OOP, networks, DBMS, OS) that coding rounds ask about, and the system design basics SDE interviews expect.',
    steps: [
      ...steps('dsa', 0, 2, 4, 6),
      ...steps('core-cs', 5),
      ...steps('dsa', 9, 12),
      ...steps('core-cs', 8, 12, 16),
      ...steps('dsa', 15, 18, 25),
      ...steps('core-cs', 25, 30, 35),
      ...steps('dsa', 35, 40, 45, 50),
      ...steps('system-design', 0, 5, 8, 12),
    ],
  },
  {
    id: 'web-dev',
    name: 'Become a web developer',
    goal: 'From HTML and JavaScript to Node, databases, auth, web security and shipping an app people can use.',
    steps: [
      ...steps('development', 0, 1, 2, 5),
      ...steps('core-cs', 8),
      ...steps('development', 10, 16, 22),
      ...steps('debugging', 0, 9),
      ...steps('development', 28, 34),
      ...steps('core-cs', 12),
      ...steps('system-design', 0, 5, 8),
      ...steps('cybersecurity', 0, 8, 16, 20),
      ...steps('development', 40, 50, 60, 70, 80),
    ],
  },
  {
    id: 'ai-ml',
    name: 'Get into AI and ML',
    goal: 'Python for data, statistics, classic ML, neural networks, then LLM apps, agents and ML systems.',
    steps: [
      ...steps('dsa', 0),
      ...steps('ai', 0, 1, 2, 4, 8, 12, 16, 22, 28, 34, 40, 50, 60, 70),
    ],
  },
  {
    id: 'debug-pro',
    name: 'Debug like a pro',
    goal: 'Read errors, find the bug, prove the fix: the skill every developer uses every day.',
    steps: [...steps('debugging', 0, 2, 4, 6, 9, 12, 16, 20, 25, 30, 35, 40, 45, 50, 60, 70)],
  },
]);

export const TRACK_IDS = Object.freeze(TRACKS.map((t) => t.id));

export const trackById = (id) => TRACKS.find((t) => t.id === id) ?? null;

/** The key a passed chapter is stored under. */
export const chapterKey = (arena, level) => `${arena}:${level}`;

/**
 * Where a player stands on a track.
 * @param {{ level: number, placements?: object, chapters?: string[] }} who  level is the real profile level
 * @returns {{ steps: { arena, level, title, state: 'done' | 'open' | 'locked', by: 'practice' | 'placement' | null, opensAt }[], done: number, next: object | null }}
 */
export function trackProgress(track, { level = 0, placements = {}, chapters = [] } = {}) {
  const passed = new Set(chapters);
  const out = track.steps.map((s) => {
    const chapter = CURRICULUM[s.arena].find((c) => c.level === s.level);
    const at = learningLevel(level, placements, s.arena);
    const placed = placements?.[s.arena]?.level ?? 0;
    const by = passed.has(chapterKey(s.arena, s.level)) ? 'practice' : placed > 0 && s.level <= placed ? 'placement' : null;
    return { arena: s.arena, level: s.level, title: chapter.title, state: by ? 'done' : s.level <= at ? 'open' : 'locked', by, opensAt: s.level };
  });
  return { steps: out, done: out.filter((s) => s.state === 'done').length, next: out.find((s) => s.state !== 'done') ?? null };
}
