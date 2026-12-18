// One queue per (mode, arena, learning tier). Optimises for a match starting soon
// over a perfectly balanced one: the rating window widens while a ticket waits,
// and bots backfill once the wait gets long.
import { MATCHMAKING } from '@firetech/shared/constants';
import { searchWidth, mutuallyInWindow, blockedBetween } from './Ticket.js';

export class MatchmakingQueue {
  #tickets = new Map();
  #ticketByPlayer = new Map();

  /**
   * @param {object} [a]
   * @param {string} [a.key] e.g. "solo:dsa:medium"
   * @param {object} [a.config] overrides for MATCHMAKING constants
   */
  constructor({ key = 'default', config = {} } = {}) {
    this.key = key;
    this.config = { ...MATCHMAKING, ...config };
  }

  get size() {
    return this.#tickets.size;
  }

  enqueue(ticket) {
    if (ticket.size > this.config.TARGET_PLAYERS) {
      throw new RangeError(`A party of ${ticket.size} cannot fit a ${this.config.TARGET_PLAYERS}-player match`);
    }
    for (const m of ticket.members) {
      if (this.#ticketByPlayer.has(m.uid)) throw new Error(`Player ${m.uid} is already queued`);
    }
    this.#tickets.set(ticket.id, ticket);
    for (const m of ticket.members) this.#ticketByPlayer.set(m.uid, ticket.id);
    return ticket;
  }

  remove(ticketId) {
    const ticket = this.#tickets.get(ticketId);
    if (!ticket) return false;
    this.#tickets.delete(ticketId);
    for (const m of ticket.members) this.#ticketByPlayer.delete(m.uid);
    return true;
  }

  /** A player leaving takes their whole party out of the queue. */
  removePlayer(uid) {
    const ticketId = this.#ticketByPlayer.get(uid);
    return ticketId ? this.remove(ticketId) : false;
  }

  hasPlayer(uid) {
    return this.#ticketByPlayer.has(uid);
  }

  status(ticketId, now) {
    const ticket = this.#tickets.get(ticketId);
    if (!ticket) return null;
    const position = [...this.#tickets.values()].filter((t) => t.joinedAt <= ticket.joinedAt).length;
    return { position, elapsedMs: now - ticket.joinedAt, searchWidth: searchWidth(ticket, now, this.config) };
  }

  /**
   * Forms every match it can right now and removes those tickets from the queue.
   * @returns {{ tickets: object[], bots: number }[]}
   */
  tryForm(now) {
    const cfg = this.config;
    const pending = [...this.#tickets.values()].sort((a, b) => a.joinedAt - b.joinedAt);
    for (const t of pending) t.width = searchWidth(t, now, cfg);

    const taken = new Set();
    const formed = [];

    for (const seed of pending) {
      if (taken.has(seed.id)) continue;

      const group = [seed];
      let slots = cfg.TARGET_PLAYERS - seed.size;

      const candidates = pending
        .filter(
          (c) =>
            c !== seed &&
            !taken.has(c.id) &&
            c.size <= slots &&
            mutuallyInWindow(c, seed) &&
            !blockedBetween(c, seed),
        )
        .sort(
          (a, b) =>
            Math.abs(a.rating - seed.rating) - Math.abs(b.rating - seed.rating) ||
            sameRegionRank(a, seed) - sameRegionRank(b, seed) ||
            a.joinedAt - b.joinedAt,
        );

      for (const c of candidates) {
        if (slots === 0) break;
        if (c.size > slots) continue; // parties are never split
        if (group.some((g) => blockedBetween(g, c))) continue; // block lists are hard, across the whole group
        group.push(c);
        slots -= c.size;
      }

      const headcount = cfg.TARGET_PLAYERS - slots;
      const waited = now - seed.joinedAt;
      let bots = null;
      if (headcount === cfg.TARGET_PLAYERS) {
        bots = 0;
      } else if (waited >= cfg.BACKFILL_AFTER_MS && headcount >= 2) {
        bots = Math.max(cfg.MIN_PLAYERS, headcount + 1) - headcount;
      } else if (waited >= cfg.HARD_START_MS) {
        bots = Math.max(0, cfg.MIN_PLAYERS - headcount);
      }
      if (bots === null) continue;

      for (const t of group) {
        taken.add(t.id);
        this.remove(t.id);
      }
      formed.push({ tickets: group, bots });
    }
    return formed;
  }
}

function sameRegionRank(candidate, seed) {
  return seed.region && candidate.region === seed.region ? 0 : 1;
}
