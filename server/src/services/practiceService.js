// Practice: learn without the pressure of a match. Two kinds of session:
//   - chapter:  questions from one chapter already open to the player, at the
//               difficulties their tier plays, easiest first;
//   - mistakes: questions they got wrong in recent matches and haven't got
//               right since ("Retry my mistakes").
// No timer, no XP, coins or rank. Each answer is revealed with its explanation
// before the next question. A question answered right here leaves the mistakes
// list (ProfileStore.addFixed). Finishing a chapter session with at least
// PRACTICE.PASS_RATIO right passes the chapter, which is what learning tracks
// count (ProfileStore.addChapter). The answer key stays on the server.
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { PRACTICE, PRACTICE_LIMIT, SKILLS_MATCHES, CURRICULUM, learningLevel, tierForLevel, topicOf, chapterKey } from '@firetech/shared/constants';
import { pendingMistakes } from './persistence.js';
import { createTokenBucket } from '../lib/rateLimit.js';
import { shuffle } from '../game/random.js';

const ORDER = { easy: 0, medium: 1, hard: 2 };
const MAX_TRACKED = 10_000;

export class PracticeService {
  /** uid → session */
  #sessions = new Map();
  #buckets = new Map();

  constructor({ questionBank, profiles, persistence, matches, out, clock, rng, busy = () => null, onFinished = () => {}, log = null }) {
    Object.assign(this, { questionBank, profiles, persistence, matches, out, clock, rng, busy, onFinished, log });
  }

  inPractice(uid) {
    return this.#sessions.has(uid);
  }

  connected(uid) {
    const s = this.#sessions.get(uid);
    if (!s) return;
    if (s.state === 'question') this.#sendStep(uid, s);
    else this.out.toUser(uid, S.PRACTICE_REVEAL, s.lastReveal);
  }

  async start(uid, data) {
    const profile = this.profiles.get(uid);
    if (!profile) return ERR.INTERNAL;
    if (this.#sessions.has(uid)) return ERR.IN_PRACTICE;
    if (this.matches.matchIdFor(uid)) return ERR.ALREADY_IN_MATCH;
    if (this.matches.isQueued(uid)) return ERR.ALREADY_QUEUED;
    const busy = this.busy(uid); // a placement test or a cup
    if (busy) return busy;
    if (!this.#take(uid)) return ERR.RATE_LIMITED;

    let session;
    if (data.kind === 'chapter') {
      const chapter = (CURRICULUM[data.arena] ?? []).find((c) => c.level === data.chapter);
      if (!chapter) return ERR.INVALID_PAYLOAD;
      const level = learningLevel(profile.level, profile.placements, data.arena);
      if (chapter.level > level) return ERR.CHAPTER_LOCKED;
      const language = data.language && this.questionBank.languages(data.arena).includes(data.language) ? data.language : null;
      const difficulties = new Set(tierForLevel(level).ladder);
      const fits = this.questionBank
        .pool(data.arena)
        .filter((q) => chapter.topics.includes(topicOf(q)) && (q.language == null || q.language === language));
      const atTier = fits.filter((q) => difficulties.has(q.difficulty));
      const picked = shuffle(atTier.length >= PRACTICE.SIZE ? atTier : fits, this.rng)
        .slice(0, PRACTICE.SIZE)
        .sort((a, b) => ORDER[a.difficulty] - ORDER[b.difficulty]);
      if (!picked.length) return ERR.NOTHING_TO_PRACTISE;
      session = { kind: 'chapter', arena: data.arena, chapter: chapter.level, title: chapter.title, questions: picked };
    } else {
      const rows = this.persistence.answersOf ? await this.persistence.answersOf(uid, { before: Infinity, limit: SKILLS_MATCHES }) : [];
      if (this.#sessions.has(uid)) return ERR.IN_PRACTICE; // another tab started one while history loaded
      const open = pendingMistakes(rows, this.profiles.get(uid)?.fixed)
        .map((m) => this.questionBank.byId(m.questionId))
        .filter((q) => q && (q.status ?? 'live') === 'live' && (!data.arena || q.arena === data.arena)); // the question's own arena
      if (!open.length) return ERR.NO_MISTAKES;
      session = { kind: 'mistakes', arena: data.arena ?? null, title: 'Retry my mistakes', questions: open.slice(0, PRACTICE.SIZE) };
    }

    Object.assign(session, { index: 0, right: 0, missed: [], state: 'question', lastActive: this.clock.now(), lastReveal: null });
    this.#sessions.set(uid, session);
    this.#sendStep(uid, session);
    return null;
  }

  answer(uid, { step, optionId }) {
    const s = this.#sessions.get(uid);
    if (!s) return ERR.NOT_IN_PRACTICE;
    if (s.state !== 'question' || step !== s.index) return ERR.WRONG_PHASE;
    const q = s.questions[s.index];
    const correct = optionId != null && optionId === q.correctOptionId;
    if (correct) {
      s.right += 1;
      this.profiles.addFixed(uid, [q.id], PRACTICE.FIXED_KEEP);
    } else if (topicOf(q)) s.missed.push(topicOf(q));
    const done = s.index === s.questions.length - 1;
    s.state = 'reveal';
    s.lastActive = this.clock.now();
    s.lastReveal = { step: s.index, picked: optionId ?? null, correct, correctOptionId: q.correctOptionId, explanation: q.explanation ?? null, topic: topicOf(q), right: s.right, done };
    this.out.toUser(uid, S.PRACTICE_REVEAL, s.lastReveal);
    if (done) this.#finish(uid);
    return null;
  }

  next(uid) {
    const s = this.#sessions.get(uid);
    if (!s) return ERR.NOT_IN_PRACTICE;
    if (s.state !== 'reveal') return ERR.WRONG_PHASE;
    s.index += 1;
    s.state = 'question';
    s.lastActive = this.clock.now();
    this.#sendStep(uid, s);
    return null;
  }

  quit(uid) {
    if (!this.#sessions.has(uid)) return ERR.NOT_IN_PRACTICE;
    this.#finish(uid);
    return null;
  }

  disconnected(uid) {
    this.#sessions.delete(uid);
  }

  /** The Knowledge Abilities to bring to casual matches (up to two). Saved to the account; locked ones simply stay home. */
  setLoadout(uid, abilities) {
    if (!this.profiles.get(uid)) return ERR.INTERNAL;
    this.profiles.setLoadout(uid, abilities);
    this.out.toUser(uid, S.PROFILE_UPDATE, this.profiles.view(uid));
    return null;
  }

  /** Follow a learning track, or none. Saved to the account, so every device shows it. */
  chooseTrack(uid, track) {
    if (!this.profiles.get(uid)) return ERR.INTERNAL;
    this.profiles.setTrack(uid, track);
    this.out.toUser(uid, S.PROFILE_UPDATE, this.profiles.view(uid));
    return null;
  }

  /** Idle sessions close; a session never runs beside a match. */
  tick() {
    const now = this.clock.now();
    for (const [uid, s] of [...this.#sessions]) {
      if (this.matches.matchIdFor(uid) || now - s.lastActive > PRACTICE.IDLE_MS) this.#finish(uid);
    }
  }

  // ----------------------------------------------------------- internals

  #take(uid) {
    const now = this.clock.now();
    if (this.#buckets.size > MAX_TRACKED) this.#buckets.clear();
    if (!this.#buckets.has(uid)) this.#buckets.set(uid, createTokenBucket(PRACTICE_LIMIT, now));
    return this.#buckets.get(uid).take(now);
  }

  #sendStep(uid, s) {
    const q = s.questions[s.index];
    this.out.toUser(uid, S.PRACTICE_STEP, {
      kind: s.kind,
      arena: s.arena ?? q.arena,
      title: s.title,
      step: s.index,
      steps: s.questions.length,
      right: s.right,
      question: {
        arena: q.arena,
        format: q.format ?? 'mcq',
        difficulty: q.difficulty,
        prompt: q.prompt,
        codeBlock: q.codeBlock ?? null,
        language: q.language ?? null,
        codeLabel: q.codeLabel ?? null,
        options: q.options.map((o) => ({ id: o.id, text: o.text })),
      },
    });
  }

  #finish(uid) {
    const s = this.#sessions.get(uid);
    this.#sessions.delete(uid);
    const answered = s.state === 'reveal' ? s.index + 1 : s.index;
    // Only a whole session counts: quitting after three right answers passes nothing.
    const passed = s.kind === 'chapter' && answered === s.questions.length && s.right >= Math.ceil(PRACTICE.PASS_RATIO * answered);
    this.out.toUser(uid, S.PRACTICE_DONE, { kind: s.kind, arena: s.arena, title: s.title, chapter: s.chapter ?? null, right: s.right, total: answered, missed: [...new Set(s.missed)], passed });
    if (passed && this.profiles.addChapter(uid, chapterKey(s.arena, s.chapter))) this.out.toUser(uid, S.PROFILE_UPDATE, this.profiles.view(uid));
    if (answered === s.questions.length) this.onFinished(uid); // a whole session: the practice mission
  }
}
