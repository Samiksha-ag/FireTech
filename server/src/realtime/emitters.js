// The only file that sends anything to a socket. Everything a client can ever
// learn passes through here, so the answer-leak audit is reading this file.
import { SERVER_EVENTS as S, INTERNAL_EVENTS, ERROR_MESSAGES } from '@firetech/shared/events';

export const userRoom = (uid) => `user:${uid}`;
export const matchRoom = (matchId) => `match:${matchId}`;

const INTERNAL_TYPES = new Set(Object.values(INTERNAL_EVENTS));

/**
 * The output port the application layer talks to. Services never see `io`.
 * @param {import('socket.io').Server} io
 */
export function createEmitters(io) {
  return {
    /**
     * Engine events → sockets. `system` events (snapshots with answer keys,
     * final summaries) are handed back to the caller and never emitted.
     * @returns {object[]} the system events
     */
    matchEvents(matchId, events) {
      const system = [];
      for (const e of events) {
        if (e.to?.system) {
          system.push(e);
          continue;
        }
        if (INTERNAL_TYPES.has(e.type)) throw new Error(`Refusing to send internal event ${e.type} to a client`);
        if (e.to?.room === 'match') io.to(matchRoom(matchId)).emit(e.type, e.payload);
        else if (e.to?.player) io.to(userRoom(e.to.player)).emit(e.type, e.payload);
        else throw new Error(`Engine event ${e.type} has no recipient`);
      }
      return system;
    },

    /** Reaches every tab the player has open. */
    toUser(uid, type, payload) {
      io.to(userRoom(uid)).emit(type, payload);
    },

    /** Public site-wide numbers (the online counter). Never anything about one player. */
    toEveryone(type, payload) {
      io.emit(type, payload);
    },

    /** One tab only (it just connected and needs what everyone else already has). */
    toSocket(socket, type, payload) {
      socket.emit(type, payload);
    },

    /** A rejected client event: answered on the socket that sent it. */
    socketError(socket, code) {
      socket.emit(S.ERROR, { code, message: ERROR_MESSAGES[code] ?? ERROR_MESSAGES.INTERNAL });
    },

    joinMatch(uid, matchId) {
      io.in(userRoom(uid)).socketsJoin(matchRoom(matchId));
    },

    leaveMatch(uid, matchId) {
      io.in(userRoom(uid)).socketsLeave(matchRoom(matchId));
    },

    closeMatch(matchId) {
      io.in(matchRoom(matchId)).socketsLeave(matchRoom(matchId));
    },
  };
}
