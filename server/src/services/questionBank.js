// Live questions held in memory, loaded from content/questions/*.json.
// Until the database exists this is the question bank; afterwards the same
// files feed it through the import script, and this becomes a cache.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { ARENAS, DIFFICULTIES, LANGUAGES, LEARNING_TIERS, QUESTION_FORMATS, CURRICULUM, matchFormatFor, topicKeyOf, chapterByKey, inChapter, enoughQuestions } from '@firetech/shared/constants';

const ARENA_IDS = new Set(ARENAS.map((a) => a.id));
/**
 * Mixed Tech has no questions of its own: it plays the language-free questions
 * of every other arena (concepts, conversions, SQL), each keeping its own arena
 * and topic, so chapters still open by that arena's curriculum.
 */
export const MIXED_ARENA = 'mixed-tech';
const LANGUAGE_IDS = new Set(LANGUAGES.map((l) => l.id));
/** An arena offers a language once it has this many questions in it at every difficulty. */
export const LANGUAGE_MIN_PER_DIFFICULTY = 10;

export function validateQuestion(q, where = 'question') {
  const fail = (why) => {
    throw new TypeError(`${where} (${q?.id ?? 'no id'}): ${why}`);
  };
  if (typeof q?.id !== 'string' || !q.id) fail('missing id');
  if (!ARENA_IDS.has(q.arena)) fail(`unknown arena "${q.arena}"`);
  if (!DIFFICULTIES.includes(q.difficulty)) fail(`unknown difficulty "${q.difficulty}"`);
  if (!QUESTION_FORMATS.includes(q.format)) fail(`unknown format "${q.format}"`);
  if (q.language != null && !LANGUAGE_IDS.has(q.language)) fail(`unknown language "${q.language}"`);
  if (typeof q.prompt !== 'string' || !q.prompt.trim()) fail('missing prompt');
  if (!Array.isArray(q.options) || q.options.length < 2) fail('needs at least two options');
  const optionIds = new Set(q.options.map((o) => o.id));
  if (optionIds.size !== q.options.length) fail('duplicate option ids');
  if (q.options.some((o) => typeof o.text !== 'string' || !o.text)) fail('an option has no text');
  if (!optionIds.has(q.correctOptionId)) fail('correctOptionId is not one of the options');
}

export class QuestionBank {
  #byArena = new Map();
  /** Every question, retired ones too, so Battle Notes from old matches still resolve. */
  #byId = new Map();
  /** arena → topics(arena) (and `<arena>:mix` → counts), worked out once (every player gets it on connect); upsert clears it. */
  #topics = new Map();

  /** @param {object[]} questions */
  constructor(questions) {
    const seen = new Set();
    for (const q of questions) {
      validateQuestion(q);
      if (seen.has(q.id)) throw new TypeError(`Duplicate question id ${q.id}`);
      seen.add(q.id);
      const frozen = Object.freeze(structuredClone(q));
      this.#byId.set(q.id, frozen);
      if ((q.status ?? 'live') !== 'live') continue;
      if (!this.#byArena.has(q.arena)) this.#byArena.set(q.arena, []);
      this.#byArena.get(q.arena).push(frozen);
    }
    const mixed = [...this.#byArena].flatMap(([arena, qs]) => (arena === MIXED_ARENA ? qs : qs.filter((q) => q.language == null)));
    if (mixed.length) this.#byArena.set(MIXED_ARENA, mixed);
  }

  byId(id) {
    return this.#byId.get(id) ?? null;
  }

  /**
   * Adds a question while the server runs, or replaces one with the same id
   * (an accepted community question, or its author's credit taken off). It
   * joins its arena's pool and, being language-free, Mixed Tech's.
   */
  upsert(q) {
    validateQuestion(q);
    const frozen = Object.freeze(structuredClone(q));
    const old = this.#byId.get(q.id);
    this.#byId.set(q.id, frozen);
    this.#topics.clear();
    for (const arena of [q.arena, ...(q.language == null && q.arena !== MIXED_ARENA ? [MIXED_ARENA] : [])]) {
      const pool = (this.#byArena.get(arena) ?? []).filter((x) => x !== old);
      if ((q.status ?? 'live') === 'live') pool.push(frozen);
      this.#byArena.set(arena, pool);
    }
  }

  pool(arena) {
    return this.#byArena.get(arena) ?? [];
  }

  /** One chapter's live questions in an arena (a topic match), or [] when the arena has no such chapter. */
  topicPool(arena, key) {
    const chapter = chapterByKey(arena, key);
    return chapter ? this.pool(arena).filter((q) => inChapter(chapter, q)) : [];
  }

  /**
   * The chapters a topic match can be played on: enough questions for a full
   * match at Auto, in curriculum order, with how many questions each difficulty
   * has (the arena page greys out a level a topic is short of).
   * [{ key, title, level, counts: { easy, medium, hard } }]
   */
  topics(arena) {
    if (!this.#topics.has(arena)) {
      const list = (CURRICULUM[arena] ?? [])
        .map((c) => ({ key: topicKeyOf(c), title: c.title, level: c.level, counts: countByDifficulty(this.topicPool(arena, topicKeyOf(c))) }))
        .filter((t) => enoughQuestions(t.counts));
      this.#topics.set(arena, Object.freeze(list));
    }
    return this.#topics.get(arena);
  }

  /** Questions per difficulty for the mix (topic null) or one topic: { easy, medium, hard }. */
  counts(arena, topic = null) {
    if (topic) return this.topics(arena).find((t) => t.key === topic)?.counts ?? countByDifficulty([]);
    const key = `${arena}:mix`;
    if (!this.#topics.has(key)) this.#topics.set(key, Object.freeze(countByDifficulty(this.pool(arena))));
    return this.#topics.get(key);
  }

  /** True when every difficulty the ramp needs (a learning tier, or a plain difficulty) has at least one question. */
  supports(arena, formatKey) {
    const pool = this.pool(arena);
    return matchFormatFor(formatKey).bands.every((b) => pool.some((q) => q.difficulty === b.difficulty));
  }

  /**
   * Languages a player can pick in this arena, in catalogue order. Each one has
   * enough code questions at every difficulty; concept questions with no
   * language are mixed in for everyone.
   */
  languages(arena) {
    const pool = this.pool(arena);
    return LANGUAGES.map((l) => l.id).filter((lang) =>
      DIFFICULTIES.every((d) => pool.filter((q) => q.language === lang && q.difficulty === d).length >= LANGUAGE_MIN_PER_DIFFICULTY),
    );
  }

  /** Every arena with the learning tiers it can run and its languages, in catalogue order. */
  openArenas() {
    return ARENAS.map((a) => ({
      id: a.id,
      tiers: LEARNING_TIERS.filter((t) => this.supports(a.id, t.id)).map((t) => t.id),
      languages: this.languages(a.id),
      counts: this.counts(a.id),
      topics: this.topics(a.id),
    })).filter(
      (a) => a.tiers.length > 0,
    );
  }
}

function countByDifficulty(questions) {
  const counts = Object.fromEntries(DIFFICULTIES.map((d) => [d, 0]));
  for (const q of questions) if (q.difficulty in counts) counts[q.difficulty] += 1;
  return counts;
}

export async function loadQuestionBank(dir) {
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json')).sort();
  const questions = [];
  for (const file of files) {
    const parsed = JSON.parse(await readFile(path.join(dir, file), 'utf8'));
    if (!Array.isArray(parsed)) throw new TypeError(`${file} must contain an array of questions`);
    questions.push(...parsed);
  }
  return new QuestionBank(questions);
}
