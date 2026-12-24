// Community Questions: students write questions for the System Design and
// Cybersecurity arenas. Experienced players review them; three approvals put a
// question on the moderator's list (`npm run community`), and only the
// moderator makes it live. An accepted question credits its author in Battle
// Notes and with an Author badge. No XP or coins, so there is nothing to farm.
import { CURRICULUM } from './learning.js';
import { DIFFICULTIES } from './catalogue.js';

export const COMMUNITY = Object.freeze({
  ARENAS: Object.freeze(['system-design', 'cybersecurity']),
  SUBMIT_MIN_LEVEL: 10,
  REVIEW_MIN_LEVEL: 15,
  SUBMITS_PER_DAY: 3,
  /** Approvals that put a question on the moderator's list. */
  APPROVALS: 3,
  /** Rejections that take it out of review. */
  REJECTIONS: 3,
  OPTIONS: 4,
  PROMPT: Object.freeze({ min: 15, max: 300 }),
  OPTION: Object.freeze({ min: 1, max: 120 }),
  EXPLANATION: Object.freeze({ min: 20, max: 400 }),
  /** Your own submissions shown, newest first. */
  MINE_LIMIT: 20,
  /** How often the server looks for questions the moderator accepted. */
  POLL_MS: 5 * 60_000,
});

export const COMMUNITY_STATUSES = Object.freeze(['pending', 'ready', 'accepted', 'rejected']);

/** Why a reviewer turns a question down. */
export const REJECT_REASONS = Object.freeze([
  { id: 'wrong-answer', label: 'The marked answer is wrong' },
  { id: 'unclear', label: 'Unclear or ambiguous' },
  { id: 'duplicate', label: 'Already asked elsewhere' },
  { id: 'off-topic', label: 'Not about this topic' },
  { id: 'low-quality', label: 'Too easy, a trick, or badly written' },
]);
export const REJECT_REASON_IDS = Object.freeze(REJECT_REASONS.map((r) => r.id));

/** The topics a question can teach in `arena`, with the chapter each belongs to. */
export function communityTopics(arena) {
  return (CURRICULUM[arena] ?? []).flatMap((ch) => ch.topics.map((topic) => ({ topic, chapter: ch.title, level: ch.level })));
}

const squash = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

/**
 * A submission cleaned up and checked, or the reason it can't be sent.
 * @returns {{ ok: true, question: object } | { ok: false, why: string }}
 */
export function cleanSubmission({ arena, topic, difficulty, prompt, options, correct, explanation }) {
  if (!COMMUNITY.ARENAS.includes(arena)) return { ok: false, why: 'Community questions are for System Design and Cybersecurity.' };
  if (!communityTopics(arena).some((t) => t.topic === topic)) return { ok: false, why: 'Pick a topic from the list.' };
  if (!DIFFICULTIES.includes(difficulty)) return { ok: false, why: 'Pick how hard it is.' };
  const p = squash(prompt);
  const opts = (options ?? []).map(squash);
  const e = squash(explanation);
  const within = (s, { min, max }) => s.length >= min && s.length <= max;
  if (!within(p, COMMUNITY.PROMPT)) return { ok: false, why: `The question needs ${COMMUNITY.PROMPT.min}–${COMMUNITY.PROMPT.max} characters.` };
  if (opts.length !== COMMUNITY.OPTIONS || !opts.every((o) => within(o, COMMUNITY.OPTION))) return { ok: false, why: `Write all ${COMMUNITY.OPTIONS} options (up to ${COMMUNITY.OPTION.max} characters each).` };
  if (new Set(opts.map((o) => o.toLowerCase())).size !== opts.length) return { ok: false, why: 'Two options say the same thing.' };
  if (!Number.isInteger(correct) || correct < 0 || correct >= opts.length) return { ok: false, why: 'Mark the right answer.' };
  if (!within(e, COMMUNITY.EXPLANATION)) return { ok: false, why: `Explain the answer in ${COMMUNITY.EXPLANATION.min}–${COMMUNITY.EXPLANATION.max} characters: players learn from it.` };
  const ids = ['a', 'b', 'c', 'd'];
  return {
    ok: true,
    question: { arena, topic, difficulty, prompt: p, options: opts.map((text, i) => ({ id: ids[i], text })), correctOptionId: ids[correct], explanation: e },
  };
}

/** The bank's form of an accepted community question. */
export function communityToQuestion(cq, authorName = null) {
  return {
    id: cq.id,
    arena: cq.arena,
    difficulty: cq.difficulty,
    format: 'mcq',
    status: 'live',
    tags: [cq.topic, 'community'],
    prompt: cq.prompt,
    options: cq.options.map((o) => ({ ...o })),
    correctOptionId: cq.correctOptionId,
    explanation: cq.explanation,
    author: cq.author && authorName ? { uid: cq.author, username: authorName } : null,
  };
}
