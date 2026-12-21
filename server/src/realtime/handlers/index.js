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
import { partyInvite, partyRespond, partyLeave } from './party.js';
import { leaderboardGet, profileGet } from './leaderboard.js';
import { playerReport } from './report.js';
import { playerBlock, playerUnblock } from './block.js';
import { cupCreate, cupInvite, cupRespond, cupStart, cupLeave } from './cup.js';

const notesGet = ({ uid, data, notes }) => notes.page(uid, data);

/** Room events are registered when their phase lands; until then they are simply ignored. */
export const HANDLERS = Object.freeze({
  [C.QUEUE_JOIN]: queueJoin,
  [C.QUEUE_LEAVE]: queueLeave,
  [C.MATCH_READY]: matchReady,
  [C.ANSWER_SUBMIT]: answerSubmit,
  [C.MATCH_REJOIN]: matchRejoin,
  [C.MATCH_LEAVE]: matchLeave,
  [C.FRIEND_SEARCH]: friendSearch,
  [C.FRIEND_REQUEST]: friendRequest,
  [C.FRIEND_RESPOND]: friendRespond,
  [C.FRIEND_REMOVE]: friendRemove,
  [C.RECENT_GET]: recentGet,
  [C.NOTES_GET]: notesGet,
  [C.PARTY_INVITE]: partyInvite,
  [C.PARTY_RESPOND]: partyRespond,
  [C.PARTY_LEAVE]: partyLeave,
  [C.LEADERBOARD_GET]: leaderboardGet,
  [C.PROFILE_GET]: profileGet,
  [C.PLAYER_REPORT]: playerReport,
  [C.PLAYER_BLOCK]: playerBlock,
  [C.PLAYER_UNBLOCK]: playerUnblock,
  [C.CUP_CREATE]: cupCreate,
  [C.CUP_INVITE]: cupInvite,
  [C.CUP_RESPOND]: cupRespond,
  [C.CUP_START]: cupStart,
  [C.CUP_LEAVE]: cupLeave,
});
