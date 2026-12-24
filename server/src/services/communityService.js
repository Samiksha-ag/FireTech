// Community Questions (shared/constants/community.js). Level 10+ players write
// questions for System Design and Cybersecurity, three a day. Level 15+
// players review them; three approvals put one on the moderator's list and
// `npm run community -- accept <id>` makes it live. The server picks accepted
// questions up at start and every few minutes, and adds them to the bank with
// their author's name for Battle Notes.
import { randomBytes } from 'node:crypto';
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { COMMUNITY, cleanSubmission, communityToQuestion, levelForXp } from '@firetech/shared/constants';

const DAY_MS = 86_400_000;
const THRESHOLDS = { approvals: COMMUNITY.APPROVALS, rejections: COMMUNITY.REJECTIONS };

/** What the author sees of their own submission. */
const mineView = (d) => ({ id: d.id, arena: d.arena, topic: d.topic, difficulty: d.difficulty, prompt: d.prompt, status: d.status, approvals: d.approvals, rejections: d.rejections, createdAt: d.createdAt });
/** What a reviewer sees: the question and its answer key, never who wrote it or how others voted. */
const reviewView = (d) => ({ id: d.id, arena: d.arena, topic: d.topic, difficulty: d.difficulty, prompt: d.prompt, options: d.options, correctOptionId: d.correctOptionId, explanation: d.explanation });

export class CommunityService {
  /** Newest decidedAt already picked up. */
  #since = -Infinity;
  /** Live question id → author uid, to take credit off when an account goes. */
  #authorOf = new Map();

  /**
   * @param {object} a
   * @param {object} a.repo MemoryCommunityRepo | MongoCommunityRepo
   * @param {import('./profileStore.js').ProfileStore} a.profiles
   * @param {import('./questionBank.js').QuestionBank} a.questionBank
   * @param {object} a.out
   * @param {{ now(): number }} a.clock
   * @param {object} a.log
   * @param {() => string} [a.newId]
   */
  constructor({ repo, profiles, questionBank, out, clock, log, newId = () => `cq-${randomBytes(6).toString('hex')}` }) {
    Object.assign(this, { repo, profiles, questionBank, out, clock, log, newId });
  }

  #level(uid) {
    const p = this.profiles.get(uid);
    return p ? levelForXp(p.xp ?? 0) : -1;
  }

  // ------------------------------------------------------------ commands

  async submit(uid, data) {
    if (this.#level(uid) < COMMUNITY.SUBMIT_MIN_LEVEL) return ERR.COMMUNITY_LEVEL;
    const now = this.clock.now();
    if ((await this.repo.countSince(uid, Math.floor(now / DAY_MS) * DAY_MS)) >= COMMUNITY.SUBMITS_PER_DAY) return ERR.COMMUNITY_TODAY;
    const cleaned = cleanSubmission(data);
    if (!cleaned.ok) {
      this.out.toUser(uid, S.ERROR, { code: ERR.COMMUNITY_INVALID, message: cleaned.why });
      return null;
    }
    const doc = await this.repo.add({ id: this.newId(), author: uid, ...cleaned.question, createdAt: now });
    this.log.info('community question submitted', { id: doc.id, arena: doc.arena });
    this.out.toUser(uid, S.COMMUNITY_SUBMITTED, { id: doc.id });
    return this.mine(uid);
  }

  async mine(uid) {
    const now = this.clock.now();
    const [items, today, accepted] = await Promise.all([
      this.repo.mine(uid, COMMUNITY.MINE_LIMIT),
      this.repo.countSince(uid, Math.floor(now / DAY_MS) * DAY_MS),
      this.repo.acceptedCount(uid),
    ]);
    this.out.toUser(uid, S.COMMUNITY_LIST, { items: items.map(mineView), today, perDay: COMMUNITY.SUBMITS_PER_DAY, accepted });
    return null;
  }

  async nextReview(uid, { arena } = {}) {
    if (this.#level(uid) < COMMUNITY.REVIEW_MIN_LEVEL) return ERR.COMMUNITY_REVIEW_LEVEL;
    const doc = await this.repo.nextForReview(uid, { arena });
    this.out.toUser(uid, S.COMMUNITY_REVIEW, { question: doc ? reviewView(doc) : null });
    return null;
  }

  async vote(uid, { id, verdict, reason }) {
    if (this.#level(uid) < COMMUNITY.REVIEW_MIN_LEVEL) return ERR.COMMUNITY_REVIEW_LEVEL;
    const doc = await this.repo.vote(id, uid, { verdict, reason: verdict === 'reject' ? reason : null, at: this.clock.now() }, THRESHOLDS);
    if (!doc) return ERR.COMMUNITY_GONE;
    if (doc.status !== 'pending') this.log.info('community question reviewed', { id, status: doc.status });
    this.out.toUser(uid, S.COMMUNITY_VOTED, { id, status: doc.status });
    return null;
  }

  /** Authored questions that went live: the Author badge. */
  authoredCount(uid) {
    return this.repo.acceptedCount(uid);
  }

  // ------------------------------------------------------- live questions

  /** At start, then on a timer: questions the moderator accepted join the bank. */
  async loadAccepted() {
    const docs = Number.isFinite(this.#since) ? await this.repo.acceptedSince(this.#since) : await this.repo.accepted();
    if (!docs.length) return 0;
    const names = await this.profiles.cards(docs.map((d) => d.author).filter(Boolean));
    let added = 0;
    for (const d of docs) {
      try {
        this.questionBank.upsert(communityToQuestion(d, names.get(d.author)?.username ?? null));
        if (d.author) this.#authorOf.set(d.id, d.author);
        added += 1;
      } catch (err) {
        this.log.error('community question rejected by the bank', { id: d.id, err });
      }
      this.#since = Math.max(this.#since, d.decidedAt ?? 0);
    }
    if (added) this.log.info('community questions live', { added });
    return added;
  }

  /** A deleted account: its live questions stay, without its name. (The repository drops the rest.) */
  forget(uid) {
    for (const [id, author] of this.#authorOf) {
      if (author !== uid) continue;
      const q = this.questionBank.byId(id);
      if (q) this.questionBank.upsert({ ...structuredClone(q), author: null });
      this.#authorOf.delete(id);
    }
  }
}
