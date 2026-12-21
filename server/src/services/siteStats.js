// Site statistics without cookies or third parties: per UTC day, page views,
// unique visitors, players who connected, sign-ups and finished matches.
//
// A visitor is counted once a day by a hash of (daily salt, IP, user agent).
// The salt is random, lives only in memory and changes every day, so no hash
// can be traced back to an IP or linked across days, and neither the IP nor the
// hash is ever written anywhere. (A restart picks a new salt, so someone who
// visits before and after one counts twice that day. That's the price of
// storing nothing about them.)
//
// Counts are added up in memory and written once a minute as one $inc per day,
// so even a busy day costs Atlas Free a handful of writes.
import { createHash, randomBytes } from 'node:crypto';

export const STATS_FLUSH_MS = 60_000;
const BOTS = /bot|crawl|spider|slurp|preview|headless|lighthouse|curl|wget|python-requests/i;
export const COUNTERS = Object.freeze(['views', 'visitors', 'players', 'signups', 'matches']);

export const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);

export class SiteStats {
  #day = null;
  #salt = null;
  #visitors = new Set();
  #players = new Set();
  /** day → { counter: n } not yet written */
  #pending = new Map();

  constructor({ repo, clock, log = null }) {
    Object.assign(this, { repo, clock, log });
  }

  /** A page load. Crawlers and link previews don't count. */
  visit({ ip, userAgent = '' }) {
    if (!ip || BOTS.test(userAgent)) return;
    const day = this.#today();
    const key = createHash('sha256').update(this.#salt).update(String(ip)).update('\u0000').update(String(userAgent)).digest('hex').slice(0, 16);
    this.#add(day, 'views');
    if (!this.#visitors.has(key)) {
      this.#visitors.add(key);
      this.#add(day, 'visitors');
    }
  }

  /** A player connected (once per player per day). */
  player(uid) {
    const day = this.#today();
    if (this.#players.has(uid)) return;
    this.#players.add(uid);
    this.#add(day, 'players');
  }

  signup() {
    this.#add(this.#today(), 'signups');
  }

  match() {
    this.#add(this.#today(), 'matches');
  }

  /** Writes what has been counted since the last flush. A failed write keeps the counts for the next one. */
  async flush() {
    if (!this.#pending.size || !this.repo) return;
    const batch = this.#pending;
    this.#pending = new Map();
    try {
      await this.repo.inc(batch);
    } catch (err) {
      for (const [day, counts] of batch) for (const [k, n] of Object.entries(counts)) this.#add(day, k, n);
      this.log?.error('could not save site stats', { err });
    }
  }

  #today() {
    const day = dayOf(this.clock.now());
    if (day !== this.#day) {
      this.#day = day;
      this.#salt = randomBytes(16);
      this.#visitors.clear();
      this.#players.clear();
    }
    return day;
  }

  #add(day, counter, n = 1) {
    const counts = this.#pending.get(day) ?? {};
    counts[counter] = (counts[counter] ?? 0) + n;
    this.#pending.set(day, counts);
  }
}
