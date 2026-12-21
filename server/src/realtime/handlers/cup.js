// cup:* events (Friends Cup). The socket's uid acts; the payload only names the friend, the cup or the arena.
export const cupCreate = ({ uid, data, cups }) => cups.create(uid, data);
export const cupInvite = ({ uid, data, cups }) => cups.invite(uid, data.uid);
export const cupRespond = ({ uid, data, cups }) => cups.respond(uid, data);
export const cupStart = ({ uid, cups }) => cups.start(uid);
export const cupLeave = ({ uid, cups }) => cups.leave(uid);
