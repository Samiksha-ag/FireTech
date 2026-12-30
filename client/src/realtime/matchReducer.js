// Reduces server events into UI state. Pure, so every screen renders from one
// object and a rejoin (match:state) rebuilds it through the same code path.
//
// Times: the server sends its own timestamps plus `serverNow`. We keep
// offset = serverNow - localReceivedAt and convert server times to local ones
// once, so the client never needs its own clock to be right.
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { CHAT, itemById } from '@firetech/shared/constants';

/** The toast for a reward: coins, and any Tech Pass items that came with them. */
export function rewardMessage({ coins, items = [], roomCards = 0 }) {
  const names = (items ?? []).map((id) => itemById(id)?.name).filter(Boolean);
  if (roomCards > 0 && !names.length) {
    const cards = `${roomCards} Room Card${roomCards === 1 ? '' : 's'}`;
    return coins > 0 ? `+${coins} coins and ${cards}! Host a match from 🔑 Custom Room.` : `+${cards}! Host a match from 🔑 Custom Room.`;
  }
  if (!names.length) return `+${coins} coins! Spend them in the Store.`;
  const got = names.join(', ');
  const wear = names.length > 1 ? 'Wear them' : 'Wear it';
  return coins > 0 ? `+${coins} coins and ${got}! ${wear} from the Store.` : `You got ${got}! ${wear} from the Store.`;
}

/** What leaving cost, in one sentence for the toast. */
export function leftMessage({ placement, penalty }) {
  if (placement == null) {
    // Duo/Squad, with the team still in: you share its result when it ends.
    const loss = penalty ? ` You lose ${penalty.xp} XP when it ends.` : '';
    return `You left the match. Your team plays on.${loss}`;
  }
  if (!penalty) return `You left the match. Your #${placement} finish still counts.`;
  const loss = [`${penalty.xp} XP`, penalty.rating ? `${penalty.rating} rating` : null].filter(Boolean).join(' and ');
  return `You left the match and were placed #${placement}. You lose ${loss} when it ends.`;
}

const LEAVE_MATCH_ERRORS = new Set([ERR.MATCH_OVER, ERR.NOT_A_PARTICIPANT, ERR.GRACE_EXPIRED]);

export function initialState(me) {
  return {
    me, // { uid, username }
    connection: 'connecting', // connected | reconnecting | failed
    screen: 'home', // home | queue | match | end
    lastQueue: null,
    queue: null, // { position, elapsedMs, searchWidth, receivedAt }
    match: null, // { matchId, mode, arena, difficulty, ranked, language, phase, phaseEndsAt (local) }
    players: [],
    missions: null, // today's missions and login calendar, with resetsAt (local)
    reward: null, // the last reward claimed: { kind, id, coins, at }, for the celebration
    pass: null, // pass — your Tech Pass: { season: { id, number, name, endsAt } | null, next: { ..., startsAt } | null, xp, tier, perTier, claimed }
    mail: null, // mail — your inbox, newest first: [{ id, kind, title, body, coins, sentAt, expiresAt, read, claimed }]
    room: null, // room:update — your Custom Room { code, host, mode, arena, language, bots, playing, teams, max, players }
    emotes: {}, // uid → { id, at }: the last emote each lobby player played (you, and your party via party:emote)
    round: null, // { roundIndex, totalRounds, difficulty, damage, question, deadlineAt (local), windowMs, selected, submitted, acked }
    reveal: null, // round:result payload
    feed: [], // eliminations, newest last
    end: null,
    toast: null,
    profile: null, // profile:update — rank, level, character
    profileAtStart: null, // the profile when the match began, to show what changed
    arenas: null, // arenas:status — [{ id, difficulties }] the server can run; null until it arrives
    notes: [], // Battle Notes: every question you answered this match, with the answer and why
    friends: null, // friends:update — { friends: [{ uid, username, characterId, level, rating, status }], incoming, outgoing }
    friendSearch: null, // { uid, pending } while searching, then { uid, player | null }
    party: null, // party:update — { id, leader, members: [{ uid, username, characterId, level }], invited: [uid] }
    partyInvites: [], // party:invited, newest last — { partyId, from, size, expiresAt (local) }
    roomInvites: [], // room:invited, newest last — { code, from, format, arena, players, max, expiresAt (local) }
    savedNotes: null, // notes:page — { matches, next, pending }: Battle Notes from past matches, newest first
    cup: null, // cup:update — your Friends Cup (entrants, bracket); nextRoundAt is local time
    cupInvites: [], // cup:invited, newest last — { cupId, from, arena, size, expiresAt (local) }
    leaderboards: {}, // 'scope:board' (region:level, friends:rank…) → { entries, you }
    profileView: null, // { uid, pending } while loading, then { uid, player | null }
    liked: { matchId: null, uids: [] }, // match:liked — who you liked in your latest match
    reported: [], // uids you reported this session, so the button shows "Reported"
    blocked: [], // blocked:update — cards of players you blocked
    recent: null, // { pending } while loading, then recent:players — { players: [card + lastPlayedAt, arena] }
    // A placement test: { arena, pending } until the first step, then the step
    // (deadlineAt local), the reveal of the answer, and finally `done`.
    placement: null,
    skills: null, // skills:map — { matches, arenas: [{ arena, topics, mistakes }], pending }
    // A practice session: { request, pending } until the first step, then the
    // step, its reveal, and `done`. `request` is what was asked, for "Again".
    practice: null,
    online: null, // online — { online, inMatch, searching }: real players right now, bots never counted
    // Daily Showdown: showdown:status with startsAt / joinOpensAt / endsAt in local time, and
    // showdown:entry — { day, joined, playing, missed, result } — for you.
    showdown: null,
    showdownEntry: null,
    // Squad revive round: knocked out with your team still in, so the next
    // questions can bring you back (once a match). Cleared when it can't any more.
    reviveChance: false,
    // Campus Wars: campus:boards (endsAt local) with `pending` while loading, and
    // the verification in progress: { pending } while a code is asked for, then
    // campus:code:sent with expiresAt / resendAt local, plus `confirming`.
    campus: null,
    campusVerify: null,
    // College Wars: war:status (startsAt / joinOpensAt / endsAt local) and your war:entry.
    war: null,
    warEntry: null,
    skillCard: null, // skillcard — { card: { id, since } | null, stats }: your Proof-of-Skill card
    // Community Questions: your list (community:list), the question you review
    // ({ pending } while asked for, then { question | null }), and `sending` while a submission is out.
    community: null,
    communityReview: null,
    communitySending: false,
    // Team and party chat (chat:message), newest last, and players you muted this session.
    chat: { team: [], party: [] },
    chatMuted: [],
    // voice:peers — who is in your team's or party's voice ({ channel: null } when you have none).
    voice: { channel: null, peers: [] },
  };
}

/** Adds a chat line to its channel, keeping the last CHAT.SHOWN. Lines from muted players never land. */
export function addChatLine(chat, muted, message) {
  if (muted.includes(message.from?.uid) || !CHAT.CHANNELS.includes(message.channel)) return chat;
  const lines = chat[message.channel];
  if (lines.some((l) => l.id === message.id)) return chat; // another tab of ours already had it
  return { ...chat, [message.channel]: [...lines, message].slice(-CHAT.SHOWN) };
}

/** The toast when a teammate went: they left, went offline, or the leader removed them. Null if it was you who did it. */
export function teammateLeftMessage(left, myUid) {
  if (!left || left.uid === myUid || left.by === myUid) return null;
  const lead = left.newLeader ? ` ${left.newLeader} leads the team now.` : '';
  if (left.reason === 'offline') return `📴 Your teammate ${left.username} went offline and left the team.${lead}`;
  if (left.reason === 'kicked') return `${left.username} was removed from the team.`;
  return `🚪 Your friend ${left.username} left the team.${lead}`;
}

/** The toast for a friends:update notice: someone sent you a request, or accepted yours. */
export function friendNotice(notice) {
  if (!notice?.username) return null;
  if (notice.kind === 'request') return `${notice.username} sent you a friend request.`;
  if (notice.kind === 'accepted') return `${notice.username} is now your friend.`;
  return null;
}

/** Where `uid` stands with you, from your lists. */
export function relationIn(lists, uid, myUid) {
  if (uid === myUid) return 'self';
  for (const status of ['friends', 'incoming', 'outgoing']) if (lists?.[status]?.some((f) => f.uid === uid)) return status;
  return 'none';
}

const toLocal = (serverTime, serverNow, receivedAt) => serverTime - (serverNow - receivedAt);

function updatePlayer(players, uid, patch) {
  return players.map((p) => (p.uid === uid ? { ...p, ...patch } : p));
}

/** One Battle Notes entry per answered round: the question, your pick, the right answer and why. */
function addNote(notes, round, result) {
  if (!result.you || !round?.question || round.roundIndex !== result.roundIndex) return notes;
  if (notes.some((n) => n.roundIndex === result.roundIndex)) return notes;
  const picked = round.submitted && round.submitted !== 'unknown' ? round.submitted : null;
  return [
    ...notes,
    {
      roundIndex: result.roundIndex,
      difficulty: round.difficulty,
      question: round.question,
      picked,
      correctOptionId: result.correctOptionId,
      correct: result.you.correct,
      explanation: result.explanation ?? null,
      topic: result.topic ?? null,
      author: result.author ?? null, // a community question's writer
    },
  ];
}

export function matchReducer(state, action) {
  const { type, payload, receivedAt } = action;
  switch (type) {
    // ---------------------------------------------------------- connection
    case 'conn:connected':
      return { ...state, connection: 'connected' };
    case 'conn:lost':
      return { ...state, connection: 'reconnecting' };
    case 'conn:failed':
      return { ...state, connection: 'failed', toast: { code: 'CONNECT', message: payload.message } };

    case S.PROFILE_UPDATE:
      return { ...state, profile: payload };
    case S.MISSIONS: {
      const { resetsInMs, ...rest } = payload;
      return { ...state, missions: { ...rest, resetsAt: receivedAt + resetsInMs } };
    }
    case S.REWARD_CLAIMED:
      return { ...state, reward: { ...payload, at: receivedAt }, toast: { kind: 'info', message: rewardMessage(payload), at: receivedAt } };
    case S.ARENAS_STATUS:
      return { ...state, arenas: payload.arenas };
    case S.ONLINE:
      return { ...state, online: payload };
    case S.SHOWDOWN_STATUS: {
      const { startsInMs, joinOpensInMs, endsInMs, ...rest } = payload;
      return { ...state, showdown: { ...rest, startsAt: receivedAt + startsInMs, joinOpensAt: receivedAt + joinOpensInMs, endsAt: receivedAt + endsInMs } };
    }
    case S.SHOWDOWN_ENTRY:
      return { ...state, showdownEntry: payload };
    case S.WAR_STATUS: {
      const { startsInMs, joinOpensInMs, endsInMs, ...rest } = payload;
      return { ...state, war: { ...rest, startsAt: receivedAt + startsInMs, joinOpensAt: receivedAt + joinOpensInMs, endsAt: receivedAt + endsInMs } };
    }
    case S.WAR_ENTRY:
      return { ...state, warEntry: payload };
    case S.SKILL_CARD:
      return { ...state, skillCard: payload };
    case 'local:communitySend':
      return { ...state, communitySending: true };
    case S.COMMUNITY_SUBMITTED:
      return { ...state, communitySending: false, communitySentAt: receivedAt, toast: { code: 'COMMUNITY_SUBMITTED', message: 'Sent for review. Thanks for writing it!', at: receivedAt } };
    case S.COMMUNITY_LIST:
      return { ...state, community: payload };
    case 'local:communityReview':
      return { ...state, communityReview: { pending: true } };
    case S.COMMUNITY_REVIEW:
      return { ...state, communityReview: { question: payload.question } };
    case S.COMMUNITY_VOTED:
      return { ...state, communityReview: state.communityReview?.question?.id === payload.id ? { voted: payload.id } : state.communityReview };
    case 'local:campus':
      return { ...state, campus: { ...(state.campus ?? {}), pending: true } };
    case S.CAMPUS_BOARDS: {
      const { endsInMs, ...boards } = payload;
      return { ...state, campus: { ...boards, endsAt: receivedAt + endsInMs } };
    }
    case 'local:campusStart':
      return { ...state, campusVerify: { ...(state.campusVerify ?? {}), pending: true } };
    case S.CAMPUS_CODE_SENT: {
      const { expiresInMs, resendInMs, ...sent } = payload;
      return { ...state, campusVerify: { ...sent, expiresAt: receivedAt + expiresInMs, resendAt: receivedAt + resendInMs } };
    }
    case 'local:campusConfirm':
      return state.campusVerify ? { ...state, campusVerify: { ...state.campusVerify, confirming: true } } : state;
    case 'local:campusCancel':
      return { ...state, campusVerify: null };
    case S.CAMPUS_VERIFIED:
      return { ...state, campusVerify: null, campus: state.campus ? { ...state.campus, stale: true } : null, toast: { kind: 'info', message: `Verified: you play for ${payload.college}.`, at: receivedAt } };

    // ------------------------------------------------------------ friends
    case S.FRIENDS_UPDATE: {
      const { notice, ...lists } = payload;
      const message = friendNotice(notice);
      // A search card goes stale when the relation changes (you sent, they accepted...).
      const search = state.friendSearch?.player ? { ...state.friendSearch, player: { ...state.friendSearch.player, relation: relationIn(lists, state.friendSearch.uid, state.me.uid) } } : state.friendSearch;
      return { ...state, friends: lists, friendSearch: search, ...(message ? { toast: { kind: 'info', message, at: receivedAt } } : {}) };
    }
    case S.FRIEND_PRESENCE:
      if (!state.friends) return state;
      return { ...state, friends: { ...state.friends, friends: updatePlayer(state.friends.friends, payload.uid, { status: payload.status }) } };
    // -------------------------------------------------------- leaderboards
    case S.LEADERBOARD:
      return { ...state, leaderboards: { ...state.leaderboards, [`${payload.scope ?? 'region'}:${payload.board}`]: { entries: payload.entries, you: payload.you } } };
    case 'local:openProfile':
      return { ...state, profileView: { uid: payload.uid, pending: true } };
    case 'local:closeProfile':
      return { ...state, profileView: null };
    case S.BLOCKED_UPDATE:
      return { ...state, blocked: payload.blocked };
    case 'local:recent':
      return { ...state, recent: { players: state.recent?.players ?? [], pending: true } };
    case S.RECENT_PLAYERS:
      return { ...state, recent: { players: payload.players } };

    case S.REPORT_RECEIVED:
      return {
        ...state,
        reported: state.reported.includes(payload.uid) ? state.reported : [...state.reported, payload.uid],
        toast: { kind: 'info', message: 'Thanks. A moderator will take a look.', at: receivedAt },
      };

    case S.PROFILE_VIEW:
      if (state.profileView?.uid !== payload.uid) return state;
      return { ...state, profileView: { uid: payload.uid, player: payload.player } };
    case S.MATCH_LIKED: {
      const same = state.liked.matchId === payload.matchId;
      const uids = same ? (state.liked.uids.includes(payload.uid) ? state.liked.uids : [...state.liked.uids, payload.uid]) : [payload.uid];
      const p = state.profileView?.player;
      const profileView = p?.uid === payload.uid ? { ...state.profileView, player: { ...p, likes: payload.likes } } : state.profileView;
      return { ...state, liked: { matchId: payload.matchId, uids }, profileView };
    }
    case S.LIKE_RECEIVED:
      return { ...state, toast: { kind: 'info', message: `👍 ${payload.from.username} liked you`, at: receivedAt } };

    // -------------------------------------------------------------- party
    case S.CHAT_MESSAGE:
      return { ...state, chat: addChatLine(state.chat, state.chatMuted, payload) };
    case 'local:chatMute': {
      const { uid, muted } = payload;
      const chatMuted = muted ? [...new Set([...state.chatMuted, uid])] : state.chatMuted.filter((u) => u !== uid);
      // Muting also clears what they already said.
      const chat = muted ? { team: state.chat.team.filter((l) => l.from.uid !== uid), party: state.chat.party.filter((l) => l.from.uid !== uid) } : state.chat;
      return { ...state, chatMuted, chat };
    }
    case S.VOICE_PEERS:
      return { ...state, voice: { channel: payload.channel ?? null, peers: payload.peers ?? [] } };
    case S.PARTY_UPDATE: {
      const gone = teammateLeftMessage(payload.left, state.me?.uid);
      return {
        ...state,
        chat: payload.party ? state.chat : { ...state.chat, party: [] },
        party: payload.party,
        partyInvites: payload.party ? state.partyInvites.filter((i) => i.partyId !== payload.party.id) : state.partyInvites,
        ...(payload.kickedBy ? { toast: { kind: 'info', message: `${payload.kickedBy} removed you from the party.`, at: receivedAt } } : {}),
        ...(gone ? { toast: { kind: 'info', message: gone, at: receivedAt } } : {}),
      };
    }
    case S.MAIL:
      return { ...state, mail: payload.mail };
    case S.PASS: {
      const { season, next, ...rest } = payload;
      return {
        ...state,
        pass: {
          ...rest,
          season: season ? { id: season.id, number: season.number, name: season.name, endsAt: receivedAt + season.endsInMs } : null,
          next: next ? { id: next.id, number: next.number, name: next.name, startsAt: receivedAt + next.startsInMs } : null,
        },
      };
    }
    case S.ROOM_UPDATE: {
      const why = payload.kickedBy ? `${payload.kickedBy} removed you from the room.` : payload.closed ? 'Your room closed: nobody used it for a while.' : null;
      // Being in a room answers any invite to it.
      const roomInvites = payload.room ? state.roomInvites.filter((i) => i.code !== payload.room.code) : state.roomInvites;
      return { ...state, room: payload.room, roomInvites, ...(why ? { toast: { kind: 'info', message: why, at: receivedAt } } : {}) };
    }
    case S.PARTY_EMOTE:
      return { ...state, emotes: { ...state.emotes, [payload.uid]: { id: payload.id, at: receivedAt } } };
    case 'local:emote':
      return { ...state, emotes: { ...state.emotes, [payload.uid]: { id: payload.id, at: payload.at } } };
    case S.ROOM_INVITED: {
      const { expiresInMs, ...rest } = payload;
      return { ...state, roomInvites: [...state.roomInvites.filter((i) => i.code !== payload.code), { ...rest, expiresAt: receivedAt + expiresInMs }] };
    }
    case 'local:roomInviteAnswered':
      return { ...state, roomInvites: state.roomInvites.filter((i) => i.code !== payload.code) };
    case S.PARTY_INVITED: {
      const { expiresInMs, ...rest } = payload;
      const invite = { ...rest, expiresAt: receivedAt + expiresInMs };
      return { ...state, partyInvites: [...state.partyInvites.filter((i) => i.partyId !== payload.partyId), invite] };
    }
    case 'local:notes':
      // The old pages stay up while loading; the answer decides whether they are replaced.
      return { ...state, savedNotes: { matches: state.savedNotes?.matches ?? [], next: state.savedNotes?.next ?? null, pending: true } };
    case 'local:placementStart':
      return { ...state, placement: { arena: payload.arena, pending: true } };
    case S.PLACEMENT_STEP: {
      const { answerInMs, ...step } = payload;
      return { ...state, placement: { ...step, deadlineAt: receivedAt + answerInMs, picked: null, reveal: null, done: null } };
    }
    case 'local:placementPick':
      return state.placement && !state.placement.picked ? { ...state, placement: { ...state.placement, picked: payload.optionId } } : state;
    case S.PLACEMENT_REVEAL:
      return state.placement ? { ...state, placement: { ...state.placement, reveal: payload } } : state;
    case S.PLACEMENT_DONE:
      return { ...state, placement: { ...(state.placement ?? {}), arena: payload.arena, done: payload } };
    case 'local:placementClose':
      return { ...state, placement: null };
    case 'local:practiceStart':
      return { ...state, practice: { request: payload, pending: true } };
    case S.PRACTICE_STEP:
      return { ...state, practice: { request: state.practice?.request ?? null, ...payload, picked: null, reveal: null, done: null } };
    case 'local:practicePick':
      return state.practice && !state.practice.picked ? { ...state, practice: { ...state.practice, picked: payload.optionId } } : state;
    case S.PRACTICE_REVEAL:
      return state.practice ? { ...state, practice: { ...state.practice, reveal: payload } } : state;
    case S.PRACTICE_DONE:
      return { ...state, practice: { ...(state.practice ?? {}), done: payload } };
    case 'local:practiceSummary':
      return state.practice ? { ...state, practice: { ...state.practice, showSummary: true } } : state;
    case 'local:practiceClose':
      return { ...state, practice: null };
    case 'local:skills':
      return { ...state, skills: { ...(state.skills ?? { matches: 0, arenas: [] }), pending: true } };
    case S.SKILLS:
      return { ...state, skills: payload };
    case S.NOTES: {
      // The first page replaces what we had (you may have played since); older pages append.
      const kept = payload.from ? (state.savedNotes?.matches ?? []) : [];
      return { ...state, savedNotes: { matches: [...kept, ...payload.matches], next: payload.next } };
    }
    case S.CUP_UPDATE: {
      const cup = payload.cup && { ...payload.cup, nextRoundAt: payload.cup.nextRoundInMs == null ? null : receivedAt + payload.cup.nextRoundInMs };
      return { ...state, cup, cupInvites: cup ? state.cupInvites.filter((i) => i.cupId !== cup.id) : state.cupInvites };
    }
    case S.CUP_INVITED: {
      const { expiresInMs, ...rest } = payload;
      return { ...state, cupInvites: [...state.cupInvites.filter((i) => i.cupId !== payload.cupId), { ...rest, expiresAt: receivedAt + expiresInMs }] };
    }
    case 'local:cupAnswered':
      return { ...state, cupInvites: state.cupInvites.filter((i) => i.cupId !== payload.cupId) };
    case 'local:partyAnswered':
      return { ...state, partyInvites: state.partyInvites.filter((i) => i.partyId !== payload.partyId) };
    case S.QUEUE_CANCELLED: {
      if (state.screen !== 'queue') return state;
      const message = payload.by ? `${payload.by} cancelled the search.` : 'Your party changed, so the search stopped.';
      return { ...state, screen: 'home', queue: null, toast: { kind: 'info', message, at: receivedAt } };
    }

    case 'local:friendSearch':
      return { ...state, friendSearch: { uid: payload.uid, pending: true } };
    case 'local:clearFriendSearch':
      return { ...state, friendSearch: null };
    case S.FRIEND_SEARCH_RESULT:
      if (state.friendSearch?.uid !== payload.uid) return state; // an older search answering late
      return { ...state, friendSearch: { uid: payload.uid, player: payload.player } };

    // --------------------------------------------------------------- queue
    case 'local:queue':
      return { ...state, screen: 'queue', lastQueue: payload, queue: null, toast: null };
    case 'local:leaveQueue':
      return { ...state, screen: 'home', queue: null };
    case S.QUEUE_STATUS:
      if (state.screen === 'match') return state;
      return { ...state, screen: 'queue', queue: { ...payload, receivedAt } };

    // --------------------------------------------------------------- match
    case S.MATCH_FOUND:
      return {
        ...state,
        chat: { ...state.chat, team: [] }, // a new team
        profileAtStart: state.profile,
        screen: 'match',
        queue: null,
        match: {
          matchId: payload.matchId,
          mode: payload.mode,
          arena: payload.arena,
          difficulty: payload.difficulty,
          ranked: payload.ranked,
          language: payload.language ?? null,
          topic: payload.topic ?? null, // { key, title } in a topic match; null: the mix
          level: payload.level ?? null, // 'easy' | 'medium' | 'hard' picked for every round; null: Auto
          party: payload.party ?? [], // uids who queued together with you (you included), or []
          showdown: payload.showdown?.day ?? null, // a Daily Showdown lobby: the day it counts for
          war: payload.war?.colleges ?? null, // a College War: team id → college
          custom: Boolean(payload.room), // a Custom Room match: no rewards, no likes
          abilities: payload.abilities ?? [], // Knowledge Abilities for this match: [{ id, used }]
          phase: 'LOBBY',
          phaseEndsAt: null,
        },
        players: payload.players.map((p) => ({
          ...p,
          hp: 100,
          score: 0,
          streak: 0,
          alive: true,
          placement: null,
          connected: true,
          answered: false,
        })),
        round: null,
        reveal: null,
        feed: [],
        reviveChance: false,
        end: null,
        notes: [],
      };

    case S.MATCH_COUNTDOWN:
      if (!state.match) return state;
      return {
        ...state,
        match: { ...state.match, phase: 'COUNTDOWN', phaseEndsAt: toLocal(payload.startsAt, payload.serverNow, receivedAt) },
        reveal: null,
      };

    case S.ROUND_START:
      if (!state.match) return state;
      return {
        ...state,
        match: { ...state.match, phase: 'ROUND_ACTIVE', ...(payload.abilities ? { abilities: payload.abilities } : {}) },
        players: state.players.map((p) => ({ ...p, answered: false })),
        round: {
          roundIndex: payload.roundIndex,
          totalRounds: payload.totalRounds,
          difficulty: payload.difficulty,
          damage: payload.damage,
          question: payload.question,
          deadlineAt: toLocal(payload.deadlineAt, payload.serverNow, receivedAt),
          windowMs: payload.deadlineAt - payload.serverNow,
          selected: null,
          submitted: null,
          acked: false,
          revive: payload.revive ?? null, // { streak, needed, hp }: you are out, and this round can bring you back
          ability: payload.ability ?? null, // the ability in effect this round (after a resume)
          removed: payload.removed ?? [], // options Scan took away
        },
        reveal: null,
      };

    case S.ABILITY_USED: {
      if (!state.match || state.round?.roundIndex !== payload.roundIndex) return state;
      const removed = payload.removed ?? [];
      return {
        ...state,
        match: { ...state.match, abilities: payload.abilities },
        round: { ...state.round, ability: payload.ability, removed, selected: removed.includes(state.round.selected) ? null : state.round.selected },
      };
    }

    case S.PLAYER_ABILITY:
      if (!state.match) return state;
      return { ...state, feed: [...state.feed, { uid: payload.uid, ability: payload.ability, roundIndex: payload.roundIndex }].slice(-6) };

    case 'local:select':
      if (!state.round || state.round.submitted || state.round.removed?.includes(payload.optionId)) return state;
      return { ...state, round: { ...state.round, selected: payload.optionId } };

    case 'local:submit':
      if (!state.round || state.round.submitted) return state;
      return { ...state, round: { ...state.round, selected: payload.optionId, submitted: payload.optionId } };

    case S.ANSWER_ACK:
      if (state.round?.roundIndex !== payload.roundIndex) return state;
      return { ...state, round: { ...state.round, acked: true } };

    case S.PLAYER_ANSWERED:
      return { ...state, players: updatePlayer(state.players, payload.uid, { answered: true }) };

    case S.ROUND_RESULT: {
      if (!state.match) return state;
      const backIn = (payload.revived ?? []).map((uid) => ({ uid, revived: true }));
      const meNow = payload.players.find((p) => p.uid === state.me.uid);
      return {
        ...state,
        match: { ...state.match, phase: 'ROUND_RESOLVE' },
        players: payload.players,
        reveal: payload,
        notes: addNote(state.notes, state.round, payload),
        feed: backIn.length ? [...state.feed, ...backIn].slice(-6) : state.feed,
        // Back in, or the team fell: either way no revive is waiting any more.
        reviveChance: state.reviveChance && !meNow?.alive && payload.players.some((p) => p.alive && p.team && p.team === meNow?.team),
      };
    }

    case S.PLAYER_ELIMINATED:
      return {
        ...state,
        ...(payload.uid === state.me.uid ? { reviveChance: Boolean(payload.canRevive) } : {}),
        players: updatePlayer(state.players, payload.uid, { alive: false, placement: payload.placement }),
        feed: [...state.feed, payload].slice(-6),
      };

    case S.PLAYER_CONNECTION:
      return { ...state, players: updatePlayer(state.players, payload.uid, { connected: payload.connected }) };

    case S.MATCH_STATE: {
      // The one resume path: rebuild everything from the snapshot.
      const r = payload.round;
      return {
        ...state,
        notes: state.match?.matchId === payload.matchId ? state.notes : [],
        screen: 'match',
        queue: null,
        match: {
          matchId: payload.matchId,
          mode: payload.mode,
          arena: payload.arena,
          difficulty: payload.difficulty,
          ranked: payload.ranked,
          language: state.match?.matchId === payload.matchId ? state.match.language : null,
          showdown: state.match?.matchId === payload.matchId ? (state.match.showdown ?? null) : null,
          war: state.match?.matchId === payload.matchId ? (state.match.war ?? null) : null,
          abilities: payload.you?.abilities ?? [],
          phase: payload.phase,
          phaseEndsAt: payload.phaseEndsAt ? toLocal(payload.phaseEndsAt, payload.serverNow, receivedAt) : null,
        },
        players: payload.players,
        round: r
          ? {
              roundIndex: r.roundIndex,
              totalRounds: payload.totalRounds,
              difficulty: null,
              damage: r.damage,
              question: r.question,
              deadlineAt: toLocal(r.deadlineAt, payload.serverNow, receivedAt),
              windowMs: null,
              selected: null,
              submitted: r.answered ? 'unknown' : null,
              acked: r.answered,
              revive: r.revive ?? null,
              ability: r.ability ?? null,
              removed: r.removed ?? [],
            }
          : null,
        reveal: null,
        reviveChance: Boolean(payload.you?.canRevive),
      };
    }

    case S.MATCH_END:
      return { ...state, screen: 'end', end: payload, round: null };

    case S.MATCH_LEFT:
      if (state.match?.matchId !== payload.matchId) return state;
      return {
        ...state,
        screen: 'home',
        match: null,
        players: [],
        round: null,
        reveal: null,
        end: null,
        feed: [],
        notes: [],
        toast: { code: 'LEFT', message: leftMessage(payload), at: receivedAt },
      };

    case 'local:home':
      return { ...state, screen: 'home', match: null, players: [], round: null, reveal: null, end: null, feed: [], notes: [] };

    // ------------------------------------------------------------- errors
    case S.ERROR: {
      const toast = { code: payload.code, message: payload.message, at: receivedAt };
      // A search still waiting was refused (e.g. rate-limited): stop the spinner.
      let base = state.friendSearch?.pending ? { ...state, friendSearch: null } : state;
      if (base.recent?.pending) base = { ...base, recent: { players: base.recent.players } }; // the recent list too: keep what we had
      if (base.savedNotes?.pending) base = { ...base, savedNotes: { matches: base.savedNotes.matches, next: base.savedNotes.next } };
      if (base.placement?.pending) base = { ...base, placement: null }; // the test was refused (cooldown, busy)
      if (base.practice?.pending) base = { ...base, practice: null }; // nothing to practise, or busy
      if (base.skills?.pending) base = { ...base, skills: { matches: base.skills.matches, arenas: base.skills.arenas } };
      if (base.campus?.pending) base = { ...base, campus: { ...base.campus, pending: false } };
      if (base.communitySending) base = { ...base, communitySending: false }; // the submission was refused: the form stays filled in
      if (base.communityReview?.pending) base = { ...base, communityReview: null };
      // A refused code request or a wrong code: the form stays, ready for another try.
      if (base.campusVerify?.pending || base.campusVerify?.confirming) {
        const { pending, confirming, ...rest } = base.campusVerify;
        base = { ...base, campusVerify: rest.email ? rest : null };
      }
      if (LEAVE_MATCH_ERRORS.has(payload.code) && base.screen === 'match') {
        return { ...base, toast, screen: 'home', match: null, round: null, reveal: null };
      }
      if (base.screen === 'queue' && !base.queue) return { ...base, toast, screen: 'home' }; // queue:join was refused
      return { ...base, toast };
    }
    case 'local:clearToast':
      return { ...state, toast: null };

    default:
      return state;
  }
}
