// Placement tests. A student who already knows an arena's basics climbs its
// chapters instead of grinding through them: each correct answer passes one
// chapter, two misses end the test, and the highest chapter passed opens
// everything up to it in that arena (see PLACEMENT in shared/constants).
//
// The server holds the answer key and the clock: a step's question goes out
// without its answer, an answer after the deadline counts as a miss, and the
// reveal (right option and explanation) comes only after the answer is in.
// Tests live in memory; a player's last tab closing ends theirs, keeping what
// they passed. No XP, coins or rating change, so there is nothing to farm.
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { PLACEMENT, placementLadder, learningLevel, tierForLevel, topicOf } from '@firetech/shared/constants';

export class PlacementService {
  /** uid → test */
  #tests = new Map();

  constructor({ questionBank, profiles, matches, out, clock, rng, inCup = () => false, inPractice = () => false, log = null }) {
    Object.assign(this, { questionBank, profiles, matches, out, clock, rng, inCup, inPractice, log });
  }

  inPlacement(uid) {
    return this.#tests.has(uid);
  }

  /** Another tab, or a reload while the server still holds the test: show where it is. */
  connected(uid) {
    const t = this.#tests.get(uid);
    if (!t) return;
    if (t.state === 'question') this.#sendStep(uid, t);
    else this.out.toUser(uid, S.PLACEMENT_REVEAL, t.lastReveal);
  }

  start(uid, { arena, language = null }) {
    const now = this.clock.now();
    const profile = this.profiles.get(uid);
    if (!profile) return ERR.INTERNAL;
    if (this.#tests.has(uid)) return ERR.IN_PLACEMENT;
    if (this.matches.matchIdFor(uid)) return ERR.ALREADY_IN_MATCH;
    if (this.matches.isQueued(uid)) return ERR.ALREADY_QUEUED;
    if (this.inCup(uid)) return ERR.IN_CUP;
    if (this.inPractice(uid)) return ERR.IN_PRACTICE;
    if (language && !this.questionBank.languages(arena).includes(language)) return ERR.LANGUAGE_UNAVAILABLE;
    const last = profile.placements?.[arena];
    if (last && now - last.at < PLACEMENT.RETAKE_MS) return ERR.PLACEMENT_COOLDOWN;

    const from = learningLevel(profile.level, profile.placements, arena);
    const steps = this.#steps(arena, language, from);
    if (!this.questionBank.pool(arena).length) return ERR.ARENA_UNAVAILABLE;
    if (!steps.length) return ERR.NOTHING_TO_PLACE;

    const test = { arena, from, steps, index: 0, strikes: 0, passed: null, state: 'question', deadline: 0, lastActive: now, lastReveal: null };
    this.#tests.set(uid, test);
    this.#ask(uid, test, now);
    return null;
  }

  answer(uid, { step, optionId }) {
    const t = this.#tests.get(uid);
    if (!t) return ERR.NOT_IN_PLACEMENT;
    if (t.state !== 'question' || step !== t.index) return ERR.WRONG_PHASE;
    const late = this.clock.now() > t.deadline + PLACEMENT.GRACE_MS;
    this.#grade(uid, t, late ? null : optionId);
    return null;
  }

  next(uid) {
    const t = this.#tests.get(uid);
    if (!t) return ERR.NOT_IN_PLACEMENT;
    if (t.state !== 'reveal') return ERR.WRONG_PHASE;
    t.index += 1;
    this.#ask(uid, t, this.clock.now());
    return null;
  }

  quit(uid) {
    if (!this.#tests.has(uid)) return ERR.NOT_IN_PLACEMENT;
    this.#finish(uid);
    return null;
  }

  /** The player's last tab closed. */
  disconnected(uid) {
    if (this.#tests.has(uid)) this.#finish(uid);
  }

  /** Unanswered steps time out; abandoned tests close; a test never runs beside a match. */
  tick() {
    const now = this.clock.now();
    for (const [uid, t] of [...this.#tests]) {
      if (this.matches.matchIdFor(uid)) this.#finish(uid);
      else if (t.state === 'question' && now > t.deadline + PLACEMENT.GRACE_MS) this.#grade(uid, t, null);
      else if (t.state === 'reveal' && now - t.lastActive > PLACEMENT.IDLE_MS) this.#finish(uid);
    }
  }

  // ----------------------------------------------------------- internals

  /**
   * One question per chapter still closed to the player, picked up front. A
   * chapter's question is as hard as the middle of its tier's ramp, from one of
   * its own topics. Chapters with nothing to ask are left out.
   */
  #steps(arena, language, from) {
    const pool = this.questionBank.pool(arena);
    const inLanguage = pool.filter((q) => q.language == null || (language && q.language === language));
    const steps = [];
    for (const chapter of placementLadder(arena).filter((c) => c.level > from)) {
      const target = tierForLevel(chapter.level).ladder[1];
      const fits = (qs) => qs.filter((q) => chapter.topics.includes(topicOf(q)));
      const own = fits(inLanguage);
      const candidates = own.filter((q) => q.difficulty === target).length ? own.filter((q) => q.difficulty === target) : own;
      if (!candidates.length) continue;
      steps.push({ chapter, question: candidates[Math.floor(this.rng() * candidates.length)] });
    }
    return steps;
  }

  #ask(uid, t, now) {
    t.state = 'question';
    t.deadline = now + PLACEMENT.ANSWER_MS;
    t.lastActive = now;
    this.#sendStep(uid, t);
  }

  #sendStep(uid, t) {
    const { chapter, question: q } = t.steps[t.index];
    this.out.toUser(uid, S.PLACEMENT_STEP, {
      arena: t.arena,
      step: t.index,
      steps: t.steps.length,
      chapter: { title: chapter.title, level: chapter.level },
      question: {
        format: q.format ?? 'mcq',
        difficulty: q.difficulty,
        prompt: q.prompt,
        codeBlock: q.codeBlock ?? null,
        language: q.language ?? null,
        codeLabel: q.codeLabel ?? null,
        options: q.options.map((o) => ({ id: o.id, text: o.text })),
      },
      answerInMs: Math.max(0, t.deadline - this.clock.now()),
      strikes: t.strikes,
      passedLevel: t.passed?.level ?? null,
    });
  }

  #grade(uid, t, optionId) {
    const { chapter, question: q } = t.steps[t.index];
    const correct = optionId != null && optionId === q.correctOptionId;
    if (correct) t.passed = chapter;
    else t.strikes += 1;
    const done = t.strikes >= PLACEMENT.STRIKES || t.index === t.steps.length - 1;
    t.state = 'reveal';
    t.lastActive = this.clock.now();
    t.lastReveal = {
      step: t.index,
      picked: optionId ?? null,
      correct,
      correctOptionId: q.correctOptionId,
      explanation: q.explanation ?? null,
      strikes: t.strikes,
      passedLevel: t.passed?.level ?? null,
      done,
    };
    this.out.toUser(uid, S.PLACEMENT_REVEAL, t.lastReveal);
    if (done) this.#finish(uid);
  }

  /** Saves the result (a placement only ever rises) and starts the retake wait. */
  #finish(uid) {
    const t = this.#tests.get(uid);
    this.#tests.delete(uid);
    const now = this.clock.now();
    const profile = this.profiles.get(uid);
    if (!profile) return;
    const before = profile.placements?.[t.arena]?.level ?? 0;
    const level = Math.max(before, t.passed?.level ?? 0);
    this.profiles.setPlacement(uid, t.arena, { level, at: now });
    const after = this.profiles.get(uid);
    this.out.toUser(uid, S.PLACEMENT_DONE, {
      arena: t.arena,
      level: learningLevel(after.level, after.placements, t.arena),
      previous: t.from,
      chapter: t.passed?.title ?? null,
      retakeInMs: PLACEMENT.RETAKE_MS,
    });
    this.out.toUser(uid, S.PROFILE_UPDATE, this.profiles.view(uid));
    this.log?.info('placement finished', { uid, arena: t.arena, from: t.from, level });
  }
}
