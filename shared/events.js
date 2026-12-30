// Every socket event name, one source of truth for client and server.

/** Events the client may send. Every one is an attack surface, so the list stays short. */
export const CLIENT_EVENTS = Object.freeze({
  QUEUE_JOIN: 'queue:join',
  QUEUE_LEAVE: 'queue:leave',
  PARTY_INVITE: 'party:invite', // invite an online friend to your party (you lead it)
  PARTY_RESPOND: 'party:respond', // accept or decline a party invite
  PARTY_LEAVE: 'party:leave',
  PARTY_KICK: 'party:kick', // the leader removes a member, or takes back an invite
  PARTY_PROMOTE: 'party:promote', // the leader hands the party to another member: { uid }
  PARTY_READY: 'party:ready', // a member (not the leader) says they are ready, or not
  PARTY_LINK: 'party:link', // the leader makes an invite link anyone can open (WhatsApp, copy)
  PARTY_JOIN: 'party:join', // join a party from its invite link
  ROOM_CREATE: 'room:create', // host a Custom Room: { mode, arena, language, bots }
  ROOM_JOIN: 'room:join', // join a Custom Room by its code
  ROOM_LEAVE: 'room:leave',
  ROOM_KICK: 'room:kick', // the host removes a player
  ROOM_SETTINGS: 'room:settings', // the host changes the format, arena, language or bots
  ROOM_TEAM: 'room:team', // Duo and Squad: move to another team
  ROOM_START: 'room:start', // the host starts the match (uses one of their Room Cards)
  ROOM_INVITE: 'room:invite', // { uid }: ask a friend or a recent player into your room
  ROOM_CARD_BUY: 'room:card:buy', // { count }: buy Room Cards in the Store with coins
  MAIL_READ: 'mail:read', // open a mail: it's read
  MAIL_CLAIM: 'mail:claim', // take a mail's coins: { id }, or { id: null } for every mail at once
  MAIL_DELETE: 'mail:delete', // { id }, or { id: null } for every read mail with nothing left to claim
  PASS_CLAIM: 'pass:claim', // take a Tech Pass tier's reward: { tier }, or { tier: null } for every tier reached
  CUP_CREATE: 'cup:create', // host a Friends Cup: a 1v1 knockout among friends
  CUP_INVITE: 'cup:invite', // the host invites an online friend
  CUP_RESPOND: 'cup:respond', // accept or decline a cup invite
  CUP_START: 'cup:start', // the host starts the bracket
  CUP_LEAVE: 'cup:leave', // before the start: drop out; during it: forfeit; after: close the cup
  LEADERBOARD_GET: 'leaderboard:get', // { board, scope? } top players by level (XP) or by rank (rating), among everyone (region) or your friends
  PROFILE_GET: 'profile:get', // another player's public profile
  MATCH_LIKE: 'match:like', // { matchId, uid }: like another player of your match, during it or soon after
  MATCH_READY: 'match:ready',
  ANSWER_SUBMIT: 'answer:submit',
  MATCH_REJOIN: 'match:rejoin',
  MATCH_LEAVE: 'match:leave', // exit mid-match: a player still alive takes the leave penalty
  ROOM_ACTION: 'room:action',
  FRIEND_SEARCH: 'friend:search', // look a player up by their 9-digit UID
  FRIEND_REQUEST: 'friend:request', // send a request (accepts theirs if they already sent one)
  FRIEND_RESPOND: 'friend:respond', // accept or decline a request you received
  FRIEND_REMOVE: 'friend:remove', // unfriend, or cancel a request you sent
  PLAYER_REPORT: 'player:report', // flag a player for a moderator (name, cheating, other)
  PLAYER_BLOCK: 'player:block', // they can't add you, and you never share a match
  PLAYER_UNBLOCK: 'player:unblock',
  RECENT_GET: 'recent:get', // the players you met in your last few matches
  NOTES_GET: 'notes:get', // a page of your saved Battle Notes, newest matches first
  STORE_BUY: 'store:buy', // buy a Wardrobe item with coins (cosmetic only)
  EMOTE_PLAY: 'emote:play', // play an emote you own in the lobby: your party sees it
  MISSIONS_GET: 'missions:get', // today's missions and login calendar (sent on connect too)
  REWARD_CLAIM: 'reward:claim', // { kind: 'mission' (with id) | 'bonus' | 'login' }: take a finished mission's or the day's coins
  OUTFIT_SET: 'outfit:set', // wear or take off Wardrobe items: { outfit: { slot: itemId | null } }
  SKILLS_GET: 'skills:get', // your accuracy per topic, from recent matches
  PLACEMENT_START: 'placement:start', // take an arena's placement test
  PLACEMENT_ANSWER: 'placement:answer', // answer the current step (null: no answer)
  PLACEMENT_NEXT: 'placement:next', // after a reveal: the next step
  PLACEMENT_QUIT: 'placement:quit', // stop now; chapters already passed are kept
  PRACTICE_START: 'practice:start', // { kind: 'chapter', arena, chapter } or { kind: 'mistakes', arena? }
  PRACTICE_ANSWER: 'practice:answer',
  PRACTICE_NEXT: 'practice:next',
  PRACTICE_QUIT: 'practice:quit',
  TRACK_CHOOSE: 'track:choose', // { track: id | null }: follow a learning track (saved to the account), or none
  SHOWDOWN_JOIN: 'showdown:join', // join today's Daily Showdown (while joining is open)
  SHOWDOWN_LEAVE: 'showdown:leave', // changed your mind, before it starts
  CAMPUS_VERIFY_START: 'campus:verify:start', // { email, graduationYear }: send a code to a college email
  CAMPUS_VERIFY_CONFIRM: 'campus:verify:confirm', // { code }: the code from that email
  CAMPUS_GET: 'campus:get', // the campus boards
  WAR_JOIN: 'war:join', // join this week's College War (while joining is open; counted students only)
  WAR_LEAVE: 'war:leave', // changed your mind, before it starts
  ABILITY_USE: 'ability:use', // { matchId, roundIndex, ability }: before answering this round (casual matches)
  LOADOUT_SET: 'loadout:set', // { abilities: [id] } up to two, saved to the account
  SKILL_CARD_GET: 'skillcard:get', // your Proof-of-Skill card, as it would look
  SKILL_CARD_SET: 'skillcard:set', // { public: boolean }: a public link (a new one each time), or none
  COMMUNITY_SUBMIT: 'community:submit', // { arena, topic, difficulty, prompt, options: [4], correct: 0–3, explanation } (level 10+)
  COMMUNITY_MINE: 'community:mine', // your submissions and today's count
  COMMUNITY_REVIEW_NEXT: 'community:review:next', // { arena? }: a question to review (level 15+)
  COMMUNITY_VOTE: 'community:vote', // { id, verdict: approve | reject, reason? }
  CHAT_SEND: 'chat:send', // { channel: team | party, text } (level 3+, not while a question is open) or { channel, quick: id }
  VOICE_SET: 'voice:set', // { on, muted }: join or leave your team's or party's voice, and your mic state (level 3+)
  VOICE_SIGNAL: 'voice:signal', // { to, signal: { type: offer | answer, sdp } }: WebRTC set-up for one voice peer
});

/** Events the server sends to clients. */
export const SERVER_EVENTS = Object.freeze({
  QUEUE_STATUS: 'queue:status',
  MATCH_FOUND: 'match:found',
  MATCH_COUNTDOWN: 'match:countdown',
  ROUND_START: 'round:start',
  ANSWER_ACK: 'answer:ack', // never carries a verdict
  PLAYER_ANSWERED: 'player:answered', // presence only: who answered, never what
  ROUND_RESULT: 'round:result', // first moment a correct answer exists client-side
  ABILITY_USED: 'ability:used', // yours: { roundIndex, ability, removed?: [optionId], abilities: [{ id, used }] }
  PLAYER_ABILITY: 'player:ability', // to the room: { uid, roundIndex, ability }
  PLAYER_ELIMINATED: 'player:eliminated',
  PLAYER_CONNECTION: 'player:connection',
  MATCH_STATE: 'match:state', // full resumable snapshot, on rejoin only
  MATCH_END: 'match:end',
  MATCH_LEFT: 'match:left', // to the leaver only: you are out of the match, with your placement and penalty
  PROFILE_UPDATE: 'profile:update', // your own profile: on connect and after every match
  MISSIONS: 'missions', // { day, resetsInMs, missions: [{ id, title, goal, coins, progress, claimed }], bonus, login: { streak, claimedToday, coins, rewards } }
  REWARD_CLAIMED: 'reward:claimed', // { kind, id, coins, items? }: coins (and Tech Pass items) just added, for the celebration
  ARENAS_STATUS: 'arenas:status', // which arenas, tiers and languages the question bank can run, on connect
  FRIENDS_UPDATE: 'friends:update', // your whole friends list and requests: on connect and after every change
  FRIEND_PRESENCE: 'friend:presence', // one friend went online, into a match, or offline
  FRIEND_SEARCH_RESULT: 'friend:search:result', // the player behind a UID, or null
  PARTY_UPDATE: 'party:update', // your party (leader, members, pending invites), or null when you have none (with kickedBy when the leader removed you; with left { uid, username, reason: left|offline|kicked, newLeader?, by? } when a teammate just went)
  PARTY_INVITED: 'party:invited', // a friend invited you to their party
  PARTY_EMOTE: 'party:emote', // { uid, id }: a party member played an emote
  MAIL: 'mail', // { mail: [...] }: your inbox, on connect and after every change
  PASS: 'pass', // your Tech Pass: { season, next, xp, tier, claimed }, on connect and after every match or claim
  ROOM_UPDATE: 'room:update', // your Custom Room, or null when you have none (kickedBy / closed say why)
  ROOM_INVITED: 'room:invited', // someone asked you into their Custom Room: { code, from, format, arena, players, max, expiresInMs }
  CUP_UPDATE: 'cup:update', // your Friends Cup (entrants, invites, bracket), or null when you have none
  CUP_INVITED: 'cup:invited', // a friend invited you to their cup
  QUEUE_CANCELLED: 'queue:cancelled', // a party member cancelled the search (or the party changed)
  LEADERBOARD: 'leaderboard', // { board, scope, entries, you }
  PROFILE_VIEW: 'profile:view', // { uid, player | null }
  MATCH_LIKED: 'match:liked', // { matchId, uid, likes }: your like counted; likes is their new total
  LIKE_RECEIVED: 'like:received', // { matchId, from: { uid, username } }: someone from your match liked you
  REPORT_RECEIVED: 'report:received', // { uid }: your report was stored
  BLOCKED_UPDATE: 'blocked:update', // { blocked: [card] }: your block list, on connect and after every change
  NOTES: 'notes:page', // { matches: [{ matchId, arena, mode, endedAt, notes }], from, next }: next is the cursor for older ones, or null
  RECENT_PLAYERS: 'recent:players', // { players: [card + relation, lastPlayedAt, arena] }, newest first
  SKILLS: 'skills:map', // { matches, arenas: [{ arena, topics: [{ topic, right, total }] }] }
  PLACEMENT_STEP: 'placement:step', // { arena, step, steps, chapter, question, answerInMs, strikes, passedLevel }
  PLACEMENT_REVEAL: 'placement:reveal', // { step, picked, correct, correctOptionId, explanation, strikes, passedLevel, done }
  PLACEMENT_DONE: 'placement:done', // { arena, level, previous, chapter, retakeInMs }
  PRACTICE_STEP: 'practice:step', // { kind, arena, title, step, steps, question, right }
  PRACTICE_REVEAL: 'practice:reveal', // { step, picked, correct, correctOptionId, explanation, topic, right, done }
  PRACTICE_DONE: 'practice:done', // { kind, arena, title, chapter, right, total, missed: [topic], passed }: passed = this chapter now counts as done
  SHOWDOWN_STATUS: 'showdown:status', // the same for everyone: { day, phase, startsInMs, joinOpensInMs, endsInMs, players, board: { day, entries } }; on connect and when it changes
  CAMPUS_CODE_SENT: 'campus:code:sent', // { email (masked), college, expiresInMs, resendInMs }
  CAMPUS_VERIFIED: 'campus:verified', // { college }; a fresh profile:update follows
  CAMPUS_BOARDS: 'campus:boards', // { season, endsInMs, elite, activity, improved: [{ position, college, name, score, players }], you }
  SHOWDOWN_ENTRY: 'showdown:entry', // yours: { day, joined, missed, result: { position, of, score, correct } | null }
  WAR_STATUS: 'war:status', // the same for everyone: { day, phase, startsInMs, joinOpensInMs, endsInMs, teamSize, players, colleges, season, standings: [{ position, college, name, wins, losses }] }
  COMMUNITY_SUBMITTED: 'community:submitted', // { id }; a fresh community:mine follows
  COMMUNITY_LIST: 'community:list', // { items: [{ id, arena, topic, difficulty, prompt, status, approvals, rejections, createdAt }], today, perDay, accepted }
  COMMUNITY_REVIEW: 'community:review', // { question: { id, arena, topic, difficulty, prompt, options, correctOptionId, explanation, approvals, rejections } | null }
  COMMUNITY_VOTED: 'community:voted', // { id, status }
  SKILL_CARD: 'skillcard', // { card: { id, since } | null, stats: { rank, rating, rated, counted, notCounted, opponents, arenas, updatedAt } }
  WAR_ENTRY: 'war:entry', // yours: { day, college, joined, collegeJoined, state: joined|playing|bench|bye|missed|over|done|null, opponent, won }
  ONLINE: 'online', // { online, inMatch, searching }: real players only, never bots; on connect and when it changes
  CHAT_MESSAGE: 'chat:message', // { id, channel, from: { uid, username }, text | quick, masked?, at }: to your team or party only
  VOICE_PEERS: 'voice:peers', // { channel: team | party | null, peers: [{ uid, username, muted }] }: who is in your voice now
  VOICE_CONFIG: 'voice:config', // { iceServers }: sent when you join voice (TURN credentials expire)
  VOICE_SIGNAL: 'voice:signal', // { from, signal }: a voice peer's WebRTC offer or answer
  ERROR: 'error',
});

/** Events the engine emits for the server itself (persistence), never sent to clients. */
export const INTERNAL_EVENTS = Object.freeze({
  MATCH_SNAPSHOT: 'match:snapshot',
  MATCH_FINISHED: 'match:finished',
});

export const ERROR_CODES = Object.freeze({
  NOT_A_PARTICIPANT: 'NOT_A_PARTICIPANT',
  WRONG_PHASE: 'WRONG_PHASE',
  STALE_ROUND: 'STALE_ROUND',
  ABILITY_UNAVAILABLE: 'ABILITY_UNAVAILABLE',
  ABILITY_SPENT: 'ABILITY_SPENT',
  ABILITY_ONE_PER_ROUND: 'ABILITY_ONE_PER_ROUND',
  ABILITY_NOT_NOW: 'ABILITY_NOT_NOW',
  PLAYER_ELIMINATED: 'PLAYER_ELIMINATED',
  ALREADY_ANSWERED: 'ALREADY_ANSWERED',
  ROUND_CLOSED: 'ROUND_CLOSED',
  INVALID_OPTION: 'INVALID_OPTION',
  MATCH_OVER: 'MATCH_OVER',
  GRACE_EXPIRED: 'GRACE_EXPIRED',
  // Gateway and queue
  INVALID_PAYLOAD: 'INVALID_PAYLOAD',
  RATE_LIMITED: 'RATE_LIMITED',
  TOO_MANY_TABS: 'TOO_MANY_TABS',
  ALREADY_QUEUED: 'ALREADY_QUEUED',
  ALREADY_IN_MATCH: 'ALREADY_IN_MATCH',
  NOT_QUEUED: 'NOT_QUEUED',
  LEVEL_TOO_LOW: 'LEVEL_TOO_LOW',
  ARENA_UNAVAILABLE: 'ARENA_UNAVAILABLE',
  LANGUAGE_UNAVAILABLE: 'LANGUAGE_UNAVAILABLE',
  MODE_UNAVAILABLE: 'MODE_UNAVAILABLE',
  PARTY_TOO_BIG: 'PARTY_TOO_BIG',
  RANKED_SOLO_ONLY: 'RANKED_SOLO_ONLY',
  TOPIC_UNAVAILABLE: 'TOPIC_UNAVAILABLE',
  TOPIC_UNRANKED: 'TOPIC_UNRANKED',
  CHARACTER_LOCKED: 'CHARACTER_LOCKED',
  PLAYER_NOT_FOUND: 'PLAYER_NOT_FOUND',
  FRIEND_SELF: 'FRIEND_SELF',
  FRIEND_LIMIT: 'FRIEND_LIMIT',
  FRIEND_REQUEST_LIMIT: 'FRIEND_REQUEST_LIMIT',
  NO_SUCH_REQUEST: 'NO_SUCH_REQUEST',
  NOT_FRIENDS: 'NOT_FRIENDS',
  PLAYER_OFFLINE: 'PLAYER_OFFLINE',
  PLAYER_BUSY: 'PLAYER_BUSY',
  PARTY_FULL: 'PARTY_FULL',
  PARTY_LEADER_ONLY: 'PARTY_LEADER_ONLY',
  INVITE_EXPIRED: 'INVITE_EXPIRED',
  NOT_IN_PARTY: 'NOT_IN_PARTY',
  NOT_PARTY_MEMBER: 'NOT_PARTY_MEMBER',
  PARTY_NOT_READY: 'PARTY_NOT_READY',
  LINK_INVALID: 'LINK_INVALID',
  IN_CUP: 'IN_CUP',
  ROOM_NOT_FOUND: 'ROOM_NOT_FOUND',
  ROOM_FULL: 'ROOM_FULL',
  ROOM_PLAYING: 'ROOM_PLAYING',
  ROOM_HOST_ONLY: 'ROOM_HOST_ONLY',
  ROOM_NOT_ENOUGH: 'ROOM_NOT_ENOUGH',
  ROOM_ONE_TEAM: 'ROOM_ONE_TEAM',
  ROOM_TEAM_FULL: 'ROOM_TEAM_FULL',
  NOT_IN_ROOM: 'NOT_IN_ROOM',
  NOT_ROOM_MEMBER: 'NOT_ROOM_MEMBER',
  NO_ROOM_CARD: 'NO_ROOM_CARD',
  ROOM_INVITE_NOT_ALLOWED: 'ROOM_INVITE_NOT_ALLOWED',
  LIKE_NOT_ALLOWED: 'LIKE_NOT_ALLOWED',
  LIKE_TOO_LATE: 'LIKE_TOO_LATE',
  NO_SUCH_MAIL: 'NO_SUCH_MAIL',
  MAIL_HAS_COINS: 'MAIL_HAS_COINS',
  NOT_IN_CUP: 'NOT_IN_CUP',
  IN_PLACEMENT: 'IN_PLACEMENT',
  NOT_IN_PLACEMENT: 'NOT_IN_PLACEMENT',
  PLACEMENT_COOLDOWN: 'PLACEMENT_COOLDOWN',
  NOTHING_TO_PLACE: 'NOTHING_TO_PLACE',
  IN_PRACTICE: 'IN_PRACTICE',
  NOT_IN_PRACTICE: 'NOT_IN_PRACTICE',
  CHAPTER_LOCKED: 'CHAPTER_LOCKED',
  NO_MISTAKES: 'NO_MISTAKES',
  ITEM_OWNED: 'ITEM_OWNED',
  ITEM_LOCKED: 'ITEM_LOCKED',
  NOT_ENOUGH_COINS: 'NOT_ENOUGH_COINS',
  ITEM_NOT_OWNED: 'ITEM_NOT_OWNED',
  NOTHING_TO_CLAIM: 'NOTHING_TO_CLAIM',
  MISSION_NOT_DONE: 'MISSION_NOT_DONE',
  PASS_ITEM: 'PASS_ITEM',
  PASS_TIER_LOCKED: 'PASS_TIER_LOCKED',
  NO_PASS_SEASON: 'NO_PASS_SEASON',
  NOTHING_TO_PRACTISE: 'NOTHING_TO_PRACTISE',
  NOT_COLLEGE_EMAIL: 'NOT_COLLEGE_EMAIL',
  CAMPUS_EMAIL_TAKEN: 'CAMPUS_EMAIL_TAKEN',
  CAMPUS_CODE_WRONG: 'CAMPUS_CODE_WRONG',
  CAMPUS_CODE_EXPIRED: 'CAMPUS_CODE_EXPIRED',
  CAMPUS_WAIT: 'CAMPUS_WAIT',
  CAMPUS_CODES_TODAY: 'CAMPUS_CODES_TODAY',
  CAMPUS_CHANGE_COOLDOWN: 'CAMPUS_CHANGE_COOLDOWN',
  SHOWDOWN_NOT_OPEN: 'SHOWDOWN_NOT_OPEN',
  SHOWDOWN_STARTED: 'SHOWDOWN_STARTED',
  NOT_IN_SHOWDOWN: 'NOT_IN_SHOWDOWN',
  WAR_NOT_OPEN: 'WAR_NOT_OPEN',
  WAR_STARTED: 'WAR_STARTED',
  WAR_NOT_COUNTED: 'WAR_NOT_COUNTED',
  NOT_IN_WAR: 'NOT_IN_WAR',
  CUP_HOST_ONLY: 'CUP_HOST_ONLY',
  CUP_FULL: 'CUP_FULL',
  CUP_STARTED: 'CUP_STARTED',
  CUP_TOO_SMALL: 'CUP_TOO_SMALL',
  REPORT_SELF: 'REPORT_SELF',
  CHAT_LEVEL: 'CHAT_LEVEL',
  CHAT_NOT_NOW: 'CHAT_NOT_NOW',
  CHAT_NO_ONE: 'CHAT_NO_ONE',
  CHAT_INVALID: 'CHAT_INVALID',
  VOICE_LEVEL: 'VOICE_LEVEL',
  YOU_BLOCKED: 'YOU_BLOCKED',
  PLAYER_UNAVAILABLE: 'PLAYER_UNAVAILABLE',
  BLOCK_LIMIT: 'BLOCK_LIMIT',
  ACCOUNT_SUSPENDED: 'ACCOUNT_SUSPENDED',
  ACCOUNT_DELETED: 'ACCOUNT_DELETED',
  INTERNAL: 'INTERNAL',
  // REST auth
  INVALID_INPUT: 'INVALID_INPUT',
  EMAIL_TAKEN: 'EMAIL_TAKEN',
  USERNAME_TAKEN: 'USERNAME_TAKEN',
  USERNAME_NOT_ALLOWED: 'USERNAME_NOT_ALLOWED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  LOGIN_THROTTLED: 'LOGIN_THROTTLED',
  RESET_LINK_INVALID: 'RESET_LINK_INVALID',
  MAIL_UNAVAILABLE: 'MAIL_UNAVAILABLE',
  SESSION_EXPIRED: 'SESSION_EXPIRED',
  WRONG_PASSWORD: 'WRONG_PASSWORD',
  SAME_PASSWORD: 'SAME_PASSWORD',
  FINISH_MATCH_FIRST: 'FINISH_MATCH_FIRST',
  FORBIDDEN_ORIGIN: 'FORBIDDEN_ORIGIN',
  NOT_FOUND: 'NOT_FOUND',
  COMMUNITY_LEVEL: 'COMMUNITY_LEVEL',
  COMMUNITY_REVIEW_LEVEL: 'COMMUNITY_REVIEW_LEVEL',
  COMMUNITY_TODAY: 'COMMUNITY_TODAY',
  COMMUNITY_INVALID: 'COMMUNITY_INVALID',
  COMMUNITY_GONE: 'COMMUNITY_GONE',
});

export const ERROR_MESSAGES = Object.freeze({
  NOT_A_PARTICIPANT: 'You are not in this match.',
  WRONG_PHASE: 'That action is not available right now.',
  STALE_ROUND: 'That round is already over.',
  ABILITY_UNAVAILABLE: "You didn't bring that ability to this match.",
  ABILITY_SPENT: 'You already used that ability this match.',
  ABILITY_ONE_PER_ROUND: 'One ability per round.',
  ABILITY_NOT_NOW: 'Use an ability before you answer.',
  PLAYER_ELIMINATED: 'You have been eliminated.',
  ALREADY_ANSWERED: 'You already answered this round.',
  ROUND_CLOSED: 'Time is up for this round.',
  INVALID_OPTION: 'That option is not part of your question.',
  MATCH_OVER: 'This match has ended.',
  GRACE_EXPIRED: 'You were away too long and were eliminated.',
  INVALID_PAYLOAD: 'That request was malformed.',
  RATE_LIMITED: 'Slow down — too many actions.',
  TOO_MANY_TABS: 'FireTech is open in too many tabs. Close one and reload.',
  ALREADY_QUEUED: 'You are already searching for a match.',
  ALREADY_IN_MATCH: 'You are already in a match.',
  NOT_QUEUED: 'You are not searching for a match.',
  LEVEL_TOO_LOW: 'Ranked play unlocks at level 5.',
  ARENA_UNAVAILABLE: 'That arena is not open yet.',
  LANGUAGE_UNAVAILABLE: 'That language is not available in this arena yet.',
  MODE_UNAVAILABLE: 'That mode is not open yet.',
  PARTY_TOO_BIG: 'Your party is bigger than a team in this mode. Pick Squad, or Solo.',
  RANKED_SOLO_ONLY: 'Ranked is Solo only. Duo and Squad are casual.',
  TOPIC_UNAVAILABLE: 'Not enough questions for that topic and level yet. Pick another one.',
  TOPIC_UNRANKED: 'Ranked plays the mix of every topic at Auto level. Pick those, or turn Ranked off.',
  CHARACTER_LOCKED: 'That character unlocks at a higher level.',
  PLAYER_NOT_FOUND: 'No player has that UID.',
  FRIEND_SELF: 'That is your own UID.',
  FRIEND_LIMIT: 'A friends list holds 100 players. Remove someone first.',
  FRIEND_REQUEST_LIMIT: 'Too many requests are waiting. Let some get answered first.',
  NO_SUCH_REQUEST: 'That request is no longer there.',
  NOT_FRIENDS: 'You can only invite friends to your party.',
  PLAYER_OFFLINE: 'That player is offline.',
  PLAYER_BUSY: 'That player is in a match right now.',
  PARTY_FULL: 'The party is full.',
  PARTY_LEADER_ONLY: 'Only the party leader can do that.',
  INVITE_EXPIRED: 'That invite has expired.',
  NOT_IN_PARTY: 'You are not in a party.',
  NOT_PARTY_MEMBER: 'That player is not in your party.',
  PARTY_NOT_READY: 'Wait until everyone in your party taps Ready.',
  LINK_INVALID: 'That party link has expired or the party is closed.',
  ROOM_NOT_FOUND: 'No room has that code. Check it with the host.',
  ROOM_FULL: 'That room is full.',
  ROOM_PLAYING: 'That room is in a match right now. Try again when it ends.',
  ROOM_HOST_ONLY: 'Only the room host can do that.',
  ROOM_NOT_ENOUGH: 'You need at least 2 players to start. Share the code!',
  ROOM_ONE_TEAM: 'Everyone is on one team. Move someone to another team, or turn on bots.',
  ROOM_TEAM_FULL: 'That team is full.',
  NOT_IN_ROOM: 'You are not in a room.',
  NOT_ROOM_MEMBER: 'That player is not in your room.',
  NO_ROOM_CARD: 'You need a Room Card to start. Buy one in the Store (Cards tab) with coins.',
  ROOM_INVITE_NOT_ALLOWED: 'You can invite your friends and players from your recent matches.',
  LIKE_NOT_ALLOWED: 'You can like the other players of your match (Custom Rooms aside).',
  LIKE_TOO_LATE: 'Likes for that match are closed: like players during a match or within 10 minutes after it.',
  NO_SUCH_MAIL: 'That mail is gone (it may have expired).',
  MAIL_HAS_COINS: 'Claim the coins first: deleting would throw them away.',
  IN_CUP: "You're in a Friends Cup: your matches start from the cup. Leave it to play normal matches.",
  NOT_IN_CUP: 'You are not in a cup.',
  IN_PLACEMENT: 'Finish or quit your placement test first.',
  NOT_IN_PLACEMENT: 'You are not taking a placement test.',
  PLACEMENT_COOLDOWN: 'You took this placement test recently. You can retake it a week after the last one.',
  NOTHING_TO_PLACE: 'Your level already opens every chapter a placement test can.',
  IN_PRACTICE: 'Finish or stop your practice first.',
  NOT_IN_PRACTICE: 'You are not practising right now.',
  CHAPTER_LOCKED: 'That chapter is not open at your level yet.',
  NO_MISTAKES: 'No mistakes to retry right now. Questions you miss in matches wait here until you get them right.',
  ITEM_OWNED: 'You already own that.',
  ITEM_LOCKED: 'That item unlocks at a higher level or after more matches.',
  NOT_ENOUGH_COINS: 'Not enough coins yet. Play matches to earn more.',
  ITEM_NOT_OWNED: 'Get that item in the Store first.',
  NOTHING_TO_CLAIM: 'Nothing to claim there right now.',
  MISSION_NOT_DONE: 'Finish the mission first, then claim it.',
  PASS_ITEM: "That item comes from the Tech Pass: it can't be bought. Climb the pass to earn it.",
  PASS_TIER_LOCKED: 'Reach that tier first: every match you play earns Pass XP.',
  NO_PASS_SEASON: 'No Tech Pass season is running right now. The next one starts soon!',
  NOTHING_TO_PRACTISE: 'There are no questions for that chapter in your language yet.',
  NOT_COLLEGE_EMAIL: 'Use your college email: one ending in .ac.in or .edu.in.',
  CAMPUS_EMAIL_TAKEN: 'That college email already verified another FireTech account.',
  CAMPUS_CODE_WRONG: "That code isn't right. Check the email and try again.",
  CAMPUS_CODE_EXPIRED: 'That code has expired or was used up. Ask for a new one.',
  CAMPUS_WAIT: 'A code is on its way. Wait a minute before asking for another.',
  CAMPUS_CODES_TODAY: 'Too many codes today. Try again tomorrow.',
  CAMPUS_CHANGE_COOLDOWN: 'You verified your college recently. You can change it 90 days after verifying.',
  SHOWDOWN_NOT_OPEN: 'Joining opens 10 minutes before the Daily Showdown.',
  SHOWDOWN_STARTED: "Today's Showdown has already started. See you tomorrow!",
  NOT_IN_SHOWDOWN: "You haven't joined today's Showdown.",
  WAR_NOT_OPEN: 'Joining opens 30 minutes before the College War.',
  WAR_STARTED: "This week's College War has already started. See you next Sunday!",
  WAR_NOT_COUNTED: 'College Wars are for verified students with 20 ranked matches.',
  NOT_IN_WAR: "You haven't joined this week's College War.",
  CUP_HOST_ONLY: 'Only the cup host can do that.',
  CUP_FULL: 'The cup is full (8 players).',
  CUP_STARTED: 'That cup has already started.',
  CUP_TOO_SMALL: 'A cup needs at least 2 players. Invite a friend first.',
  REPORT_SELF: 'You cannot report yourself.',
  CHAT_LEVEL: 'Typing to match teammates unlocks at level 3. Quick Chat works now.',
  CHAT_NOT_NOW: 'Typing opens between rounds, so nobody can type an answer. Quick Chat works now.',
  CHAT_NO_ONE: 'There is no one to talk to here: chat is for your team, or your party outside a match.',
  CHAT_INVALID: "That message can't be sent.",
  VOICE_LEVEL: 'Team voice with other players unlocks at level 3.',
  YOU_BLOCKED: 'You blocked this player. Unblock them first.',
  PLAYER_UNAVAILABLE: "You can't add this player.",
  BLOCK_LIMIT: 'Your block list is full (200 players). Unblock someone first.',
  ACCOUNT_SUSPENDED: 'This account is suspended for breaking the FireTech terms.',
  INTERNAL: 'Something went wrong on our side.',
  ACCOUNT_DELETED: 'This account was deleted.',
  INVALID_INPUT: 'Please check the highlighted fields.',
  EMAIL_TAKEN: 'An account with that email already exists.',
  USERNAME_TAKEN: 'That username is taken.',
  USERNAME_NOT_ALLOWED: "That username isn't allowed. Please pick another.",
  INVALID_CREDENTIALS: 'Wrong email or password.',
  LOGIN_THROTTLED: 'Too many wrong passwords for this account. Try again in a minute.',
  RESET_LINK_INVALID: 'That reset link has expired or was already used. Ask for a new one.',
  MAIL_UNAVAILABLE: "Password reset isn't available yet. Please try again later.",
  SESSION_EXPIRED: 'Your session has ended. Please sign in again.',
  WRONG_PASSWORD: "That isn't your current password.",
  SAME_PASSWORD: 'The new password must be different from the current one.',
  FINISH_MATCH_FIRST: 'Finish or leave your match first.',
  FORBIDDEN_ORIGIN: 'Requests from this site are not allowed.',
  NOT_FOUND: 'Not found.',
  COMMUNITY_LEVEL: 'Writing questions opens at level 10.',
  COMMUNITY_REVIEW_LEVEL: 'Reviewing questions opens at level 15.',
  COMMUNITY_TODAY: "That's 3 questions today. Come back tomorrow!",
  COMMUNITY_INVALID: "That question isn't ready to send yet.",
  COMMUNITY_GONE: 'That question was already decided, or you already reviewed it.',
});
