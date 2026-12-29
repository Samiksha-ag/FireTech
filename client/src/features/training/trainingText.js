// Training: read-only lessons per CURRICULUM chapter, one arena file each,
// loaded only when that arena is opened (a separate download per arena).
import { CURRICULUM, topicKeyOf } from '@firetech/shared/constants';

/** Arenas whose lessons are written so far → their lesson file. The rest show "coming soon". */
export const LESSON_FILES = Object.freeze({
  dsa: () => import('./lessons/dsa.js'),
});

export const hasLessons = (arena) => Boolean(LESSON_FILES[arena]);

/** An arena's chapters for the Training page: [{ key, title, level, topics }], in learning order. */
export function trainingChapters(arena) {
  return (CURRICULUM[arena] ?? []).map((c) => ({ key: topicKeyOf(c), title: c.title, level: c.level, topics: c.topics }));
}

const READ_KEY = 'firetech.training.read';

/** Chapters you finished reading, as 'arena:key' (this device only). */
export function loadRead(storage = globalThis.localStorage) {
  try {
    const list = JSON.parse(storage?.getItem(READ_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function markRead(arena, key, storage = globalThis.localStorage) {
  const id = `${arena}:${key}`;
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
