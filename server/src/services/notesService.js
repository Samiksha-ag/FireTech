// Saved Battle Notes: every question you answered in past matches, with the
// answer and why. Nothing extra is stored: match history already keeps each
// player's answer per round, and the question bank has the text, options and
// explanation, so a page is rebuilt on request.
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { NOTES_PAGE_MATCHES, NOTES_LIMIT, SKILLS_MATCHES, topicOf } from '@firetech/shared/constants';
import { createTokenBucket } from '../lib/rateLimit.js';
import { pendingMistakes } from './persistence.js';

const MAX_TRACKED = 10_000;

export class NotesService {
  /** uid → token bucket */
  #buckets = new Map();

  constructor({ persistence, questionBank, out, clock, profiles = null }) {
    Object.assign(this, { persistence, questionBank, out, clock, profiles });
  }

  /** One page, newest first. `before` is the endedAt of the oldest match the client already has. */
  async page(uid, { before } = {}) {
    if (!this.#take(uid)) return ERR.RATE_LIMITED;

    const rows = this.persistence.answersOf ? await this.persistence.answersOf(uid, { before: before ?? Infinity, limit: NOTES_PAGE_MATCHES + 1 }) : [];
    const more = rows.length > NOTES_PAGE_MATCHES;
    const matches = rows
      .slice(0, NOTES_PAGE_MATCHES)
      .map((m) => ({ matchId: m.matchId, arena: m.arena, mode: m.mode, endedAt: m.endedAt, notes: m.answers.map((a) => this.#note(a)).filter(Boolean) }))
      .filter((m) => m.notes.length);
    const oldest = rows.slice(0, NOTES_PAGE_MATCHES).at(-1)?.endedAt ?? null;
    // `from` echoes the request (null: the first page), `next` is the cursor for the older page, if any.
    this.out.toUser(uid, S.NOTES, { matches, from: before ?? null, next: more ? oldest : null });
    return null;
  }

  /**
   * The skill map: right and total answers per topic, per arena, over the last
   * SKILLS_MATCHES matches. Same source as the notes, so nothing extra is stored.
   * Answers count under the question's own arena, so a Mixed Tech match adds to
   * DSA, Core CS and the rest.
   * Shares the notes rate limit: both read match history.
   */
  async skills(uid) {
    if (!this.#take(uid)) return ERR.RATE_LIMITED;
    const rows = this.persistence.answersOf ? await this.persistence.answersOf(uid, { before: Infinity, limit: SKILLS_MATCHES }) : [];
    const byArena = new Map();
    for (const m of rows) {
      for (const a of m.answers) {
        const q = this.questionBank.byId(a.questionId);
        const topic = q && topicOf(q);
        if (!topic) continue;
        if (!byArena.has(q.arena)) byArena.set(q.arena, new Map());
        const topics = byArena.get(q.arena);
        const t = topics.get(topic) ?? { topic, right: 0, total: 0 };
        t.total += 1;
        if (a.correct) t.right += 1;
        topics.set(topic, t);
      }
    }
    // Open mistakes per arena, for the "Retry my mistakes" buttons.
    const mistakes = {};
    for (const m of pendingMistakes(rows, this.profiles?.get(uid)?.fixed)) {
      const q = this.questionBank.byId(m.questionId);
      if (q) mistakes[q.arena] = (mistakes[q.arena] ?? 0) + 1;
    }
    const arenas = [...byArena].map(([arena, topics]) => ({ arena, topics: [...topics.values()], mistakes: mistakes[arena] ?? 0 }));
    this.out.toUser(uid, S.SKILLS, { matches: rows.length, arenas });
    return null;
  }

  #take(uid) {
    const now = this.clock.now();
    if (this.#buckets.size > MAX_TRACKED) this.#buckets.clear();
    if (!this.#buckets.has(uid)) this.#buckets.set(uid, createTokenBucket(NOTES_LIMIT, now));
    return this.#buckets.get(uid).take(now);
  }

  /** The same shape the result screen builds live, so one component shows both. */
  #note(a) {
    const q = this.questionBank.byId(a.questionId);
    if (!q) return null; // a question removed from the bank since
    return {
      roundIndex: a.roundIndex,
      difficulty: a.difficulty ?? q.difficulty,
      question: {
        format: q.format ?? 'mcq',
        prompt: q.prompt,
        codeBlock: q.codeBlock ?? null,
        language: q.language ?? null,
        codeLabel: q.codeLabel ?? null,
        options: q.options.map((o) => ({ id: o.id, text: o.text })),
      },
      picked: a.optionId ?? null,
      correctOptionId: q.correctOptionId,
      correct: Boolean(a.correct),
      explanation: q.explanation ?? null,
      topic: topicOf(q),
      author: q.author?.username ?? null, // a community question: who wrote it
    };
  }
}
