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
import { friendSearch, friendRequest, friendRespond, friendRemove } from './friends.js';

/** Party and room events are registered when their phases land; until then they are simply ignored. */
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
});
