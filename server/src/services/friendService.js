// Friends: requests by UID, the list, and live presence (online, in a match,
// offline). Knows nothing about sockets: it talks to clients through the `out`
// port and to storage through the friend repository and the profile store.
//
// Presence is pushed, not polled. The service keeps the friend set of every
// online player in memory, so a status change costs no database query: it is
// sent to each friend's user room (an empty room for an offline friend is a no-op).
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { MAX_FRIENDS, MAX_PENDING_REQUESTS, PRESENCE, FRIEND_SEARCH_LIMIT } from '@firetech/shared/constants';
import { createTokenBucket } from '../lib/rateLimit.js';

export class FriendService {
  /** uid → open socket count */
  #online = new Map();
  /** uid → Set of accepted friend uids, for online players only */
  #friendsOf = new Map();
  /** uid → token bucket for UID search */
  #searchBuckets = new Map();

  /**
   * @param {object} a
   * @param {object} a.repo           FriendRepo (repos/memory.js describes it)
   * @param {import('./profileStore.js').ProfileStore} a.profiles
   * @param {object} a.out            realtime/emitters.js
   * @param {{ now(): number }} a.clock
   * @param {(uid: string) => boolean} a.inMatch
   * @param {object} a.log
   */
  constructor({ repo, profiles, out, clock, inMatch, log }) {
    Object.assign(this, { repo, profiles, out, clock, inMatch, log });
  }

  presenceOf(uid) {
    if (!this.#online.has(uid)) return PRESENCE.OFFLINE;
    return this.inMatch(uid) ? PRESENCE.IN_MATCH : PRESENCE.ONLINE;
  }

  /** From the in-memory set: answers only while `uid` is online, which is when it is asked. */
  areFriends(uid, other) {
    return Boolean(this.#friendsOf.get(uid)?.has(other));
  }

  // ----------------------------------------------------------- lifecycle

  /** A socket opened. The first one marks the player online. */
  async connected(uid) {
    const first = !this.#online.has(uid);
    this.#online.set(uid, (this.#online.get(uid) ?? 0) + 1);
    await this.#sendList(uid);
    if (first) this.presenceChanged(uid);
  }

  /** A socket closed. The last one marks the player offline. */
  disconnected(uid) {
    const left = (this.#online.get(uid) ?? 1) - 1;
    if (left > 0) {
      this.#online.set(uid, left);
      return;
    }
    this.#online.delete(uid);
    this.presenceChanged(uid);
    this.#friendsOf.delete(uid);
    this.#searchBuckets.delete(uid);
  }

  /** Tells the player's friends where they are now. Called on connect, disconnect, match start and end. */
  presenceChanged(uid) {
    const friends = this.#friendsOf.get(uid);
    if (!friends?.size) return;
    const status = this.presenceOf(uid);
    for (const f of friends) this.out.toUser(f, S.FRIEND_PRESENCE, { uid, status });
  }

  // ------------------------------------------------------------ commands
  // Each resolves to an error code for the caller to send back, or null.

  async search(uid, target) {
    const now = this.clock.now();
    if (!this.#searchBuckets.has(uid)) this.#searchBuckets.set(uid, createTokenBucket(FRIEND_SEARCH_LIMIT, now));
    if (!this.#searchBuckets.get(uid).take(now)) return ERR.RATE_LIMITED;

    const card = (await this.profiles.cards([target])).get(target) ?? null;
    let relation = 'none';
    if (target === uid) relation = 'self';
    else if (card && (await this.profiles.hasBlocked(uid, target))) relation = 'blocked';
    else if (card) relation = (await this.repo.list(uid)).find((l) => l.uid === target)?.status ?? 'none';
    this.out.toUser(uid, S.FRIEND_SEARCH_RESULT, { uid: target, player: card && { ...card, relation } });
    return null;
  }

  async request(uid, target) {
    if (target === uid) return ERR.FRIEND_SELF;
    const card = (await this.profiles.cards([target])).get(target);
    if (!card) return ERR.PLAYER_NOT_FOUND;
    if (await this.profiles.hasBlocked(uid, target)) return ERR.YOU_BLOCKED;
    if (await this.profiles.hasBlocked(target, uid)) return ERR.PLAYER_UNAVAILABLE;

    const mine = await this.repo.list(uid);
    const existing = mine.find((l) => l.uid === target)?.status;
    if (existing === 'incoming') return this.respond(uid, target, true); // they asked first: this is a yes
    if (existing) {
      await this.#sendList(uid); // already friends or already asked: nothing to change
      return null;
    }
    if (count(mine, 'friends') >= MAX_FRIENDS) return ERR.FRIEND_LIMIT;
    if (count(mine, 'outgoing') >= MAX_PENDING_REQUESTS) return ERR.FRIEND_REQUEST_LIMIT;
    if (count(await this.repo.list(target), 'incoming') >= MAX_PENDING_REQUESTS) return ERR.FRIEND_REQUEST_LIMIT;

    const result = await this.repo.request(uid, target, this.clock.now());
    const me = this.profiles.get(uid)?.username ?? null;
    if (result === 'accepted') {
      await this.#linked(uid, target, { kind: 'accepted', username: me });
      return null;
    }
    await this.#sendList(uid);
    if (result === 'sent') await this.#sendList(target, { kind: 'request', username: me });
    return null;
  }

  async respond(uid, from, accept) {
    const mine = await this.repo.list(uid);
    if (mine.find((l) => l.uid === from)?.status !== 'incoming') return ERR.NO_SUCH_REQUEST;
    if (!accept) {
      await this.repo.remove(uid, from);
      await this.#sendList(uid);
      await this.#sendList(from); // their "sent" entry disappears; no notice for a no
      return null;
    }
    if (count(mine, 'friends') >= MAX_FRIENDS) return ERR.FRIEND_LIMIT;
    if (count(await this.repo.list(from), 'friends') >= MAX_FRIENDS) return ERR.FRIEND_LIMIT;
    if (!(await this.repo.accept(uid, from, this.clock.now()))) return ERR.NO_SUCH_REQUEST; // cancelled meanwhile
    await this.#linked(uid, from, { kind: 'accepted', username: this.profiles.get(uid)?.username ?? null });
    return null;
  }

  /** Unfriend, or cancel a request you sent. Removing something that is already gone is fine. */
  async remove(uid, other) {
    await this.repo.remove(uid, other);
    this.#friendsOf.get(uid)?.delete(other);
    this.#friendsOf.get(other)?.delete(uid);
    await this.#sendList(uid);
    await this.#sendList(other);
    return null;
  }

  // ------------------------------------------------------------- private

  /** `a` and `b` just became friends: both lists change, and each learns where the other is. */
  async #linked(a, b, notice) {
    await this.#sendList(a);
    await this.#sendList(b, notice);
  }

  /** Sends the whole list (it is small) and refreshes the cached friend set. Offline players are skipped. */
  async #sendList(uid, notice = null) {
    if (!this.#online.has(uid)) return;
    const links = await this.repo.list(uid);
    const cards = await this.profiles.cards(links.map((l) => l.uid));
    const view = { friends: [], incoming: [], outgoing: [] };
    for (const link of links) {
      const card = cards.get(link.uid);
      if (!card) continue; // a deleted account
      const entry = { ...card, since: link.since?.valueOf?.() ?? null };
      if (link.status === 'friends') view.friends.push({ ...entry, status: this.presenceOf(link.uid) });
      else view[link.status].push(entry);
    }
    this.#friendsOf.set(uid, new Set(view.friends.map((f) => f.uid)));
    this.out.toUser(uid, S.FRIENDS_UPDATE, notice ? { ...view, notice } : view);
  }
}

const count = (links, status) => links.reduce((n, l) => n + (l.status === status ? 1 : 0), 0);
