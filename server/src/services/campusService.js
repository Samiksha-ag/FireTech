// Campus Wars: a student proves their college with a one-time code sent to
// their college email, then counts for that college on the campus boards once
// they have played enough ranked matches (shared/constants/campus.js).
//
// The college email is used once, to send the code, and never stored: the
// account keeps a one-way hash of it, so the same email can't verify a second
// account. Codes live in memory for 10 minutes; a restart means asking again.
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { CAMPUS, collegeOf, graduationYears, countsForCampus, campusBoards } from '@firetech/shared/constants';
import { DuplicateKeyError } from '../repos/memory.js';

const sha256 = (text) => createHash('sha256').update(text).digest();
const dayOf = (at) => new Date(at).toISOString().slice(0, 10);

/** The same mailbox, however it is typed: case, spaces and "+tag" aliases don't make a new email. */
export function campusEmailHash(email) {
  const [local, domain] = String(email).trim().toLowerCase().split('@');
  return sha256(`firetech-campus:${local.split('+')[0]}@${domain}`).toString('hex');
}

/** a***@cs.iitb.ac.in: enough to recognise, not to read. */
export function maskEmail(email) {
  const [local, domain] = String(email).trim().toLowerCase().split('@');
  return `${local.slice(0, 1)}***@${domain}`;
}

export class CampusService {
  /** uid → { codeHash, college, emailHash, graduationYear, sentAt, expiresAt, attempts } */
  #pending = new Map();
  /** uid → { day, count }: codes asked for today */
  #sends = new Map();
  #cache = null;
  #computing = null;

  /**
   * @param {object} a
   * @param {import('./profileStore.js').ProfileStore} a.profiles
   * @param {{ enabled: boolean, send(msg): Promise<void> }} a.mailer
   * @param {object} a.out
   * @param {{ now(): number }} a.clock
   * @param {object} a.log
   */
  constructor({ profiles, mailer, out, clock, log }) {
    Object.assign(this, { profiles, mailer, out, clock, log });
  }

  /** Sends a code to a college email. */
  async start(uid, { email, graduationYear }) {
    const p = this.profiles.get(uid);
    if (!p) return ERR.NOT_A_PARTICIPANT;
    const college = collegeOf(email);
    if (!college) return ERR.NOT_COLLEGE_EMAIL;
    const now = this.clock.now();
    if (!graduationYears(now).includes(graduationYear)) return ERR.INVALID_PAYLOAD;
    if (p.campus && now - p.campus.verifiedAt < CAMPUS.CHANGE_MS) return ERR.CAMPUS_CHANGE_COOLDOWN;
    const last = this.#pending.get(uid);
    if (last && now - last.sentAt < CAMPUS.RESEND_MS) return ERR.CAMPUS_WAIT;
    const day = dayOf(now);
    const sends = this.#sends.get(uid);
    const count = sends?.day === day ? sends.count : 0;
    if (count >= CAMPUS.CODES_PER_DAY) return ERR.CAMPUS_CODES_TODAY;
    if (!this.mailer.enabled) return ERR.MAIL_UNAVAILABLE;

    this.#prune(now);
    const code = String(randomInt(0, 10 ** CAMPUS.CODE_DIGITS)).padStart(CAMPUS.CODE_DIGITS, '0');
    // Recorded before sending, so a second click while the mail goes out is refused.
    this.#pending.set(uid, { codeHash: sha256(`${uid}:${code}`), college, emailHash: campusEmailHash(email), graduationYear, sentAt: now, expiresAt: now + CAMPUS.CODE_TTL_MS, attempts: 0 });
    this.#sends.set(uid, { day, count: count + 1 });
    const minutes = CAMPUS.CODE_TTL_MS / 60_000;
    try {
      await this.mailer.send({
        to: email.trim(),
        subject: `${code} is your FireTech campus code`,
        text: `Your FireTech campus code is ${code}.\n\nEnter it in FireTech within ${minutes} minutes to join ${college} on the campus boards.\n\nIf you didn't ask for this, ignore this email: nothing happens without the code.`,
        html: `<p>Your FireTech campus code is</p><p style="font-size:28px;font-weight:bold;letter-spacing:4px">${code}</p><p>Enter it in FireTech within ${minutes} minutes to join <b>${college}</b> on the campus boards.</p><p style="color:#666">If you didn't ask for this, ignore this email: nothing happens without the code.</p>`,
      });
    } catch (err) {
      this.#pending.delete(uid);
      this.log.error('campus code email failed', { uid, college, err });
      return ERR.MAIL_UNAVAILABLE;
    }
    this.out.toUser(uid, S.CAMPUS_CODE_SENT, { email: maskEmail(email), college, expiresInMs: CAMPUS.CODE_TTL_MS, resendInMs: CAMPUS.RESEND_MS });
    return null;
  }

  /** Checks the code; the right one verifies the college. Five wrong tries use the code up. */
  async confirm(uid, { code }) {
    const entry = this.#pending.get(uid);
    const now = this.clock.now();
    if (!entry || now > entry.expiresAt) {
      this.#pending.delete(uid);
      return ERR.CAMPUS_CODE_EXPIRED;
    }
    entry.attempts += 1;
    if (!timingSafeEqual(sha256(`${uid}:${code}`), entry.codeHash)) {
      if (entry.attempts < CAMPUS.CODE_ATTEMPTS) return ERR.CAMPUS_CODE_WRONG;
      this.#pending.delete(uid);
      return ERR.CAMPUS_CODE_EXPIRED;
    }
    this.#pending.delete(uid);
    const campus = { college: entry.college, emailHash: entry.emailHash, graduationYear: entry.graduationYear, verifiedAt: now };
    try {
      await this.profiles.setCampus(uid, campus);
    } catch (err) {
      if (err instanceof DuplicateKeyError) return ERR.CAMPUS_EMAIL_TAKEN;
      throw err;
    }
    this.#cache = null; // the boards may change
    this.log.info('campus verified', { uid, college: entry.college });
    this.out.toUser(uid, S.PROFILE_UPDATE, this.profiles.view(uid));
    this.out.toUser(uid, S.CAMPUS_VERIFIED, { college: entry.college });
    return null;
  }

  /** The three boards (computed at most every 5 minutes) and where you stand. */
  async boards(uid) {
    const view = await this.#boards();
    const p = this.profiles.get(uid);
    const you = p ? { college: p.campus?.college ?? null, rankedMatches: p.rankedMatches ?? 0, needed: CAMPUS.COUNT_AFTER_RANKED, counted: countsForCampus(p) } : null;
    const { endsAt, ...boards } = view; // a duration, not a time: the client's clock may not agree with ours
    this.out.toUser(uid, S.CAMPUS_BOARDS, { ...boards, endsInMs: Math.max(0, endsAt - this.clock.now()), you });
    return null;
  }

  /** A deleted account: no code waiting for it. */
  forget(uid) {
    this.#pending.delete(uid);
    this.#sends.delete(uid);
  }

  async #boards() {
    const now = this.clock.now();
    if (this.#cache && now - this.#cache.at < CAMPUS.BOARD_CACHE_MS) return this.#cache.view;
    this.#computing ??= (async () => {
      try {
        const [players, names] = await Promise.all([this.profiles.campusPlayers(), this.profiles.collegeNames()]);
        const { endsInMs, ...boards } = campusBoards(players, { now });
        const named = (rows) => rows.map((r) => ({ ...r, name: names.get(r.college) ?? r.college }));
        const view = { season: boards.season, endsAt: now + endsInMs, elite: named(boards.elite), activity: named(boards.activity), improved: named(boards.improved) };
        this.#cache = { at: now, view };
        return view;
      } finally {
        this.#computing = null;
      }
    })();
    return this.#computing;
  }

  #prune(now) {
    if (this.#pending.size > 5_000) for (const [uid, e] of this.#pending) if (now > e.expiresAt) this.#pending.delete(uid);
    if (this.#sends.size > 20_000) this.#sends.clear();
  }
}
