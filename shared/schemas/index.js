// Every client payload is validated here before the server looks at it.
// Strict objects: unknown keys are rejected, never silently passed through.
import { z } from 'zod';
import { CLIENT_EVENTS as C } from '../events.js';
import { MODES, ARENAS, LANGUAGES, ROUND_CAP, CHARACTERS, USERNAME_RULE, PASSWORD_MIN, PASSWORD_MAX, LEADERBOARDS, LEADERBOARD_SCOPES, REPORT_REASONS, TRACK_IDS, ABILITY_IDS, LOADOUT_SIZE, COMMUNITY, DIFFICULTIES, REJECT_REASON_IDS, CHAT, QUICK_CHAT_IDS, VOICE, WARDROBE, OUTFIT_SLOTS, MISSIONS, MAX_PARTY_SIZE, PARTY_CODE_RULE, ROOM_CODE_RULE, ROOM_FORMAT_IDS, ROOM_CARD, MAIL_ID_RULE, PASS_TIERS } from '../constants/index.js';

const itemId = z.enum(WARDROBE.map((i) => i.id));

const id = z.string().min(1).max(64);
const gameUid = z.string().regex(/^\d{9}$/); // players only: bots have no UID

// A Custom Room's settings, from the host.
/** A chapter key (learning.js topicKeyOf); the services check that the arena has it. */
const topicKey = z.string().regex(/^[a-z0-9-]{1,40}$/);

const roomSettings = z
  .object({
    format: z.enum(ROOM_FORMAT_IDS),
    arena: z.enum(ARENAS.map((a) => a.id)),
    language: z.enum(LANGUAGES.map((l) => l.id)).nullable().default(null),
    topic: topicKey.nullable().default(null),
    difficulty: z.enum(DIFFICULTIES).nullable().default(null),
    bots: z.boolean().default(false),
  })
  .strict();

export const CLIENT_SCHEMAS = Object.freeze({
  [C.QUEUE_JOIN]: z
    .object({
      mode: z.enum(Object.values(MODES)),
      arena: z.enum(ARENAS.map((a) => a.id)),
      // No difficulty: the player's level picks the learning tier (learning.js).
      ranked: z.boolean().default(false),
      // No partyId: the server knows your party, and only its leader can queue it.
      characterId: z.enum(CHARACTERS.map((ch) => ch.id)).optional(),
      language: z.enum(LANGUAGES.map((l) => l.id)).optional(),
      // One chapter of the arena (learning.js topicKeyOf); left out: the mix of every topic.
      topic: topicKey.optional(),
      // Every question at this level (the arena page); left out: Auto, the player's own ramp.
      difficulty: z.enum(DIFFICULTIES).optional(),
    })
    .strict(),
  [C.QUEUE_LEAVE]: z.object({}).strict(),
  [C.MATCH_READY]: z.object({ matchId: id }).strict(),
  [C.ANSWER_SUBMIT]: z
    .object({
      matchId: id,
      roundIndex: z.number().int().min(0).max(ROUND_CAP - 1),
      optionId: z.string().min(1).max(32),
      clientSentAt: z.number().optional(), // logged for cheat detection, never trusted
    })
    .strict(),
  [C.ABILITY_USE]: z.object({ matchId: id, roundIndex: z.number().int().min(0).max(ROUND_CAP - 1), ability: z.enum(ABILITY_IDS) }).strict(),
  [C.LOADOUT_SET]: z
    .object({ abilities: z.array(z.enum(ABILITY_IDS)).max(LOADOUT_SIZE).refine((a) => new Set(a).size === a.length, 'no ability twice') })
    .strict(),
  [C.MATCH_REJOIN]: z.object({ matchId: id }).strict(),
  [C.MATCH_LEAVE]: z.object({ matchId: id }).strict(),
  [C.FRIEND_SEARCH]: z.object({ uid: gameUid }).strict(),
  [C.FRIEND_REQUEST]: z.object({ uid: gameUid }).strict(),
  [C.FRIEND_RESPOND]: z.object({ uid: gameUid, accept: z.boolean() }).strict(),
  [C.FRIEND_REMOVE]: z.object({ uid: gameUid }).strict(),
  [C.PARTY_INVITE]: z.object({ uid: gameUid }).strict(),
  [C.PARTY_RESPOND]: z.object({ partyId: id, accept: z.boolean() }).strict(),
  [C.PARTY_LEAVE]: z.object({}).strict(),
  [C.PARTY_KICK]: z.object({ uid: gameUid }).strict(),
  [C.PARTY_PROMOTE]: z.object({ uid: gameUid }).strict(),
  [C.PARTY_READY]: z.object({ ready: z.boolean() }).strict(),
  // The seats the link offers: the team size of the mode the leader picked (Duo 2, Squad 4).
  [C.PARTY_LINK]: z.object({ size: z.number().int().min(2).max(MAX_PARTY_SIZE) }).strict(),
  [C.PARTY_JOIN]: z.object({ code: z.string().regex(PARTY_CODE_RULE) }).strict(),
  [C.ROOM_CREATE]: roomSettings,
  [C.ROOM_SETTINGS]: roomSettings,
  [C.ROOM_JOIN]: z.object({ code: z.string().regex(ROOM_CODE_RULE) }).strict(),
  [C.ROOM_LEAVE]: z.object({}).strict(),
  [C.ROOM_KICK]: z.object({ uid: gameUid }).strict(),
  [C.ROOM_INVITE]: z.object({ uid: gameUid }).strict(),
  [C.ROOM_TEAM]: z.object({ team: z.number().int().min(1).max(2) }).strict(),
  [C.ROOM_CARD_BUY]: z.object({ count: z.number().int().min(1).max(ROOM_CARD.maxBuy) }).strict(),
  [C.ROOM_START]: z.object({}).strict(),
  [C.MAIL_READ]: z.object({ id: z.string().regex(MAIL_ID_RULE) }).strict(),
  [C.MAIL_CLAIM]: z.object({ id: z.string().regex(MAIL_ID_RULE).nullable() }).strict(),
  [C.MAIL_DELETE]: z.object({ id: z.string().regex(MAIL_ID_RULE).nullable() }).strict(),
  [C.PASS_CLAIM]: z.object({ tier: z.number().int().min(1).max(PASS_TIERS).nullable() }).strict(),
  [C.CUP_CREATE]: z.object({ arena: z.enum(ARENAS.map((a) => a.id)), language: z.enum(LANGUAGES.map((l) => l.id)).optional() }).strict(),
  [C.CUP_INVITE]: z.object({ uid: gameUid }).strict(),
  [C.CUP_RESPOND]: z.object({ cupId: id, accept: z.boolean() }).strict(),
  [C.CUP_START]: z.object({}).strict(),
  [C.CUP_LEAVE]: z.object({}).strict(),
  [C.LEADERBOARD_GET]: z.object({ board: z.enum(LEADERBOARDS), scope: z.enum(LEADERBOARD_SCOPES).optional() }).strict(),
  [C.PROFILE_GET]: z.object({ uid: gameUid }).strict(),
  [C.MATCH_LIKE]: z.object({ matchId: id, uid: gameUid }).strict(),
  [C.RECENT_GET]: z.object({}).strict(),
  [C.NOTES_GET]: z.object({ before: z.number().int().positive().optional() }).strict(), // endedAt of the oldest match shown
  [C.STORE_BUY]: z.object({ itemId }).strict(),
  [C.EMOTE_PLAY]: z.object({ id: z.enum(WARDROBE.filter((i) => i.slot === 'emote').map((i) => i.id)) }).strict(),
  [C.MISSIONS_GET]: z.object({}).strict(),
  [C.REWARD_CLAIM]: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('mission'), id: z.enum(MISSIONS.map((m) => m.id)) }).strict(),
    z.object({ kind: z.literal('bonus') }).strict(),
    z.object({ kind: z.literal('login') }).strict(),
  ]),
  [C.OUTFIT_SET]: z.object({ outfit: z.object(Object.fromEntries(OUTFIT_SLOTS.map((s) => [s, itemId.nullable().optional()]))).strict() }).strict(),
  [C.SKILLS_GET]: z.object({}).strict(),
  [C.PLACEMENT_START]: z.object({ arena: z.enum(ARENAS.map((a) => a.id)), language: z.enum(LANGUAGES.map((l) => l.id)).optional() }).strict(),
  [C.PLACEMENT_ANSWER]: z.object({ step: z.number().int().min(0).max(50), optionId: z.string().max(8).nullable() }).strict(),
  [C.PLACEMENT_NEXT]: z.object({}).strict(),
  [C.PLACEMENT_QUIT]: z.object({}).strict(),
  [C.PRACTICE_START]: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('chapter'), arena: z.enum(ARENAS.map((a) => a.id)), chapter: z.number().int().min(0).max(100), language: z.enum(LANGUAGES.map((l) => l.id)).optional() }).strict(),
    z.object({ kind: z.literal('mistakes'), arena: z.enum(ARENAS.map((a) => a.id)).optional() }).strict(),
  ]),
  [C.PRACTICE_ANSWER]: z.object({ step: z.number().int().min(0).max(50), optionId: z.string().max(8).nullable() }).strict(),
  [C.PRACTICE_NEXT]: z.object({}).strict(),
  [C.PRACTICE_QUIT]: z.object({}).strict(),
  [C.TRACK_CHOOSE]: z.object({ track: z.enum(TRACK_IDS).nullable() }).strict(),
  [C.SHOWDOWN_JOIN]: z.object({}).strict(),
  [C.SHOWDOWN_LEAVE]: z.object({}).strict(),
  [C.CAMPUS_VERIFY_START]: z.object({ email: z.string().trim().max(254).pipe(z.email()), graduationYear: z.number().int().min(2000).max(2100) }).strict(),
  [C.CAMPUS_VERIFY_CONFIRM]: z.object({ code: z.string().regex(/^\d{6}$/) }).strict(),
  [C.CAMPUS_GET]: z.object({}).strict(),
  [C.WAR_JOIN]: z.object({}).strict(),
  [C.WAR_LEAVE]: z.object({}).strict(),
  [C.SKILL_CARD_GET]: z.object({}).strict(),
  [C.COMMUNITY_SUBMIT]: z
    .object({
      arena: z.enum(COMMUNITY.ARENAS),
      topic: z.string().min(1).max(40),
      difficulty: z.enum(DIFFICULTIES),
      prompt: z.string().max(COMMUNITY.PROMPT.max * 2),
      options: z.array(z.string().max(COMMUNITY.OPTION.max * 2)).length(COMMUNITY.OPTIONS),
      correct: z.number().int().min(0).max(COMMUNITY.OPTIONS - 1),
      explanation: z.string().max(COMMUNITY.EXPLANATION.max * 2),
    })
    .strict(),
  [C.COMMUNITY_MINE]: z.object({}).strict(),
  [C.COMMUNITY_REVIEW_NEXT]: z.object({ arena: z.enum(COMMUNITY.ARENAS).optional() }).strict(),
  [C.COMMUNITY_VOTE]: z
    .object({ id: id, verdict: z.enum(['approve', 'reject']), reason: z.enum(REJECT_REASON_IDS).optional() })
    .strict()
    .refine((v) => v.verdict === 'approve' || v.reason, 'a rejection needs a reason'),
  [C.SKILL_CARD_SET]: z.object({ public: z.boolean() }).strict(),
  [C.PLAYER_BLOCK]: z.object({ uid: gameUid }).strict(),
  [C.PLAYER_UNBLOCK]: z.object({ uid: gameUid }).strict(),
  [C.PLAYER_REPORT]: z.object({ uid: gameUid, reason: z.enum(REPORT_REASONS), matchId: id.optional() }).strict(),
  // Typed text is cleaned on the server (cleanChatText); this only bounds it.
  [C.CHAT_SEND]: z.union([
    z.object({ channel: z.enum(CHAT.CHANNELS), text: z.string().max(CHAT.MAX_LENGTH * 2) }).strict(),
    z.object({ channel: z.enum(CHAT.CHANNELS), quick: z.enum(QUICK_CHAT_IDS) }).strict(),
  ]),
  [C.VOICE_SET]: z.object({ on: z.boolean(), muted: z.boolean() }).strict(),
  [C.VOICE_SIGNAL]: z
    .object({ to: gameUid, signal: z.object({ type: z.enum(['offer', 'answer']), sdp: z.string().min(1).max(VOICE.SDP_MAX) }).strict() })
    .strict(),
});

/** @returns {{ ok: true, data: object } | { ok: false }} */
export function parseClientEvent(eventName, payload) {
  const schema = CLIENT_SCHEMAS[eventName];
  if (!schema) return { ok: false };
  const result = schema.safeParse(payload ?? {});
  return result.success ? { ok: true, data: result.data } : { ok: false };
}

// ------------------------------------------------------------------- auth
// REST bodies for /api/v1/auth. The client uses the same rules to validate forms.

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const password = z.string().min(PASSWORD_MIN).max(PASSWORD_MAX);

export const AUTH_SCHEMAS = Object.freeze({
  register: z.object({ email, username: z.string().trim().regex(USERNAME_RULE), password }).strict(),
  login: z.object({ email, password: z.string().min(1).max(PASSWORD_MAX) }).strict(),
  forgot: z.object({ email }).strict(),
  reset: z.object({ token: z.string().min(20).max(200), password }).strict(),
  // Account settings: the current password proves it's really you, even on a shared computer.
  changePassword: z.object({ currentPassword: z.string().min(1).max(PASSWORD_MAX), password }).strict(),
  deleteAccount: z.object({ password: z.string().min(1).max(PASSWORD_MAX) }).strict(),
});

/** @returns {{ ok: true, data: object } | { ok: false, fields: string[] }} */
export function parseAuthBody(kind, body) {
  const result = AUTH_SCHEMAS[kind].safeParse(body ?? {});
  if (result.success) return { ok: true, data: result.data };
  return { ok: false, fields: [...new Set(result.error.issues.map((i) => String(i.path[0] ?? 'body')))] };
}
