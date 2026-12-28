// In-memory repositories with the same interfaces as repos/mongo. Used for local
// development without a database and in tests. Data is lost on restart.
//
// interface UserRepo {
//   create({ uid, email, username, passwordHash }): Promise<User>   // throws DuplicateKeyError
//   findByEmail(email): Promise<User | null>
//   findProfile(uid): Promise<StoredProfile | null>
//   findProfiles(uids): Promise<StoredProfile[]>        // unknown uids are skipped
//   setCharacter(uid, characterId): Promise<void>
//   setPlacement(uid, arena, { level, at }): Promise<void>
//   setFixed(uid, questionIds): Promise<void>            // replaces the list
//   addChapter(uid, key): Promise<void>                  // 'arena:level', once
//   setTrack(uid, trackId | null): Promise<void>
//   setLoadout(uid, abilityIds): Promise<void>
//   buyItem(uid, itemId, price): Promise<boolean>        // false: not enough coins, or already owned; nothing changes
//   setOutfit(uid, outfit): Promise<void>
//   buyRoomCards(uid, count, cost): Promise<boolean>    // false: not enough coins; nothing changes
//   useRoomCard(uid): Promise<void>                      // one card fewer (never below zero)
//   setDaily(uid, daily): Promise<void>                  // today's missions and their progress
//   grant(uid, coins, set, items?, roomCards?): Promise<boolean>  // a reward: coins (Wardrobe items, Room Cards) added and the claim mark set, in one update
//   setPass(uid, pass): Promise<void>                    // Tech Pass progress: { season, xp }
//   setMail(uid, mail, mailGot): Promise<void>           // the inbox and the keys already delivered
//   news(now): Promise<News[]>                           // announcements still running: { id, title, body, coins, sentAt, expiresAt }
//   setPasswordHash(uid, passwordHash): Promise<void>
//   addBlocked(uid, target) / removeBlocked(uid, target): Promise<void>
//   top(board, limit): Promise<StoredProfile[]>          // board 'level': by xp; 'rank': by rating, ranked players only
//   countAbove(board, value): Promise<number>            // players strictly ahead of `value` on that board
// }
// interface FriendRepo {                                 // one link per pair of players
//   list(uid): Promise<{ uid, status: 'friends' | 'incoming' | 'outgoing', since: Date }[]>
//   request(from, to, now): Promise<'sent' | 'accepted' | 'exists'>  // 'accepted': `to` had already asked `from`
//   accept(uid, from, now): Promise<boolean>             // false: no pending request from → uid
//   remove(uid, other): Promise<boolean>                 // unfriend, decline or cancel
// }
// interface ReportRepo {                                 // one report per reporter, player and reason
//   add({ reporter, target, targetUsername, reason, matchId, at }): Promise<boolean>  // false: already reported
//   summary(limit, { all }): Promise<ReportSummary[]>    // most distinct reporters first; reviewed ones only with `all`
//   dismiss(target, now): Promise<number>                 // marks that player's open reports reviewed
// }
// interface ModerationRepo {                             // what moderators did; the server applies new entries live
//   record({ uid, action, detail, at }): Promise<void>
//   pending(limit): Promise<{ id, uid, action, detail }[]>  // not yet applied by the running server, oldest first
//   markApplied(ids, now): Promise<void>
//   history(uid): Promise<{ action, detail, at }[]>
// }
// ReportSummary = { target, username, reporters, reasons: { [reason]: count }, matchIds, messages: [{ at, channel, text }], lastAt }
// interface RefreshTokenRepo {
//   insert({ hash, uid, username, family, expiresAt }): Promise<void>
//   markUsed(hash, now): Promise<{ status: 'fresh' | 'reused' | 'missing', token? }>
//   revokeFamily(family): Promise<void>
//   revokeUser(uid): Promise<void>                       // every sign-in of that player
// }
// interface ResetTokenRepo {                             // password-reset links; only a SHA-256 of the token is stored
//   insert({ hash, uid, email, expiresAt }): Promise<void>
//   consume(hash, now): Promise<{ uid, email } | null>   // atomic: unused and unexpired, then marked used
//   removeUser(uid): Promise<void>
// }
import { summarizeCheatFlags } from '../game/cheatSignals.js';
import { DEFAULT_CHARACTER_ID, START_RATING } from '@firetech/shared/constants';

export class DuplicateKeyError extends Error {
  constructor(field) {
    super(`duplicate ${field}`);
    this.field = field; // 'uid' | 'email' | 'username'
  }
}

/** Profile fields every account starts with. Level is derived from xp, never stored. */
export const NEW_PROFILE = Object.freeze({
  xp: 0,
  coins: 0,
  rating: START_RATING,
  rankedMatches: 0,
  matchesPlayed: 0,
  wins: 0,
  mvps: 0, // matches finished as MVP (the result screen's star player)
  characterId: DEFAULT_CHARACTER_ID,
  blocked: Object.freeze([]),
  suspendedUntil: null, // a Date while a moderator has suspended the account
  placements: Object.freeze({}), // arena → { level, at }: placement test results
  fixed: Object.freeze([]), // question ids missed in a match, then got right in practice (newest last, capped)
  chapters: Object.freeze([]), // chapters passed in practice, as 'arena:level' (learning tracks)
  track: null, // the learning track followed, or null
  loadout: Object.freeze([]), // Knowledge Abilities brought to casual matches (up to two ids)
  owned: Object.freeze([]), // Wardrobe items bought in the Store
  roomCards: 0, // Room Cards bought in the Store: one starts one Custom Room match
  outfit: Object.freeze({}), // what the character wears: slot → item id
  daily: null, // today's missions: { day, ids, progress, claimed, bonus, arenas }
  login: null, // the login calendar: { last: 'YYYY-MM-DD', streak: 1..7 }
  mail: Object.freeze([]), // the Mail inbox, newest first: { id, kind, title, body, coins, sentAt, expiresAt, read, claimed }
  mailGot: Object.freeze([]), // keys of mails already delivered (welcome, level-10, news-…), so none comes twice
  pass: null, // Tech Pass progress this season: { season: 's1', xp }
  passClaimed: Object.freeze([]), // Tech Pass tiers whose reward was taken (that season's)
  showdown: null, // Daily Showdown streak: { day, count, best, shield }, or null before the first one
  campus: null, // Campus Wars: { college, emailHash, graduationYear, verifiedAt } once a college email is verified
  card: null, // public Proof-of-Skill card: { id, since }, or null while it is private
  season: null, // this season's record: { id: '2026-Q4', matches, ratingStart }
  lastRankedAt: null, // when the last ranked match ended (ms): "active" on the campus boards
  winMonths: Object.freeze({}), // Victory Badges: 'YYYY-MM' (India time) → matches won that month
});

export const PROFILE_FIELDS = Object.keys(NEW_PROFILE);
const pick = (doc) => Object.fromEntries(['uid', 'username', ...PROFILE_FIELDS].map((k) => [k, structuredClone(doc[k])]));

export class MemoryUserRepo {
  #byUid = new Map();

  async create({ uid, email, username, passwordHash }) {
    for (const u of this.#byUid.values()) {
      if (u.email === email) throw new DuplicateKeyError('email');
      if (u.usernameKey === username.toLowerCase()) throw new DuplicateKeyError('username');
    }
    if (this.#byUid.has(uid)) throw new DuplicateKeyError('uid');
    const user = { uid, email, username, usernameKey: username.toLowerCase(), passwordHash, createdAt: new Date(), ...structuredClone(NEW_PROFILE) };
    this.#byUid.set(uid, user);
    return { uid, email, username };
  }

  async findByEmail(email) {
    for (const u of this.#byUid.values()) if (u.email === email) return { uid: u.uid, username: u.username, passwordHash: u.passwordHash, suspendedUntil: u.suspendedUntil ?? null };
    return null;
  }

  async findProfile(uid) {
    const u = this.#byUid.get(uid);
    return u ? pick(u) : null;
  }

  /** What account settings need to check a password. */
  async findAuth(uid) {
    const u = this.#byUid.get(uid);
    return u ? { uid: u.uid, email: u.email, username: u.username, passwordHash: u.passwordHash } : null;
  }

  /** Deletes the account, and its uid from everyone's block list. */
  async remove(uid) {
    this.#byUid.delete(uid);
    for (const u of this.#byUid.values()) if (u.blocked.includes(uid)) u.blocked = u.blocked.filter((b) => b !== uid);
  }

  async findProfiles(uids) {
    return uids.map((uid) => this.#byUid.get(uid)).filter(Boolean).map(pick);
  }

  async addBlocked(uid, target) {
    const u = this.#byUid.get(uid);
    if (u && !u.blocked.includes(target)) u.blocked = [...u.blocked, target];
  }

  async removeBlocked(uid, target) {
    const u = this.#byUid.get(uid);
    if (u) u.blocked = u.blocked.filter((b) => b !== target);
  }

  /** Test helper standing in for a moderator's database change. */
  _set(uid, fields) {
    Object.assign(this.#byUid.get(uid), fields);
  }

  async setPasswordHash(uid, passwordHash) {
    const u = this.#byUid.get(uid);
    if (u) u.passwordHash = passwordHash;
  }

  async setCharacter(uid, characterId) {
    const u = this.#byUid.get(uid);
    if (u) u.characterId = characterId;
  }

  async setFixed(uid, ids) {
    const u = this.#byUid.get(uid);
    if (u) u.fixed = [...ids];
  }

  async addChapter(uid, key) {
    const u = this.#byUid.get(uid);
    if (u && !u.chapters.includes(key)) u.chapters = [...u.chapters, key];
  }

  async setTrack(uid, track) {
    const u = this.#byUid.get(uid);
    if (u) u.track = track;
  }

  async setLoadout(uid, loadout) {
    const u = this.#byUid.get(uid);
    if (u) u.loadout = [...loadout];
  }

  async buyItem(uid, itemId, price) {
    const u = this.#byUid.get(uid);
    if (!u || u.coins < price || u.owned.includes(itemId)) return false;
    u.coins -= price;
    u.owned = [...u.owned, itemId];
    return true;
  }

  async setOutfit(uid, outfit) {
    const u = this.#byUid.get(uid);
    if (u) u.outfit = { ...outfit };
  }

  async setDaily(uid, daily) {
    const u = this.#byUid.get(uid);
    if (u) u.daily = structuredClone(daily);
  }

  async grant(uid, coins, set, items = [], roomCards = 0) {
    const u = this.#byUid.get(uid);
    if (!u) return false;
    u.coins += coins;
    u.roomCards = (u.roomCards ?? 0) + roomCards;
    Object.assign(u, structuredClone(set));
    if (items.length) u.owned = [...new Set([...(u.owned ?? []), ...items])];
    return true;
  }

  async buyRoomCards(uid, count, cost) {
    const u = this.#byUid.get(uid);
    if (!u || u.coins < cost) return false;
    u.coins -= cost;
    u.roomCards = (u.roomCards ?? 0) + count;
    return true;
  }

  async useRoomCard(uid) {
    const u = this.#byUid.get(uid);
    if (u && u.roomCards > 0) u.roomCards -= 1;
  }

  async setPass(uid, pass) {
    const u = this.#byUid.get(uid);
    if (u) u.pass = structuredClone(pass);
  }

  async setPlacement(uid, arena, placement) {
    const u = this.#byUid.get(uid);
    if (u) u.placements = { ...u.placements, [arena]: { ...placement } };
  }

  /** One college email, one account: a second account with the same email is refused. */
  async setCampus(uid, campus) {
    for (const u of this.#byUid.values()) if (u.uid !== uid && u.campus?.emailHash === campus.emailHash) throw new DuplicateKeyError('campusEmail');
    const u = this.#byUid.get(uid);
    if (u) u.campus = { ...campus };
  }

  async setCard(uid, card) {
    const u = this.#byUid.get(uid);
    if (u) u.card = card ? { ...card } : null;
  }

  async uidForCard(id) {
    for (const u of this.#byUid.values()) if (u.card?.id === id) return u.uid;
    return null;
  }

  /** Everyone verified, with what the campus boards read. */
  async campusPlayers() {
    return [...this.#byUid.values()].filter((u) => u.campus?.college).map(pick);
  }

  /** College display names set by `npm run college` (Mongo only): domain → name. */
  async collegeNames() {
    return new Map();
  }

  #news = [];

  async setMail(uid, mail, mailGot) {
    const u = this.#byUid.get(uid);
    if (u) Object.assign(u, structuredClone({ mail, mailGot }));
  }

  async news(now) {
    return structuredClone(this.#news.filter((n) => n.expiresAt > now));
  }

  /** Tests (and `npm run announce` without a database): post an announcement. */
  addNews(news) {
    this.#news.push(structuredClone(news));
  }

  async top(board, limit) {
    return [...this.#byUid.values()].filter(onBoard(board)).sort(byBoard(board)).slice(0, limit).map(pick);
  }

  async countAbove(board, value) {
    const field = BOARD_FIELD[board];
    return [...this.#byUid.values()].filter((u) => onBoard(board)(u) && u[field] > value).length;
  }
}

/** The profile field each leaderboard sorts by. */
export const BOARD_FIELD = Object.freeze({ level: 'xp', rank: 'rating' });
/** Who appears on a board: everyone for level; only players with a ranked match for rank. */
export const onBoard = (board) => (p) => (board === 'rank' ? p.rankedMatches > 0 : true);
/** Highest first; ties go to whoever has played less (got there faster), then by uid so the order is stable. */
export const byBoard = (board) => (a, b) =>
  b[BOARD_FIELD[board]] - a[BOARD_FIELD[board]] || a.matchesPlayed - b.matchesPlayed || (a.uid < b.uid ? -1 : 1);

/** Both orders of a pair map to one key, so a pair can never have two links. */
export const pairKey = (a, b) => (a < b ? `${a}:${b}` : `${b}:${a}`);

/** A stored link as the player `uid` sees it. */
export function friendView(uid, link) {
  const other = link.users[0] === uid ? link.users[1] : link.users[0];
  if (link.status === 'accepted') return { uid: other, status: 'friends', since: link.acceptedAt };
  return { uid: other, status: link.from === uid ? 'outgoing' : 'incoming', since: link.createdAt };
}

export class MemoryFriendRepo {
  #links = new Map(); // pairKey → { users: [a, b], from, status: 'pending' | 'accepted', createdAt, acceptedAt }

  async list(uid) {
    const out = [];
    for (const link of this.#links.values()) if (link.users.includes(uid)) out.push(friendView(uid, link));
    return out;
  }

  async request(from, to, now) {
    const key = pairKey(from, to);
    const link = this.#links.get(key);
    if (!link) {
      this.#links.set(key, { users: [from, to].sort(), from, status: 'pending', createdAt: new Date(now), acceptedAt: null });
      return 'sent';
    }
    if (link.status === 'pending' && link.from === to) {
      Object.assign(link, { status: 'accepted', acceptedAt: new Date(now) });
      return 'accepted';
    }
    return 'exists';
  }

  async accept(uid, from, now) {
    const link = this.#links.get(pairKey(uid, from));
    if (!link || link.status !== 'pending' || link.from !== from) return false;
    Object.assign(link, { status: 'accepted', acceptedAt: new Date(now) });
    return true;
  }

  async remove(uid, other) {
    return this.#links.delete(pairKey(uid, other));
  }

  /** Every link the player is in, for a deleted account. Resolves to the other players. */
  async removeUser(uid) {
    const others = [];
    for (const [key, link] of this.#links) {
      if (!link.users.includes(uid)) continue;
      others.push(link.users.find((u) => u !== uid));
      this.#links.delete(key);
    }
    return others;
  }
}

export const reportKey = ({ reporter, target, reason }) => `${reporter}:${target}:${reason}`;

/** Groups reports by reported player, most distinct reporters first. Shared by both repos. */
export function summarizeReports(reports, limit) {
  const byTarget = new Map();
  for (const r of reports) {
    const s = byTarget.get(r.target) ?? { target: r.target, username: r.targetUsername, reporterSet: new Set(), reasons: {}, matchIds: new Set(), lines: new Map(), lastAt: r.at };
    s.reporterSet.add(r.reporter);
    for (const m of r.messages ?? []) s.lines.set(`${+m.at}:${m.text}`, m); // reporters of one chat send the same lines
    s.reasons[r.reason] = (s.reasons[r.reason] ?? 0) + 1;
    if (r.matchId) s.matchIds.add(r.matchId);
    if (r.at >= s.lastAt) Object.assign(s, { lastAt: r.at, username: r.targetUsername });
    byTarget.set(r.target, s);
  }
  return [...byTarget.values()]
    .map(({ reporterSet, matchIds, lines, ...s }) => ({ ...s, reporters: reporterSet.size, matchIds: [...matchIds], messages: [...lines.values()].sort((a, b) => a.at - b.at).slice(-10) }))
    .sort((a, b) => b.reporters - a.reporters || b.lastAt - a.lastAt)
    .slice(0, limit);
}

export class MemoryReportRepo {
  #reports = new Map();

  async add(report) {
    const key = reportKey(report);
    if (this.#reports.has(key)) return false;
    this.#reports.set(key, { ...structuredClone(report), reviewedAt: null });
    return true;
  }

  async summary(limit = 50, { all = false } = {}) {
    return summarizeReports([...this.#reports.values()].filter((r) => all || !r.reviewedAt), limit);
  }

  async dismiss(target, now) {
    let n = 0;
    for (const r of this.#reports.values()) if (r.target === target && !r.reviewedAt) (r.reviewedAt = now), n++;
    return n;
  }

  /** Reports by or about a deleted account. */
  async removeUser(uid) {
    for (const [key, r] of this.#reports) if (r.reporter === uid || r.target === uid) this.#reports.delete(key);
  }
}

/** Profile likes (services/likeService.js): one vote per player per profile. */
export class MemoryLikeRepo {
  /** 'from:to' → { from, to, value, at } */
  #votes = new Map();

  /** value 1 or -1 sets the vote, 0 takes it back. */
  async set(from, to, value, at) {
    const key = `${from}:${to}`;
    if (value) this.#votes.set(key, { from, to, value, at });
    else this.#votes.delete(key);
  }

  async counts(to) {
    let likes = 0;
    let dislikes = 0;
    for (const v of this.#votes.values()) if (v.to === to) v.value > 0 ? likes++ : dislikes++;
    return { likes, dislikes };
  }

  async mine(from, to) {
    return this.#votes.get(`${from}:${to}`)?.value ?? 0;
  }

  /** A deleted account: its votes and the votes on it. */
  async removeUser(uid) {
    for (const [key, v] of this.#votes) if (v.from === uid || v.to === uid) this.#votes.delete(key);
  }
}

/** Saved cheat signals (game/cheatSignals.js), one per match and player, so a retried write changes nothing. */
/** Site statistics per UTC day (services/siteStats.js). */
export class MemoryDailyStatsRepo {
  #days = new Map();

  /** @param {Map<string, Object<string, number>>} batch day → counter → amount */
  async inc(batch) {
    for (const [day, counts] of batch) {
      const row = this.#days.get(day) ?? { day, views: 0, visitors: 0, players: 0, signups: 0, matches: 0 };
      for (const [k, n] of Object.entries(counts)) row[k] = (row[k] ?? 0) + n;
      this.#days.set(day, row);
    }
  }

  /** The latest `days` days that have any counts, newest first. */
  async recent(days) {
    return [...this.#days.values()].sort((a, b) => b.day.localeCompare(a.day)).slice(0, days).map((r) => ({ ...r }));
  }
}

export class MemoryCheatFlagRepo {
  #flags = new Map();

  async add(flags) {
    for (const f of flags) {
      const key = `${f.matchId}:${f.uid}`;
      if (!this.#flags.has(key)) this.#flags.set(key, { ...structuredClone(f), reviewedAt: null });
    }
  }

  async summary(limit = 50, { all = false } = {}) {
    return summarizeCheatFlags([...this.#flags.values()].filter((f) => all || !f.reviewedAt), limit);
  }

  async forPlayer(uid, limit = 20) {
    return [...this.#flags.values()].filter((f) => f.uid === uid).sort((a, b) => b.at - a.at).slice(0, limit);
  }

  async dismiss(uid, now) {
    let n = 0;
    for (const f of this.#flags.values()) if (f.uid === uid && !f.reviewedAt) (f.reviewedAt = now), n++;
    return n;
  }

  async removeUser(uid) {
    for (const [key, f] of this.#flags) if (f.uid === uid) this.#flags.delete(key);
  }
}

export class MemoryModerationRepo {
  #actions = [];

  async record({ uid, action, detail = {}, at }) {
    this.#actions.push({ id: String(this.#actions.length + 1), uid, action, detail: structuredClone(detail), at, appliedAt: null });
  }

  async pending(limit = 100) {
    return this.#actions.filter((a) => !a.appliedAt).slice(0, limit).map(({ id, uid, action, detail }) => ({ id, uid, action, detail }));
  }

  async markApplied(ids, now) {
    for (const a of this.#actions) if (ids.includes(a.id)) a.appliedAt = now;
  }

  async history(uid) {
    return this.#actions.filter((a) => a.uid === uid).map(({ action, detail, at }) => ({ action, detail, at }));
  }
}

export class MemoryRefreshTokenRepo {
  #tokens = new Map();

  async insert({ hash, uid, username, family, expiresAt }) {
    this.#tokens.set(hash, { hash, uid, username, family, expiresAt, usedAt: null });
  }

  async markUsed(hash, now) {
    const t = this.#tokens.get(hash);
    if (!t) return { status: 'missing' };
    if (t.usedAt === null) {
      t.usedAt = now;
      return { status: 'fresh', token: { ...t, usedAt: null } };
    }
    return { status: 'reused', token: { ...t } };
  }

  async revokeFamily(family) {
    for (const [hash, t] of this.#tokens) if (t.family === family) this.#tokens.delete(hash);
  }

  async revokeUser(uid) {
    for (const [hash, t] of this.#tokens) if (t.uid === uid) this.#tokens.delete(hash);
  }

  get size() {
    return this.#tokens.size;
  }
}

export class MemoryResetTokenRepo {
  #tokens = new Map();

  async insert({ hash, uid, email, expiresAt }) {
    this.#tokens.set(hash, { uid, email, expiresAt, usedAt: null });
  }

  async consume(hash, now) {
    const t = this.#tokens.get(hash);
    if (!t || t.usedAt || t.expiresAt <= now) return null;
    t.usedAt = now;
    return { uid: t.uid, email: t.email };
  }

  async removeUser(uid) {
    for (const [hash, t] of this.#tokens) if (t.uid === uid) this.#tokens.delete(hash);
  }
}

/** Vote counts and the status they lead to: three approvals → ready for the moderator, three rejections → rejected. */
export function tallyVotes(votes, status, { approvals: needApprovals, rejections: needRejections }) {
  const approvals = votes.filter((v) => v.verdict === 'approve').length;
  const rejections = votes.filter((v) => v.verdict === 'reject').length;
  const next = status !== 'pending' ? status : approvals >= needApprovals ? 'ready' : rejections >= needRejections ? 'rejected' : 'pending';
  return { approvals, rejections, status: next };
}

/**
 * Community Questions (shared/constants/community.js):
 *   add(doc), countSince(author, since), mine(author, limit), acceptedCount(author),
 *   nextForReview(uid, { arena }), vote(id, uid, { verdict, reason, at }, thresholds),
 *   byStatus(status, limit), get(id), decide(id, status, { note, at }), accepted(), acceptedSince(at), removeUser(uid)
 */
export class MemoryCommunityRepo {
  #docs = new Map();

  async add(doc) {
    this.#docs.set(doc.id, { ...structuredClone(doc), status: 'pending', votes: [], approvals: 0, rejections: 0, decidedAt: null, note: null });
    return structuredClone(this.#docs.get(doc.id));
  }

  async countSince(author, since) {
    return [...this.#docs.values()].filter((d) => d.author === author && d.createdAt >= since).length;
  }

  async mine(author, limit) {
    return [...this.#docs.values()].filter((d) => d.author === author).sort((a, b) => b.createdAt - a.createdAt).slice(0, limit).map((d) => structuredClone(d));
  }

  async acceptedCount(author) {
    return [...this.#docs.values()].filter((d) => d.author === author && d.status === 'accepted').length;
  }

  async nextForReview(uid, { arena } = {}) {
    const open = [...this.#docs.values()]
      .filter((d) => d.status === 'pending' && d.author !== uid && !d.votes.some((v) => v.uid === uid) && (!arena || d.arena === arena))
      .sort((a, b) => a.createdAt - b.createdAt);
    return open[0] ? structuredClone(open[0]) : null;
  }

  async vote(id, uid, { verdict, reason = null, at }, thresholds) {
    const d = this.#docs.get(id);
    if (!d || d.status !== 'pending' || d.author === uid || d.votes.some((v) => v.uid === uid)) return null;
    d.votes.push({ uid, verdict, reason, at });
    Object.assign(d, tallyVotes(d.votes, d.status, thresholds));
    return structuredClone(d);
  }

  async byStatus(status, limit) {
    return [...this.#docs.values()].filter((d) => d.status === status).sort((a, b) => a.createdAt - b.createdAt).slice(0, limit).map((d) => structuredClone(d));
  }

  async get(id) {
    const d = this.#docs.get(id);
    return d ? structuredClone(d) : null;
  }

  /** The moderator's word: accepted or rejected, from pending or ready only. */
  async decide(id, status, { note = null, at }) {
    const d = this.#docs.get(id);
    if (!d || !['pending', 'ready'].includes(d.status)) return null;
    Object.assign(d, { status, note, decidedAt: at });
    return structuredClone(d);
  }

  async accepted() {
    return [...this.#docs.values()].filter((d) => d.status === 'accepted').map((d) => structuredClone(d));
  }

  async acceptedSince(at) {
    return [...this.#docs.values()].filter((d) => d.status === 'accepted' && d.decidedAt > at).map((d) => structuredClone(d));
  }

  /** A deleted account: its open and rejected questions go, accepted ones stay without credit, and its votes are taken back. */
  async removeUser(uid) {
    for (const [id, d] of this.#docs) {
      if (d.author === uid && d.status !== 'accepted') this.#docs.delete(id);
      else {
        if (d.author === uid) d.author = null;
        if (d.votes.some((v) => v.uid === uid)) {
          d.votes = d.votes.filter((v) => v.uid !== uid);
          Object.assign(d, tallyVotes(d.votes, 'pending', { approvals: Infinity, rejections: Infinity }), { status: d.status });
        }
      }
    }
  }
}
