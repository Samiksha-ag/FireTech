// Training: read-only notes per CURRICULUM topic, one file per arena, loaded
// only when that arena is opened (a separate download per arena).
import { CURRICULUM, topicKeyOf } from '@firetech/shared/constants';

/** Each arena's notes file. A note is keyed by its topic tag (e.g. 'stack'). */
export const LESSON_FILES = Object.freeze({
  dsa: () => import('./lessons/dsa.js'),
  development: () => import('./lessons/development.js'),
  ai: () => import('./lessons/ai.js'),
  debugging: () => import('./lessons/debugging.js'),
  'system-design': () => import('./lessons/systemDesign.js'),
  cybersecurity: () => import('./lessons/cybersecurity.js'),
  'core-cs': () => import('./lessons/coreCs.js'),
});

export const hasLessons = (arena) => Boolean(LESSON_FILES[arena]);

/** An arena's chapters for the Training page: [{ key, title, level, topics }], in learning order. */
export function trainingChapters(arena) {
  return (CURRICULUM[arena] ?? []).map((c) => ({ key: topicKeyOf(c), title: c.title, level: c.level, topics: c.topics }));
}

/** The 'arena:topic' id a read topic is saved under. */
export const readId = (arena, topic) => `${arena}:${topic}`;

/** How many of a chapter's topics are read. */
export const chapterProgress = (arena, chapter, read) => chapter.topics.filter((t) => read.includes(readId(arena, t))).length;

const READ_KEY = 'firetech.training.read';

/** Topics you finished reading, as 'arena:topic' (this device only). */
export function loadRead(storage = globalThis.localStorage) {
  try {
    const list = JSON.parse(storage?.getItem(READ_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function markRead(arena, topic, storage = globalThis.localStorage) {
  const id = readId(arena, topic);
  const list = loadRead(storage);
  if (list.includes(id)) return list;
  const next = [...list, id];
  try {
    storage?.setItem(READ_KEY, JSON.stringify(next));
  } catch {
    // private mode: progress just isn't kept
  }
  return next;
}
