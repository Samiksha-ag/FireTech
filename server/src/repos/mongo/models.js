// The only place that defines Mongoose models. Atlas Free (M0) has 512 MB and
// ~100 ops/sec, so documents stay small and the indexes are only the ones queries use.
import mongoose from 'mongoose';
import { DEFAULT_CHARACTER_ID, START_RATING } from '@firetech/shared/constants';

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    uid: { type: String, required: true, unique: true, match: /^\d{9}$/ },
    email: { type: String, required: true, unique: true, maxlength: 254 },
    username: { type: String, required: true, maxlength: 20 },
    usernameKey: { type: String, required: true, unique: true }, // lower-cased: names are unique ignoring case
    passwordHash: { type: String, required: true },
    // Profile. Level is derived from xp on read, never stored.
    xp: { type: Number, default: 0, min: 0 },
    coins: { type: Number, default: 0, min: 0 },
    rating: { type: Number, default: START_RATING },
    rankedMatches: { type: Number, default: 0 },
    matchesPlayed: { type: Number, default: 0 },
    wins: { type: Number, default: 0 },
    mvps: { type: Number, default: 0 }, // matches finished as MVP
    characterId: { type: String, default: DEFAULT_CHARACTER_ID },
    blocked: { type: [String], default: [] },
    suspendedUntil: { type: Date, default: null },
    // arena → { level, at }. Mixed: a handful of small keys, written one path at a time.
    placements: { type: Schema.Types.Mixed, default: () => ({}) },
    fixed: { type: [String], default: [] }, // practice: missed questions since answered right (capped, ~300)
    chapters: { type: [String], default: [] }, // learning tracks: chapters passed in practice, 'arena:level'
    track: { type: String, default: null }, // learning track followed
    loadout: { type: [String], default: undefined }, // Knowledge Abilities brought to casual matches
    owned: { type: [String], default: undefined }, // Wardrobe items bought with coins
    roomCards: { type: Number, default: 0, min: 0 }, // Room Cards: one starts one Custom Room match
    outfit: { type: Schema.Types.Mixed, default: null }, // slot → item id: what the character wears
    daily: { type: Schema.Types.Mixed, default: null }, // today's missions: { day, ids, progress, claimed, bonus, arenas }
    login: { type: Schema.Types.Mixed, default: null }, // login calendar: { last, streak }
    mail: { type: Schema.Types.Mixed, default: undefined }, // the Mail inbox (newest 30)
    mailGot: { type: [String], default: undefined }, // keys of mails already delivered
    pass: { type: Schema.Types.Mixed, default: null }, // Tech Pass progress: { season, xp }
    passClaimed: { type: [Number], default: undefined }, // Tech Pass tiers taken this season
    showdown: { type: Schema.Types.Mixed, default: null }, // Daily Showdown streak: { day, count, best, shield }
    // Campus Wars. Never the college email itself: a one-way hash, so one email verifies one account.
    campus: { type: Schema.Types.Mixed, default: null }, // { college, emailHash, graduationYear, verifiedAt }
    card: { type: Schema.Types.Mixed, default: null }, // public Proof-of-Skill card: { id, since }, or null
    season: { type: Schema.Types.Mixed, default: null }, // { id: '2026-Q4', matches, ratingStart }
    winMonths: { type: Schema.Types.Mixed, default: () => ({}) }, // Victory Badges: 'YYYY-MM' (India time) → wins that month
    lastRankedAt: { type: Number, default: null },
  },
  { timestamps: true, versionKey: false },
);

userSchema.index({ xp: -1 }); // level leaderboard
userSchema.index({ rating: -1 }); // rank leaderboard
// Campus boards read only verified players; one college email verifies one account.
userSchema.index({ 'campus.college': 1 }, { partialFilterExpression: { 'campus.college': { $type: 'string' } } });
userSchema.index({ 'card.id': 1 }, { unique: true, partialFilterExpression: { 'card.id': { $type: 'string' } } });
userSchema.index({ 'campus.emailHash': 1 }, { unique: true, partialFilterExpression: { 'campus.emailHash': { $type: 'string' } } });

const refreshTokenSchema = new Schema(
  {
    _id: { type: String }, // SHA-256 of the token; the raw token is never stored
    uid: { type: String, required: true },
    username: { type: String, required: true },
    family: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true, expires: 0 }, // TTL: Atlas deletes expired tokens itself
    usedAt: { type: Date, default: null },
  },
  { versionKey: false },
);

// Snapshot JSON is kept as a string: it's opaque to the database, and a string
// round-trips exactly (no BSON surprises with undefined or special keys).
const snapshotSchema = new Schema(
  {
    _id: { type: String }, // matchId
    data: { type: String, required: true },
    updatedAt: { type: Date, required: true },
  },
  { versionKey: false },
);

// One document per finished match (the PRD's single write per match).
const matchSchema = new Schema(
  {
    _id: { type: String }, // matchId: makes the write idempotent
    mode: String,
    arena: String,
    difficulty: String,
    ranked: Boolean,
    showdown: String, // 'YYYY-MM-DD' for a Daily Showdown match; absent otherwise
    war: { type: Schema.Types.Mixed, default: undefined }, // College War: { day, season, colleges: { 'team-1': domain, 'team-2': domain } }
    rated: Boolean,
    void: Boolean,
    startedAt: Number,
    endedAt: Number,
    players: { type: [Schema.Types.Mixed], default: [] },
    rounds: { type: [Schema.Types.Mixed], default: [] },
  },
  { versionKey: false, minimize: false },
);
matchSchema.index({ 'players.uid': 1, endedAt: -1 }); // match history per player
matchSchema.index({ showdown: 1 }, { sparse: true }); // a day's Showdown results (only Showdown matches have the field)
matchSchema.index({ 'war.season': 1 }, { partialFilterExpression: { 'war.season': { $type: 'string' } } }); // a season's College Wars

// One document per pair of players, keyed by both uids in sorted order, so a
// pair can never hold two links and "request" is a single atomic insert.
const friendshipSchema = new Schema(
  {
    _id: { type: String }, // "<lower uid>:<higher uid>"
    users: { type: [String], required: true }, // both uids, sorted
    from: { type: String, required: true }, // who sent the request
    status: { type: String, enum: ['pending', 'accepted'], required: true },
    createdAt: { type: Date, required: true },
    acceptedAt: { type: Date, default: null },
  },
  { versionKey: false },
);
friendshipSchema.index({ users: 1 }); // a player's whole list in one query

// Password-reset links. Only the token's SHA-256 is stored; Atlas deletes
// expired ones by itself, and a used one can never be used again.
const passwordResetSchema = new Schema(
  {
    _id: { type: String }, // SHA-256 of the token
    uid: { type: String, required: true, index: true },
    email: { type: String, required: true },
    expiresAt: { type: Date, required: true, expires: 0 },
    usedAt: { type: Date, default: null },
  },
  { versionKey: false },
);

// Likes from matches: one document per match, giver and player, so a second tap changes nothing.
// (Documents without matchId are from the short-lived profile votes and aren't counted.)
const likeSchema = new Schema(
  {
    _id: { type: String }, // "<matchId>:<from>:<to>"
    matchId: { type: String, required: true },
    from: { type: String, required: true },
    to: { type: String, required: true },
    at: { type: Date, required: true },
  },
  { versionKey: false },
);
likeSchema.index({ to: 1, matchId: 1 }); // a profile's total
likeSchema.index({ from: 1 }); // a deleted account's likes

// One document per reporter, player and reason, so repeating a report changes nothing.
const reportSchema = new Schema(
  {
    _id: { type: String }, // "<reporter>:<target>:<reason>"
    reporter: { type: String, required: true },
    target: { type: String, required: true },
    targetUsername: { type: String, required: true }, // as the reporter saw it
    reason: { type: String, required: true },
    matchId: { type: String, default: null },
    at: { type: Date, required: true },
    // A chat report: what the player typed lately, as the server last saw it.
    messages: { type: [{ _id: false, at: Date, channel: String, text: String }], default: undefined },
    reviewedAt: { type: Date, default: null }, // a moderator has looked at it
  },
  { versionKey: false },
);
reportSchema.index({ target: 1, at: -1 });

// Answer patterns no person produces (game/cheatSignals.js), one per match and
// player. Kept 180 days: long enough to see a pattern, short enough for M0's 512 MB.
const cheatFlagSchema = new Schema(
  {
    _id: { type: String }, // "<matchId>:<uid>"
    uid: { type: String, required: true },
    matchId: { type: String, required: true },
    arena: { type: String },
    ranked: { type: Boolean, default: false },
    signals: { type: [Schema.Types.Mixed], default: [] },
    stats: { type: Schema.Types.Mixed, default: {} },
    at: { type: Date, required: true, expires: 60 * 60 * 24 * 180 },
    reviewedAt: { type: Date, default: null },
  },
  { versionKey: false, minimize: false },
);
cheatFlagSchema.index({ uid: 1, at: -1 });

// Moderator actions, kept as a log. The running server polls for ones it hasn't
// applied yet, so a rename or suspension reaches live players within seconds.
const moderationSchema = new Schema(
  {
    uid: { type: String, required: true, index: true },
    action: { type: String, required: true },
    detail: { type: Schema.Types.Mixed, default: {} },
    at: { type: Date, required: true },
    appliedAt: { type: Date, default: null, index: true },
  },
  { versionKey: false, minimize: false },
);

// College display names, set by `npm run college`. A college without one shows its domain.
// Announcements for every player's Mail (npm run announce). A handful at a time.
const newsSchema = new Schema(
  {
    _id: { type: String }, // short id: news-<time in base 36>
    title: { type: String, required: true, maxlength: 60 },
    body: { type: String, required: true, maxlength: 600 },
    coins: { type: Number, default: 0, min: 0, max: 1000 },
    sentAt: { type: Number, required: true },
    expiresAt: { type: Number, required: true },
  },
  { versionKey: false },
);
newsSchema.index({ expiresAt: 1 });

const collegeSchema = new Schema(
  {
    _id: { type: String }, // the domain: 'iitb.ac.in'
    name: { type: String, required: true, maxlength: 80 },
  },
  { versionKey: false },
);

/** Models bound to one connection, so tests can run several databases side by side. */
// One small document per UTC day: aggregate counts only, nothing about any person.
const dailyStatSchema = new Schema(
  {
    _id: { type: String }, // YYYY-MM-DD
    views: { type: Number, default: 0 },
    visitors: { type: Number, default: 0 },
    players: { type: Number, default: 0 },
    signups: { type: Number, default: 0 },
    matches: { type: Number, default: 0 },
  },
  { versionKey: false },
);

// Community Questions: one document per submission, with its reviewers' votes.
const communitySchema = new Schema(
  {
    _id: { type: String }, // 'cq-…': also the question id once it is live
    author: { type: String, default: null }, // uid; null once an accepted question's author deleted their account
    arena: { type: String, required: true },
    topic: { type: String, required: true },
    difficulty: { type: String, required: true },
    prompt: { type: String, required: true },
    options: { type: [Schema.Types.Mixed], required: true },
    correctOptionId: { type: String, required: true },
    explanation: { type: String, required: true },
    createdAt: { type: Number, required: true },
    status: { type: String, required: true }, // pending → ready (3 approvals) → accepted | rejected
    votes: { type: [Schema.Types.Mixed], default: [] }, // { uid, verdict, reason, at }
    approvals: { type: Number, default: 0 },
    rejections: { type: Number, default: 0 },
    decidedAt: { type: Number, default: null },
    note: { type: String, default: null }, // the moderator's reason for a rejection
  },
  { versionKey: false, minimize: false },
);
communitySchema.index({ author: 1, createdAt: -1 }); // your submissions, today's count
communitySchema.index({ status: 1, createdAt: 1 }); // the review queue, the moderator's list
communitySchema.index({ status: 1, decidedAt: 1 }); // newly accepted, for the server's poll

export function bindModels(conn) {
  return {
    User: conn.model('User', userSchema, 'users'),
    RefreshToken: conn.model('RefreshToken', refreshTokenSchema, 'refreshTokens'),
    MatchSnapshot: conn.model('MatchSnapshot', snapshotSchema, 'matchSnapshots'),
    Match: conn.model('Match', matchSchema, 'matches'),
    Friendship: conn.model('Friendship', friendshipSchema, 'friendships'),
    Report: conn.model('Report', reportSchema, 'reports'),
    Like: conn.model('Like', likeSchema, 'likes'),
    PasswordReset: conn.model('PasswordReset', passwordResetSchema, 'passwordResets'),
    ModerationAction: conn.model('ModerationAction', moderationSchema, 'moderationActions'),
    CheatFlag: conn.model('CheatFlag', cheatFlagSchema, 'cheatFlags'),
    DailyStat: conn.model('DailyStat', dailyStatSchema, 'dailyStats'),
    College: conn.model('College', collegeSchema, 'colleges'),
    News: conn.model('News', newsSchema, 'news'),
    CommunityQuestion: conn.model('CommunityQuestion', communitySchema, 'communityQuestions'),
  };
}
