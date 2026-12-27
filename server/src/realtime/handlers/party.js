// party:* events. The socket's uid acts; the payload only names the friend or the party.
export const partyInvite = ({ uid, data, parties }) => parties.invite(uid, data.uid);
export const partyRespond = ({ uid, data, parties }) => parties.respond(uid, data);
export const partyLeave = ({ uid, parties }) => parties.leave(uid);
export const partyKick = ({ uid, data, parties }) => parties.kick(uid, data.uid);
export const partyReady = ({ uid, data, parties }) => parties.setReady(uid, data.ready);
export const partyLink = ({ uid, data, parties }) => parties.link(uid, data.size);
export const partyJoin = ({ uid, data, parties }) => parties.join(uid, data.code);
