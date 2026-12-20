// player:block / player:unblock. The socket's uid is the one blocking.
export const playerBlock = ({ uid, data, blocks }) => blocks.block(uid, data.uid);
export const playerUnblock = ({ uid, data, blocks }) => blocks.unblock(uid, data.uid);
