// friend:* events. Identity is the socket's uid; the payload only names the other player.
export const friendSearch = ({ uid, data, friends }) => friends.search(uid, data.uid);
export const friendRequest = ({ uid, data, friends }) => friends.request(uid, data.uid);
export const friendRespond = ({ uid, data, friends }) => friends.respond(uid, data.uid, data.accept);
export const recentGet = ({ uid, friends }) => friends.recent(uid);
export const friendRemove = ({ uid, data, friends }) => friends.remove(uid, data.uid);
