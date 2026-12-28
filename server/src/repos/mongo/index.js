// MongoDB (Atlas) repositories: the same interfaces as repos/memory.js and
// services/persistence.js, backed by Mongoose.
import mongoose from 'mongoose';
import { seasonOf, winMonthOf } from '@firetech/shared/constants';
import { bindModels } from './models.js';
import { opponentsFrom, answersFrom, showdownRowsFrom, warRowsFrom, ratedRowsFrom } from '../../services/persistence.js';
import { summarizeCheatFlags } from '../../game/cheatSignals.js';
import { DuplicateKeyError, PROFILE_FIELDS, pairKey, friendView, BOARD_FIELD, reportKey, summarizeReports } from '../memory.js';

const PROFILE_PROJECTION = ['uid', 'username', ...PROFILE_FIELDS].join(' ');
/** Mongoose drops empty objects on save (minimize), so a user who never took a placement test has no field. */
const withDefaults = (doc) => ({ ...doc, placements: doc.placements ?? {}, fixed: doc.fixed ?? [], chapters: doc.chapters ?? [], track: doc.track ?? null, loadout: doc.loadout ?? [], owned: doc.owned ?? [], outfit: doc.outfit ?? {}, mail: doc.mail ?? [], mailGot: doc.mailGot ?? [], mvps: doc.mvps ?? 0, roomCards: doc.roomCards ?? 0, pass: doc.pass ?? null, passClaimed: doc.passClaimed ?? [], daily: doc.daily ?? null, login: doc.login ?? null, showdown: doc.showdown ?? null, campus: doc.campus ?? null, card: doc.card ?? null, season: doc.season ?? null, lastRankedAt: doc.lastRankedAt ?? null });

/** Opens a dedicated connection and makes sure the indexes exist. */
export async function connectMongo(uri, { log } = {}) {
  const conn = mongoose.createConnection(uri, {
    serverSelectionTimeoutMS: 10_000,
    maxPoolSize: 10, // M0 allows 500 connections; one process needs few
    autoIndex: false,
  });
  await conn.asPromise();
  const models = bindModels(conn);
  await Promise.all(Object.values(models).map((m) => m.syncIndexes()));
  conn.on('disconnected', () => log?.warn('mongodb disconnected'));
  conn.on('reconnected', () => log?.info('mongodb reconnected'));
  conn.on('error', (err) => log?.error('mongodb error', { err }));
  return {
    conn,
    models,
    users: new MongoUserRepo(models),
    refreshTokens: new MongoRefreshTokenRepo(models),
    friends: new MongoFriendRepo(models),
    reports: new MongoReportRepo(models),
    likes: new MongoLikeRepo(models),
    resetTokens: new MongoResetTokenRepo(models),
    moderation: new MongoModerationRepo(models),
    cheatFlags: new MongoCheatFlagRepo(models),
    dailyStats: new MongoDailyStatsRepo(models),
    community: new MongoCommunityRepo(models),
    persistence: new MongoPersistence(conn, models),
    close: () => conn.close(),
  };
}

function duplicateField(err) {
  if (err?.code !== 11000) return null;
  const key = Object.keys(err.keyPattern ?? err.keyValue ?? {})[0];
  return { usernameKey: 'username', email: 'email', uid: 'uid', _id: '_id' }[key] ?? key;
}

export class MongoUserRepo {
  constructor({ User, College, News }) {
    this.User = User;
    this.College = College;
    this.News = News;
  }

  async setMail(uid, mail, mailGot) {
    await this.User.updateOne({ uid }, { $set: { mail, mailGot } });
  }

  /** Announcements still running, from the { expiresAt: 1 } index. */
  async news(now) {
    const docs = await this.News.find({ expiresAt: { $gt: now } }).sort({ sentAt: -1 }).limit(20).lean();
    return docs.map(({ _id, ...n }) => ({ id: _id, ...n }));
  }

  /** The unique { 'campus.emailHash': 1 } index makes "one email, one account" hold under races too. */
  async setCampus(uid, campus) {
    try {
      await this.User.updateOne({ uid }, { $set: { campus } });
    } catch (err) {
      if (err?.code === 11000) throw new DuplicateKeyError('campusEmail');
      throw err;
    }
  }

  /** A public Proof-of-Skill card: { id, since }, or null to take it down. */
  async setCard(uid, card) {
    await this.User.updateOne({ uid }, { $set: { card } });
  }

  /** Whose card `id` is, from the unique partial { 'card.id': 1 } index. */
  async uidForCard(id) {
    const doc = await this.User.findOne({ 'card.id': id }, 'uid').lean();
    return doc?.uid ?? null;
  }

  /** Served by the partial { 'campus.college': 1 } index: verified players only. */
  async campusPlayers() {
    const docs = await this.User.find({ 'campus.college': { $type: 'string' } }, 'uid username campus rating rankedMatches lastRankedAt season').lean();
    return docs.map(({ _id, ...doc }) => doc);
  }

  async collegeNames() {
    const docs = await this.College.find({}).lean();
    return new Map(docs.map((d) => [d._id, d.name]));
  }

  async create({ uid, email, username, passwordHash }) {
    try {
      await this.User.create({ uid, email, username, usernameKey: username.toLowerCase(), passwordHash });
      return { uid, email, username };
    } catch (err) {
      const field = duplicateField(err);
      if (field) throw new DuplicateKeyError(field);
      throw err;
    }
  }

  async findByEmail(email) {
    return this.User.findOne({ email }, '-_id uid username passwordHash suspendedUntil').lean();
  }

  async addBlocked(uid, target) {
    await this.User.updateOne({ uid }, { $addToSet: { blocked: target } });
  }

  async removeBlocked(uid, target) {
    await this.User.updateOne({ uid }, { $pull: { blocked: target } });
  }

  async setPasswordHash(uid, passwordHash) {
    await this.User.updateOne({ uid }, { $set: { passwordHash } });
  }

  async findAuth(uid) {
    return this.User.findOne({ uid }, '-_id uid email username passwordHash').lean();
  }

  /** Deletes the account, and its uid from everyone's block list (rare: a scan is fine). */
  async remove(uid) {
    await this.User.deleteOne({ uid });
    await this.User.updateMany({ blocked: uid }, { $pull: { blocked: uid } });
  }

  async findProfile(uid) {
    const doc = await this.User.findOne({ uid }, PROFILE_PROJECTION).lean();
    if (!doc) return null;
    delete doc._id;
    return withDefaults(doc);
  }

  async findProfiles(uids) {
    if (!uids.length) return [];
    const docs = await this.User.find({ uid: { $in: uids } }, PROFILE_PROJECTION).lean();
    return docs.map(({ _id, ...doc }) => withDefaults(doc));
  }

  async setFixed(uid, ids) {
    await this.User.updateOne({ uid }, { $set: { fixed: ids } });
  }

  async addChapter(uid, key) {
    await this.User.updateOne({ uid }, { $addToSet: { chapters: key } });
  }

  async setTrack(uid, track) {
    await this.User.updateOne({ uid }, { $set: { track } });
  }

  async setLoadout(uid, loadout) {
    await this.User.updateOne({ uid }, { $set: { loadout } });
  }

  /** Coins down and the item owned in one atomic update; refused (false) if the balance is short or it is owned. */
  async buyItem(uid, itemId, price) {
    const r = await this.User.updateOne({ uid, coins: { $gte: price }, owned: { $ne: itemId } }, { $inc: { coins: -price }, $addToSet: { owned: itemId } });
    return r.modifiedCount === 1;
  }

  async setOutfit(uid, outfit) {
    await this.User.updateOne({ uid }, { $set: { outfit } });
  }

  async setDaily(uid, daily) {
    await this.User.updateOne({ uid }, { $set: { daily } });
  }

  /** A reward: coins in and the claim mark ({ daily } or { login }) set in one update. */
  async grant(uid, coins, set, items = [], roomCards = 0) {
    const update = { $inc: { coins, ...(roomCards ? { roomCards } : {}) }, $set: set };
    if (items.length) update.$addToSet = { owned: { $each: items } }; // never $set: a Store buy may land meanwhile
    const r = await this.User.updateOne({ uid }, update);
    return r.matchedCount === 1;
  }

  async buyRoomCards(uid, count, cost) {
    const r = await this.User.updateOne({ uid, coins: { $gte: cost } }, { $inc: { coins: -cost, roomCards: count } });
    return r.modifiedCount === 1;
  }

  async useRoomCard(uid) {
    await this.User.updateOne({ uid, roomCards: { $gt: 0 } }, { $inc: { roomCards: -1 } });
  }

  async setPass(uid, pass) {
    await this.User.updateOne({ uid }, { $set: { pass } });
  }

  async setPlacement(uid, arena, { level, at }) {
    await this.User.updateOne({ uid }, { $set: { [`placements.${arena}`]: { level, at } } });
  }

  async setCharacter(uid, characterId) {
    await this.User.updateOne({ uid }, { $set: { characterId } });
  }

  async top(board, limit) {
    const field = BOARD_FIELD[board];
    const filter = board === 'rank' ? { rankedMatches: { $gt: 0 } } : {};
    const docs = await this.User.find(filter, PROFILE_PROJECTION).sort({ [field]: -1, matchesPlayed: 1, uid: 1 }).limit(limit).lean();
    return docs.map(({ _id, ...doc }) => doc);
  }

  async countAbove(board, value) {
    const field = BOARD_FIELD[board];
    const filter = board === 'rank' ? { rankedMatches: { $gt: 0 } } : {};
    return this.User.countDocuments({ ...filter, [field]: { $gt: value } });
  }
}

const fromCommunity = ({ _id, ...doc }) => ({ id: _id, ...doc });

export class MongoCommunityRepo {
  constructor({ CommunityQuestion }) {
    this.Q = CommunityQuestion;
  }

  async add({ id, ...doc }) {
    const created = await this.Q.create({ _id: id, ...doc, status: 'pending', votes: [], approvals: 0, rejections: 0, decidedAt: null, note: null });
    return fromCommunity(created.toObject());
  }

  async countSince(author, since) {
    return this.Q.countDocuments({ author, createdAt: { $gte: since } });
  }

  async mine(author, limit) {
    return (await this.Q.find({ author }).sort({ createdAt: -1 }).limit(limit).lean()).map(fromCommunity);
  }

  async acceptedCount(author) {
    return this.Q.countDocuments({ author, status: 'accepted' });
  }

  /** The oldest open question this reviewer didn't write and hasn't voted on. */
  async nextForReview(uid, { arena } = {}) {
    const doc = await this.Q.findOne({ status: 'pending', author: { $ne: uid }, 'votes.uid': { $ne: uid }, ...(arena ? { arena } : {}) })
      .sort({ createdAt: 1 })
      .lean();
    return doc ? fromCommunity(doc) : null;
  }

  /** One vote per reviewer, never on your own, and the counts and status in the same atomic write. */
  async vote(id, uid, { verdict, reason = null, at }, { approvals, rejections }) {
    const vote = { uid, verdict, reason, at };
    const count = (v) => ({ $size: { $filter: { input: '$votes', cond: { $eq: ['$$this.verdict', v] } } } });
    const doc = await this.Q.findOneAndUpdate(
      { _id: id, status: 'pending', author: { $ne: uid }, 'votes.uid': { $ne: uid } },
      [
        { $set: { votes: { $concatArrays: ['$votes', [{ $literal: vote }]] } } },
        { $set: { approvals: count('approve'), rejections: count('reject') } },
        { $set: { status: { $cond: [{ $gte: ['$approvals', approvals] }, 'ready', { $cond: [{ $gte: ['$rejections', rejections] }, 'rejected', '$status'] }] } } },
      ],
      { returnDocument: 'after', lean: true, updatePipeline: true },
    );
    return doc ? fromCommunity(doc) : null;
  }

  async byStatus(status, limit) {
    return (await this.Q.find({ status }).sort({ createdAt: 1 }).limit(limit).lean()).map(fromCommunity);
  }

  async get(id) {
    const doc = await this.Q.findById(id).lean();
    return doc ? fromCommunity(doc) : null;
  }

  async decide(id, status, { note = null, at }) {
    const doc = await this.Q.findOneAndUpdate({ _id: id, status: { $in: ['pending', 'ready'] } }, { $set: { status, note, decidedAt: at } }, { returnDocument: 'after', lean: true });
    return doc ? fromCommunity(doc) : null;
  }

  async accepted() {
    return (await this.Q.find({ status: 'accepted' }).lean()).map(fromCommunity);
  }

  async acceptedSince(at) {
    return (await this.Q.find({ status: 'accepted', decidedAt: { $gt: at } }).lean()).map(fromCommunity);
  }

  async removeUser(uid) {
    await this.Q.deleteMany({ author: uid, status: { $ne: 'accepted' } });
    await this.Q.updateMany({ author: uid }, { $set: { author: null } });
    const count = (v) => ({ $size: { $filter: { input: '$votes', cond: { $eq: ['$$this.verdict', v] } } } });
    await this.Q.updateMany({ 'votes.uid': uid }, [
      { $set: { votes: { $filter: { input: '$votes', cond: { $ne: ['$$this.uid', uid] } } } } },
      { $set: { approvals: count('approve'), rejections: count('reject') } },
    ], { updatePipeline: true });
  }
}

export class MongoLikeRepo {
  constructor({ Like }) {
    this.Like = Like;
  }

  /** value 1 or -1 sets the vote, 0 takes it back. */
  async set(from, to, value, at) {
    const _id = `${from}:${to}`;
    if (!value) return void (await this.Like.deleteOne({ _id }));
    try {
      await this.Like.updateOne({ _id }, { $set: { from, to, value, at } }, { upsert: true });
    } catch (err) {
      if (err?.code !== 11000) throw err;
      await this.Like.updateOne({ _id }, { $set: { value, at } }); // two taps at once: the other one created it
    }
  }

  async counts(to) {
    const [likes, dislikes] = await Promise.all([this.Like.countDocuments({ to, value: 1 }), this.Like.countDocuments({ to, value: -1 })]);
    return { likes, dislikes };
  }

  async mine(from, to) {
    return (await this.Like.findById(`${from}:${to}`, 'value').lean())?.value ?? 0;
  }

  async removeUser(uid) {
    await this.Like.deleteMany({ $or: [{ from: uid }, { to: uid }] });
  }
}

export class MongoReportRepo {
  constructor({ Report }) {
    this.Report = Report;
  }

  async add(report) {
    try {
      await this.Report.create({ _id: reportKey(report), ...report, matchId: report.matchId ?? null });
      return true;
    } catch (err) {
      if (err?.code === 11000) return false;
      throw err;
    }
  }

  /** Reads the most recent reports and groups them in process: a moderator tool, not a hot path. */
  async summary(limit = 50, { all = false } = {}) {
    const recent = await this.Report.find(all ? {} : { reviewedAt: null }, '-_id').sort({ at: -1 }).limit(5000).lean();
    return summarizeReports(recent, limit);
  }

  async dismiss(target, now) {
    const res = await this.Report.updateMany({ target, reviewedAt: null }, { $set: { reviewedAt: now } });
    return res.modifiedCount;
  }

  async removeUser(uid) {
    await this.Report.deleteMany({ $or: [{ reporter: uid }, { target: uid }] });
  }
}

export class MongoDailyStatsRepo {
  constructor({ DailyStat }) {
    this.DailyStat = DailyStat;
  }

  async inc(batch) {
    if (!batch.size) return;
    await this.DailyStat.bulkWrite([...batch].map(([day, counts]) => ({ updateOne: { filter: { _id: day }, update: { $inc: counts }, upsert: true } })), { ordered: false });
  }

  async recent(days) {
    const rows = await this.DailyStat.find({}).sort({ _id: -1 }).limit(days).lean();
    return rows.map(({ _id, __v, ...r }) => ({ day: _id, views: 0, visitors: 0, players: 0, signups: 0, matches: 0, ...r }));
  }
}

export class MongoCheatFlagRepo {
  constructor({ CheatFlag }) {
    this.CheatFlag = CheatFlag;
  }

  /** Upserts keyed by match and player, so a retried write changes nothing. */
  async add(flags) {
    if (!flags.length) return;
    await this.CheatFlag.bulkWrite(
      flags.map((f) => ({
        updateOne: { filter: { _id: `${f.matchId}:${f.uid}` }, update: { $setOnInsert: { ...f, reviewedAt: null } }, upsert: true },
      })),
      { ordered: false },
    );
  }

  /** A moderator tool, not a hot path: grouped in process like reports. */
  async summary(limit = 50, { all = false } = {}) {
    const recent = await this.CheatFlag.find(all ? {} : { reviewedAt: null }, '-_id').sort({ at: -1 }).limit(5000).lean();
    return summarizeCheatFlags(recent, limit);
  }

  async forPlayer(uid, limit = 20) {
    return this.CheatFlag.find({ uid }, '-_id').sort({ at: -1 }).limit(limit).lean();
  }

  async dismiss(uid, now) {
    const res = await this.CheatFlag.updateMany({ uid, reviewedAt: null }, { $set: { reviewedAt: now } });
    return res.modifiedCount;
  }

  async removeUser(uid) {
    await this.CheatFlag.deleteMany({ uid });
  }
}

export class MongoModerationRepo {
  constructor({ ModerationAction }) {
    this.ModerationAction = ModerationAction;
  }

  async record({ uid, action, detail = {}, at }) {
    await this.ModerationAction.create({ uid, action, detail, at });
  }

  async pending(limit = 100) {
    const docs = await this.ModerationAction.find({ appliedAt: null }).sort({ _id: 1 }).limit(limit).lean();
    return docs.map((d) => ({ id: String(d._id), uid: d.uid, action: d.action, detail: d.detail ?? {} }));
  }

  async markApplied(ids, now) {
    if (ids.length) await this.ModerationAction.updateMany({ _id: { $in: ids } }, { $set: { appliedAt: now } });
  }

  async history(uid) {
    return this.ModerationAction.find({ uid }, '-_id action detail at').sort({ _id: 1 }).lean();
  }
}

export class MongoFriendRepo {
  constructor({ Friendship }) {
    this.Friendship = Friendship;
  }

  async list(uid) {
    const links = await this.Friendship.find({ users: uid }).lean();
    return links.map((link) => friendView(uid, link));
  }

  /** One insert decides it: the unique _id means two racing requests can't both create a link. */
  async request(from, to, now) {
    const _id = pairKey(from, to);
    try {
      await this.Friendship.create({ _id, users: [from, to].sort(), from, status: 'pending', createdAt: new Date(now) });
      return 'sent';
    } catch (err) {
      if (err?.code !== 11000) throw err;
    }
    // A link exists. If it is their pending request to us, asking back accepts it.
    return (await this.accept(from, to, now)) ? 'accepted' : 'exists';
  }

  async accept(uid, from, now) {
    const res = await this.Friendship.updateOne(
      { _id: pairKey(uid, from), status: 'pending', from },
      { $set: { status: 'accepted', acceptedAt: new Date(now) } },
    );
    return res.modifiedCount === 1;
  }

  async remove(uid, other) {
    const res = await this.Friendship.deleteOne({ _id: pairKey(uid, other) });
    return res.deletedCount === 1;
  }

  async removeUser(uid) {
    const links = await this.Friendship.find({ users: uid }, 'users').lean();
    await this.Friendship.deleteMany({ users: uid });
    return links.map((l) => l.users.find((u) => u !== uid));
  }
}

export class MongoRefreshTokenRepo {
  constructor({ RefreshToken }) {
    this.RefreshToken = RefreshToken;
  }

  async insert({ hash, uid, username, family, expiresAt }) {
    await this.RefreshToken.create({ _id: hash, uid, username, family, expiresAt });
  }

  /** Atomic: of two concurrent uses, exactly one sees 'fresh'. */
  async markUsed(hash, now) {
    const fresh = await this.RefreshToken.findOneAndUpdate({ _id: hash, usedAt: null }, { $set: { usedAt: now } }, { returnDocument: 'before' }).lean();
    if (fresh) return { status: 'fresh', token: fresh };
    const used = await this.RefreshToken.findById(hash).lean();
    return used ? { status: 'reused', token: used } : { status: 'missing' };
  }

  async revokeFamily(family) {
    await this.RefreshToken.deleteMany({ family });
  }

  async revokeUser(uid) {
    await this.RefreshToken.deleteMany({ uid });
  }
}

export class MongoResetTokenRepo {
  constructor({ PasswordReset }) {
    this.PasswordReset = PasswordReset;
  }

  async insert({ hash, uid, email, expiresAt }) {
    await this.PasswordReset.create({ _id: hash, uid, email, expiresAt });
  }

  /** Atomic: of two concurrent uses, only one gets the uid. */
  async consume(hash, now) {
    const doc = await this.PasswordReset.findOneAndUpdate({ _id: hash, usedAt: null, expiresAt: { $gt: now } }, { $set: { usedAt: now } }, { returnDocument: 'before' }).lean();
    return doc ? { uid: doc.uid, email: doc.email } : null;
  }

  async removeUser(uid) {
    await this.PasswordReset.deleteMany({ uid });
  }
}

/**
 * MatchPersistence on Atlas. The match document and every human player's
 * profile update are written in one transaction, so a crash can never record a
 * match without its rewards, or pay rewards twice.
 */
export class MongoPersistence {
  constructor(conn, { MatchSnapshot, Match, User }) {
    this.conn = conn;
    this.MatchSnapshot = MatchSnapshot;
    this.Match = Match;
    this.User = User;
  }

  async saveSnapshot(matchId, snapshot) {
    await this.MatchSnapshot.updateOne(
      { _id: matchId },
      { $set: { data: JSON.stringify(snapshot), updatedAt: new Date() } },
      { upsert: true },
    );
  }

  async deleteSnapshot(matchId) {
    await this.MatchSnapshot.deleteOne({ _id: matchId });
  }

  async loadLiveSnapshots() {
    const docs = await this.MatchSnapshot.find({}, 'data').lean();
    return docs.map((d) => JSON.parse(d.data));
  }

  /** Battle Notes: the same index, a page at a time. Only `rounds` is big, and only a few matches are read. */
  async answersOf(uid, { before = Infinity, limit = 5 } = {}) {
    const filter = { 'players.uid': uid, void: { $ne: true }, ...(Number.isFinite(before) ? { endedAt: { $lt: before } } : {}) };
    const docs = await this.Match.find(filter, 'arena mode endedAt rounds').sort({ endedAt: -1 }).limit(limit).lean();
    return answersFrom(docs, uid);
  }

  /** Served by the { 'players.uid': 1, endedAt: -1 } index on matches; only the answer fields of each round. */
  async ratedHistory(uid, limit) {
    const docs = await this.Match.find({ 'players.uid': uid, rated: true, void: { $ne: true } }, 'arena endedAt players.uid players.isBot players.placement rounds.answers.uid rounds.answers.correct rounds.answers.revive')
      .sort({ endedAt: -1 })
      .limit(limit)
      .lean();
    return ratedRowsFrom(docs, uid);
  }

  /** Served by the { 'players.uid': 1, endedAt: -1 } index on matches. */
  async recentOpponents(uid, matches) {
    const docs = await this.Match.find({ 'players.uid': uid, void: { $ne: true } }, 'endedAt arena players.uid players.isBot')
      .sort({ endedAt: -1 })
      .limit(matches)
      .lean();
    return opponentsFrom(docs, uid);
  }

  /** Every human's result in the Daily Showdown of `day`, from the sparse { showdown: 1 } index. */
  async showdownResults(day) {
    const docs = await this.Match.find({ showdown: day, void: { $ne: true } }, 'endedAt players').lean();
    return showdownRowsFrom(docs);
  }

  /** A season's College Wars, from the partial { 'war.season': 1 } index. */
  async warResults(season) {
    const docs = await this.Match.find({ 'war.season': season, void: { $ne: true } }, 'war players.team players.placement').lean();
    return warRowsFrom(docs);
  }

  /** Idempotent: saving the same match twice changes nothing the second time. */
  async saveMatchSummary(summary) {
    const { matchId, ...rest } = summary;
    const session = await this.conn.startSession();
    try {
      await session.withTransaction(async () => {
        await this.Match.create([{ _id: matchId, ...rest }], { session });
        if (summary.void || summary.custom) return; // Custom Rooms: kept as history, no rewards
        const season = seasonOf(summary.endedAt);
        const month = winMonthOf(summary.endedAt); // Victory Badges
        // An update pipeline, so a leave penalty (negative xp) is clamped at zero in the same atomic write.
        const add = (field, n) => ({ $add: [`$${field}`, n] });
        const ops = summary.players
          .filter((p) => !p.isBot)
          .map((p) => ({
            updateOne: {
              filter: { uid: p.uid },
              update: [
                {
                  $set: {
                    xp: { $max: [0, add('xp', p.xp)] },
                    coins: add('coins', p.coins),
                    matchesPlayed: add('matchesPlayed', 1),
                    wins: add('wins', p.placement === 1 ? 1 : 0),
                    ...(summary.mvp === p.uid ? { mvps: { $add: [{ $ifNull: ['$mvps', 0] }, 1] } } : {}), // older accounts have no mvps yet
                    rankedMatches: add('rankedMatches', summary.rated ? 1 : 0),
                    ...(summary.rated ? { rating: { $literal: p.ratingAfter } } : {}),
                    ...(p.showdownStreak ? { showdown: { $literal: p.showdownStreak } } : {}),
                    // nextSeason() in shared/constants/campus.js, as a pipeline: same season adds one, a new one starts over.
                    season: {
                      $cond: [
                        { $eq: ['$season.id', { $literal: season }] },
                        { id: { $literal: season }, matches: { $add: [{ $ifNull: ['$season.matches', 0] }, 1] }, ratingStart: '$season.ratingStart' },
                        { id: { $literal: season }, matches: { $literal: 1 }, ratingStart: p.ratingBefore != null ? { $literal: p.ratingBefore } : '$rating' },
                      ],
                    },
                    ...(summary.rated ? { lastRankedAt: { $literal: summary.endedAt } } : {}),
                    ...(p.placement === 1 ? { winMonths: { $mergeObjects: [{ $ifNull: ['$winMonths', {}] }, { [month]: { $add: [{ $ifNull: [`$winMonths.${month}`, 0] }, 1] } }] } } : {}),
                  },
                },
              ],
            },
          }));
        if (ops.length) await this.User.bulkWrite(ops, { session });
      });
    } catch (err) {
      if (duplicateField(err) === '_id') return; // already saved: a retry after a timeout, or a replay
      throw err;
    } finally {
      await session.endSession();
    }
  }
}
