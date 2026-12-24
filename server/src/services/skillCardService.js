// Proof-of-Skill cards (shared/constants/skill.js): a public page per player,
// built from their rated matches, for a resume or LinkedIn. Private until the
// player makes it public; then it lives at a random id (never the uid), and
// making it private again takes the link down. Making it public again gives a
// new link, so an old one never comes back to life.
import { randomBytes } from 'node:crypto';
import { SERVER_EVENTS as S } from '@firetech/shared/events';
import { SKILL_CARD, skillCard } from '@firetech/shared/constants';

const MAX_CACHED = 5_000;

export class SkillCardService {
  /** uid → { at, stats } */
  #cache = new Map();
  #names = { at: -Infinity, map: new Map() };

  /**
   * @param {object} a
   * @param {import('./profileStore.js').ProfileStore} a.profiles
   * @param {{ ratedHistory?(uid: string, limit: number): Promise<object[]> }} a.persistence
   * @param {object} a.out
   * @param {{ now(): number }} a.clock
   * @param {object} a.log
   * @param {() => string} [a.newId] random card ids (tests pass their own)
   */
  constructor({ profiles, persistence, out, clock, log, newId = () => randomBytes(9).toString('base64url') }) {
    Object.assign(this, { profiles, persistence, out, clock, log, newId });
  }

  /** Your own card, public or not, as it would look. */
  async mine(uid) {
    const owner = await this.profiles.cardOwner(uid);
    if (!owner) return null;
    this.out.toUser(uid, S.SKILL_CARD, { card: owner.card, stats: await this.#stats(uid, owner.rating) });
    return null;
  }

  /** Public (a new link) or private (the link stops working). */
  async setPublic(uid, { public: on }) {
    const owner = await this.profiles.cardOwner(uid);
    if (!owner) return null;
    if (on && !owner.card) await this.profiles.setCard(uid, { id: this.newId(), since: this.clock.now() });
    if (!on && owner.card) await this.profiles.setCard(uid, null);
    this.out.toUser(uid, S.PROFILE_UPDATE, this.profiles.view(uid));
    return this.mine(uid);
  }

  /** The public page's data, or null when there is no such public card. */
  async publicCard(id) {
    if (!SKILL_CARD.ID_PATTERN.test(String(id))) return null;
    const uid = await this.profiles.uidForCard(id);
    const owner = uid ? await this.profiles.cardOwner(uid) : null;
    if (!owner || owner.card?.id !== id) return null;
    const names = await this.#collegeNames();
    return {
      id,
      username: owner.username,
      characterId: owner.characterId,
      level: owner.level,
      college: owner.college,
      collegeName: owner.college ? (names.get(owner.college) ?? null) : null,
      since: owner.card.since,
      stats: await this.#stats(uid, owner.rating),
    };
  }

  /** A deleted account: nothing of it stays cached. */
  forget(uid) {
    this.#cache.delete(uid);
  }

  async #stats(uid, rating) {
    const now = this.clock.now();
    const hit = this.#cache.get(uid);
    if (hit && now - hit.at < SKILL_CARD.CACHE_MS && hit.stats.rating === rating) return hit.stats;
    const rows = this.persistence.ratedHistory ? await this.persistence.ratedHistory(uid, SKILL_CARD.HISTORY_LIMIT) : [];
    const stats = { ...skillCard(rows, rating), updatedAt: now };
    if (this.#cache.size >= MAX_CACHED) this.#cache.clear();
    this.#cache.set(uid, { at: now, stats });
    return stats;
  }

  async #collegeNames() {
    const now = this.clock.now();
    if (now - this.#names.at < SKILL_CARD.CACHE_MS) return this.#names.map;
    try {
      this.#names = { at: now, map: await this.profiles.collegeNames() };
    } catch (err) {
      this.log.error('could not load college names', { err });
    }
    return this.#names.map;
  }
}
