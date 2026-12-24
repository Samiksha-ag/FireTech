// Player reports: a player flags another for a moderator to look at. Nothing
// happens to the reported player automatically; a moderator reads the summary
// (`npm run reports`) and decides. Knows nothing about sockets.
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { REPORT_LIMIT } from '@firetech/shared/constants';
import { createTokenBucket } from '../lib/rateLimit.js';

const MAX_TRACKED_REPORTERS = 10_000;

export class ReportService {
  /** reporter uid → token bucket. Kept across reconnects, so reopening the tab doesn't reset it. */
  #buckets = new Map();

  /**
   * @param {object} a
   * @param {object} a.repo  ReportRepo (repos/memory.js describes it)
   * @param {import('./profileStore.js').ProfileStore} a.profiles
   * @param {object} a.out   realtime/emitters.js
   * @param {{ now(): number }} a.clock
   * @param {{ recentFrom(uid): object[] } | null} [a.chat]  a chat report carries what the player typed lately
   */
  constructor({ repo, profiles, out, clock, chat = null }) {
    Object.assign(this, { repo, profiles, out, clock, chat });
  }

  /** Resolves to an error code, or null once the report is stored (a repeat counts as stored). */
  async report(uid, target, reason, matchId = null) {
    if (target === uid) return ERR.REPORT_SELF;
    const now = this.clock.now();
    if (this.#buckets.size > MAX_TRACKED_REPORTERS) this.#buckets.clear();
    if (!this.#buckets.has(uid)) this.#buckets.set(uid, createTokenBucket(REPORT_LIMIT, now));
    if (!this.#buckets.get(uid).take(now)) return ERR.RATE_LIMITED;

    const card = (await this.profiles.cards([target])).get(target);
    if (!card) return ERR.PLAYER_NOT_FOUND;
    // The name at the time of the report: it is what the reporter saw.
    // A chat report keeps the player's last typed lines (voice can't be kept: it never reaches the server).
    const messages = reason === 'chat' ? (this.chat?.recentFrom(target) ?? []).map((m) => ({ ...m, at: new Date(m.at) })) : undefined;
    await this.repo.add({ reporter: uid, target, targetUsername: card.username, reason, matchId, at: new Date(now), ...(messages ? { messages } : {}) });
    this.out.toUser(uid, S.REPORT_RECEIVED, { uid: target });
    return null;
  }
}
