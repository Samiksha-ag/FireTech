// party:* events. The socket's uid acts; the payload only names the friend or the party.
export const partyInvite = ({ uid, data, parties }) => parties.invite(uid, data.uid);
export const partyRespond = ({ uid, data, parties }) => parties.respond(uid, data);
export const partyLeave = ({ uid, parties }) => parties.leave(uid);
export const partyKick = ({ uid, data, parties }) => parties.kick(uid, data.uid);
export const partyPromote = ({ uid, data, parties }) => parties.promote(uid, data.uid);
export const partyReady = ({ uid, data, parties }) => parties.setReady(uid, data.ready);
export const partyLink = ({ uid, data, parties }) => parties.link(uid, data.size);
export const partyJoin = ({ uid, data, parties }) => parties.join(uid, data.code);

// room:* events: Custom Rooms.
export const roomCreate = ({ uid, data, rooms }) => rooms.create(uid, data);
export const roomJoin = ({ uid, data, rooms }) => rooms.join(uid, data.code);
export const roomLeave = ({ uid, rooms }) => rooms.leave(uid);
export const roomKick = ({ uid, data, rooms }) => rooms.kick(uid, data.uid);
export const roomInvite = ({ uid, data, rooms }) => rooms.invite(uid, data.uid);
export const roomSettings = ({ uid, data, rooms }) => rooms.configure(uid, data);
export const roomTeam = ({ uid, data, rooms }) => rooms.pickTeam(uid, data.team);
export const roomStart = ({ uid, rooms }) => rooms.start(uid);
