// One handler per client event. Each receives an already-validated payload and
// the uid bound to the socket at connect — identity never comes from a payload.
// A handler returns (or resolves to) an error code to send back, or null.
import { CLIENT_EVENTS as C } from '@firetech/shared/events';
import queueJoin from './queueJoin.js';
import queueLeave from './queueLeave.js';
import matchReady from './matchReady.js';
import answerSubmit from './answerSubmit.js';
import matchRejoin from './matchRejoin.js';
import matchLeave from './matchLeave.js';
import { friendSearch, friendRequest, friendRespond, friendRemove, recentGet } from './friends.js';
import { partyInvite, partyRespond, partyLeave, partyKick, partyPromote, partyReady, partyLink, partyJoin, roomCreate, roomJoin, roomLeave, roomKick, roomSettings, roomTeam, roomStart, roomInvite } from './party.js';
import { leaderboardGet, profileGet, matchLike } from './leaderboard.js';
import { playerReport } from './report.js';
import { playerBlock, playerUnblock } from './block.js';
import { cupCreate, cupInvite, cupRespond, cupStart, cupLeave } from './cup.js';
import { chatSend, voiceSet, voiceSignal } from './chat.js';

const notesGet = ({ uid, data, notes }) => notes.page(uid, data);
const skillsGet = ({ uid, notes }) => notes.skills(uid);
const placementStart = ({ uid, data, placement }) => placement.start(uid, data);
const placementAnswer = ({ uid, data, placement }) => placement.answer(uid, data);
const placementNext = ({ uid, placement }) => placement.next(uid);
const placementQuit = ({ uid, placement }) => placement.quit(uid);
const practiceStart = ({ uid, data, practice }) => practice.start(uid, data);
const practiceAnswer = ({ uid, data, practice }) => practice.answer(uid, data);
const practiceNext = ({ uid, practice }) => practice.next(uid);
const practiceQuit = ({ uid, practice }) => practice.quit(uid);
const trackChoose = ({ uid, data, practice }) => practice.chooseTrack(uid, data.track);
const abilityUse = ({ uid, data, service }) => service.useAbility(uid, data);
const loadoutSet = ({ uid, data, practice }) => practice.setLoadout(uid, data.abilities);
const storeBuy = ({ uid, data, wardrobe }) => wardrobe.buy(uid, data.itemId);
const missionsGet = ({ uid, missions }) => missions.get(uid);
const rewardClaim = ({ uid, data, missions }) => missions.claim(uid, data);
const outfitSet = ({ uid, data, wardrobe }) => wardrobe.wear(uid, data.outfit);
const emotePlay = ({ uid, data, wardrobe }) => wardrobe.emote(uid, data.id);
const mailRead = ({ uid, data, mail }) => mail.read(uid, data.id);
const mailClaim = ({ uid, data, mail }) => mail.claim(uid, data.id);
const mailDelete = ({ uid, data, mail }) => mail.delete(uid, data.id);
const passClaim = ({ uid, data, pass }) => pass.claim(uid, data.tier);
const roomCardBuy = ({ uid, data, wardrobe }) => wardrobe.buyRoomCards(uid, data.count);
const showdownJoin = ({ uid, showdown }) => showdown.join(uid);
const showdownLeave = ({ uid, showdown }) => showdown.leave(uid);
const campusVerifyStart = ({ uid, data, campus }) => campus.start(uid, data);
const campusVerifyConfirm = ({ uid, data, campus }) => campus.confirm(uid, data);
const campusGet = ({ uid, campus }) => campus.boards(uid);
const warJoin = ({ uid, war }) => war.join(uid);
const warLeave = ({ uid, war }) => war.leave(uid);
const skillCardGet = ({ uid, cards }) => cards.mine(uid);
const communitySubmit = ({ uid, data, community }) => community.submit(uid, data);
const communityMine = ({ uid, community }) => community.mine(uid);
const communityReviewNext = ({ uid, data, community }) => community.nextReview(uid, data);
const communityVote = ({ uid, data, community }) => community.vote(uid, data);
const skillCardSet = ({ uid, data, cards }) => cards.setPublic(uid, data);

/** Room events are registered when their phase lands; until then they are simply ignored. */
export const HANDLERS = Object.freeze({
  [C.QUEUE_JOIN]: queueJoin,
  [C.QUEUE_LEAVE]: queueLeave,
  [C.MATCH_READY]: matchReady,
  [C.ANSWER_SUBMIT]: answerSubmit,
  [C.MATCH_REJOIN]: matchRejoin,
  [C.ABILITY_USE]: abilityUse,
  [C.LOADOUT_SET]: loadoutSet,
  [C.STORE_BUY]: storeBuy,
  [C.MISSIONS_GET]: missionsGet,
  [C.REWARD_CLAIM]: rewardClaim,
  [C.OUTFIT_SET]: outfitSet,
  [C.EMOTE_PLAY]: emotePlay,
  [C.MAIL_READ]: mailRead,
  [C.MAIL_CLAIM]: mailClaim,
  [C.MAIL_DELETE]: mailDelete,
  [C.PASS_CLAIM]: passClaim,
  [C.ROOM_CARD_BUY]: roomCardBuy,
  [C.MATCH_LEAVE]: matchLeave,
  [C.FRIEND_SEARCH]: friendSearch,
  [C.FRIEND_REQUEST]: friendRequest,
  [C.FRIEND_RESPOND]: friendRespond,
  [C.FRIEND_REMOVE]: friendRemove,
  [C.RECENT_GET]: recentGet,
  [C.NOTES_GET]: notesGet,
  [C.SKILLS_GET]: skillsGet,
  [C.PLACEMENT_START]: placementStart,
  [C.PLACEMENT_ANSWER]: placementAnswer,
  [C.PLACEMENT_NEXT]: placementNext,
  [C.PLACEMENT_QUIT]: placementQuit,
  [C.PRACTICE_START]: practiceStart,
  [C.PRACTICE_ANSWER]: practiceAnswer,
  [C.PRACTICE_NEXT]: practiceNext,
  [C.PRACTICE_QUIT]: practiceQuit,
  [C.TRACK_CHOOSE]: trackChoose,
  [C.SHOWDOWN_JOIN]: showdownJoin,
  [C.SHOWDOWN_LEAVE]: showdownLeave,
  [C.CAMPUS_VERIFY_START]: campusVerifyStart,
  [C.CAMPUS_VERIFY_CONFIRM]: campusVerifyConfirm,
  [C.CAMPUS_GET]: campusGet,
  [C.WAR_JOIN]: warJoin,
  [C.WAR_LEAVE]: warLeave,
  [C.SKILL_CARD_GET]: skillCardGet,
  [C.COMMUNITY_SUBMIT]: communitySubmit,
  [C.COMMUNITY_MINE]: communityMine,
  [C.COMMUNITY_REVIEW_NEXT]: communityReviewNext,
  [C.COMMUNITY_VOTE]: communityVote,
  [C.SKILL_CARD_SET]: skillCardSet,
  [C.PARTY_INVITE]: partyInvite,
  [C.PARTY_RESPOND]: partyRespond,
  [C.PARTY_LEAVE]: partyLeave,
  [C.PARTY_KICK]: partyKick,
  [C.PARTY_PROMOTE]: partyPromote,
  [C.PARTY_READY]: partyReady,
  [C.PARTY_LINK]: partyLink,
  [C.PARTY_JOIN]: partyJoin,
  [C.ROOM_CREATE]: roomCreate,
  [C.ROOM_JOIN]: roomJoin,
  [C.ROOM_LEAVE]: roomLeave,
  [C.ROOM_KICK]: roomKick,
  [C.ROOM_INVITE]: roomInvite,
  [C.ROOM_SETTINGS]: roomSettings,
  [C.ROOM_TEAM]: roomTeam,
  [C.ROOM_START]: roomStart,
  [C.LEADERBOARD_GET]: leaderboardGet,
  [C.PROFILE_GET]: profileGet,
  [C.MATCH_LIKE]: matchLike,
  [C.PLAYER_REPORT]: playerReport,
  [C.PLAYER_BLOCK]: playerBlock,
  [C.PLAYER_UNBLOCK]: playerUnblock,
  [C.CUP_CREATE]: cupCreate,
  [C.CUP_INVITE]: cupInvite,
  [C.CUP_RESPOND]: cupRespond,
  [C.CUP_START]: cupStart,
  [C.CUP_LEAVE]: cupLeave,
  [C.CHAT_SEND]: chatSend,
  [C.VOICE_SET]: voiceSet,
  [C.VOICE_SIGNAL]: voiceSignal,
});
