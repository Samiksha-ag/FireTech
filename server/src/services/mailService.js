// The Mail inbox (shared/constants/mail.js). Mail is delivered when a player
// connects and after each match: the welcome gift, a gift for every level
// milestone reached, and the team's announcements still running. Each mail
// arrives once (its key goes into mailGot) and its coins are claimed once,
// through profiles.grant: the cache first, then one database update.
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { WELCOME_MAIL, ROOM_CARD_MAIL, LEVEL_GIFTS, MAIL_MAX, levelMail, liveMail, holdsGift, levelForXp } from '@firetech/shared/constants';

const NEWS_REFRESH_MS = 5 * 60_000; // `npm run announce` reaches players within five minutes
const GOT_MAX = 200;

export class MailService {
  #news = [];
  #newsAt = -Infinity;
  #loading = null;

  /**
   * @param {object} a
   * @param {import('./profileStore.js').ProfileStore} a.profiles
   * @param {{ news(now): Promise<object[]> }} a.newsRepo announcements (the users repository)
   * @param {object} a.out
   * @param {{ now(): number }} a.clock
   * @param {object} a.log
   */
  constructor({ profiles, newsRepo, out, clock, log }) {
    Object.assign(this, { profiles, newsRepo, out, clock, log });
  }

  /** A tab opened: deliver what's waiting, then send the inbox. */
  async connected(uid) {
    await this.refreshNews();
    this.deliver(uid);
    this.#send(uid);
  }

  /** After a match: a level milestone may have been reached, or news posted meanwhile. */
  matchFinished(summary) {
    if (summary.void || summary.custom) return;
    const humans = summary.players.filter((p) => !p.isBot).map((p) => p.uid);
    this.refreshNews().then(() => {
      for (const uid of humans) if (this.deliver(uid)) this.#send(uid);
    });
  }

  /** Reads the running announcements again, at most every five minutes (or now, with force). */
  async refreshNews({ force = false } = {}) {
    if (!force && this.clock.now() - this.#newsAt < NEWS_REFRESH_MS) return;
    this.#loading ??= this.newsRepo
      .news(this.clock.now())
      .then((list) => {
        this.#news = list;
        this.#newsAt = this.clock.now();
      })
      .catch((err) => this.log?.error('could not load news', { err }))
      .finally(() => {
        this.#loading = null;
      });
    await this.#loading;
  }

  /** Puts any mail the player hasn't had yet into their inbox. @returns {boolean} whether anything arrived */
  deliver(uid) {
    const p = this.profiles.get(uid);
    if (!p) return false;
    const now = this.clock.now();
    const got = new Set(p.mailGot ?? []);
    const level = levelForXp(p.xp ?? 0);
    const due = [];
    if (!got.has(WELCOME_MAIL.key)) due.push({ ...WELCOME_MAIL, expiresAt: null });
    if (!got.has(ROOM_CARD_MAIL.key)) due.push({ ...ROOM_CARD_MAIL, expiresAt: null });
    for (const gift of LEVEL_GIFTS) {
      const m = levelMail(gift);
      if (level >= gift.level && !got.has(m.key)) due.push({ ...m, expiresAt: null });
    }
    for (const n of this.#news) {
      const key = n.id;
      if (!got.has(key) && n.expiresAt > now) due.push({ key, kind: 'news', title: n.title, body: n.body, coins: n.coins ?? 0, expiresAt: n.expiresAt, sentAt: n.sentAt });
    }
    if (!due.length) return false;
    const arrived = due.map(({ key, sentAt, ...m }) => ({ id: key, ...m, sentAt: sentAt ?? now, read: false, claimed: false }));
    const mail = keepNewest([...arrived, ...liveMail(p.mail, now)]);
    const nextGot = [...(p.mailGot ?? []), ...due.map((m) => m.key)].slice(-GOT_MAX);
    this.profiles.setMail(uid, mail, nextGot);
    return true;
  }

  read(uid, id) {
    const p = this.profiles.get(uid);
    const m = p?.mail?.find((x) => x.id === id);
    if (!m) return ERR.NO_SUCH_MAIL;
    if (m.read) return null;
    this.profiles.setMail(uid, p.mail.map((x) => (x.id === id ? { ...x, read: true } : x)), p.mailGot ?? []);
    this.#send(uid);
    return null;
  }

  /** Takes one mail's gift (coins, Room Cards), or (id null) every mail's at once. */
  async claim(uid, id) {
    const p = this.profiles.get(uid);
    if (!p) return ERR.INTERNAL;
    const now = this.clock.now();
    const open = liveMail(p.mail, now).filter((m) => holdsGift(m) && (id === null || m.id === id));
    if (!open.length) return id === null ? ERR.NOTHING_TO_CLAIM : p.mail?.some((m) => m.id === id) ? ERR.NOTHING_TO_CLAIM : ERR.NO_SUCH_MAIL;
    const ids = new Set(open.map((m) => m.id));
    const coins = open.reduce((n, m) => n + (m.coins ?? 0), 0);
    const roomCards = open.reduce((n, m) => n + (m.roomCards ?? 0), 0);
    const mail = liveMail(p.mail, now).map((m) => (ids.has(m.id) ? { ...m, read: true, claimed: true } : m));
    if (!(await this.profiles.grant(uid, coins, { mail }, [], roomCards))) return ERR.INTERNAL;
    this.out.toUser(uid, S.REWARD_CLAIMED, { kind: 'mail', id: id ?? 'all', coins, ...(roomCards ? { roomCards } : {}) });
    this.out.toUser(uid, S.PROFILE_UPDATE, this.profiles.view(uid));
    this.#send(uid);
    return null;
  }

  /** Deletes one mail, or (id null) every read one with nothing left to claim. Coins are never thrown away. */
  delete(uid, id) {
    const p = this.profiles.get(uid);
    if (!p) return ERR.INTERNAL;
    const now = this.clock.now();
    const holdsCoins = holdsGift;
    const mail = liveMail(p.mail, now);
    let next;
    if (id === null) next = mail.filter((m) => !m.read || holdsCoins(m));
    else {
      const m = mail.find((x) => x.id === id);
      if (!m) return ERR.NO_SUCH_MAIL;
      if (holdsCoins(m)) return ERR.MAIL_HAS_COINS;
      next = mail.filter((x) => x.id !== id);
    }
    this.profiles.setMail(uid, next, p.mailGot ?? []);
    this.#send(uid);
    return null;
  }

  #send(uid) {
    const p = this.profiles.get(uid);
    if (p) this.out.toUser(uid, S.MAIL, { mail: liveMail(p.mail, this.clock.now()) });
  }
}

/** The newest MAIL_MAX, letting go of finished mail (read, nothing to claim) before anything else. */
function keepNewest(mail) {
  const sorted = [...mail].sort((a, b) => b.sentAt - a.sentAt);
  if (sorted.length <= MAIL_MAX) return sorted;
  const done = (m) => m.read && !holdsGift(m);
  const drop = new Set();
  for (let i = sorted.length - 1; i >= 0 && sorted.length - drop.size > MAIL_MAX; i--) if (done(sorted[i])) drop.add(sorted[i].id);
  return sorted.filter((m) => !drop.has(m.id)).slice(0, MAIL_MAX);
}
