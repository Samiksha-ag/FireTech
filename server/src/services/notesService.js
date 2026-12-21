// Saved Battle Notes: every question you answered in past matches, with the
// answer and why. Nothing extra is stored: match history already keeps each
// player's answer per round, and the question bank has the text, options and
// explanation, so a page is rebuilt on request.
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { NOTES_PAGE_MATCHES, NOTES_LIMIT, topicOf } from '@firetech/shared/constants';
import { createTokenBucket } from '../lib/rateLimit.js';

const MAX_TRACKED = 10_000;

export class NotesService {
  /** uid → token bucket */
  #buckets = new Map();

  constructor({ persistence, questionBank, out, clock }) {
    Object.assign(this, { persistence, questionBank, out, clock });
  }

  /** One page, newest first. `before` is the endedAt of the oldest match the client already has. */
  async page(uid, { before } = {}) {
    const now = this.clock.now();
    if (this.#buckets.size > MAX_TRACKED) this.#buckets.clear();
    if (!this.#buckets.has(uid)) this.#buckets.set(uid, createTokenBucket(NOTES_LIMIT, now));
    if (!this.#buckets.get(uid).take(now)) return ERR.RATE_LIMITED;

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
    };
  }
}
