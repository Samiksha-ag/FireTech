// The single connection for the whole session. Socket.IO retries with backoff
// on its own; after every (re)connect the client asks to rejoin its match.
import { io } from 'socket.io-client';

export const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? 'http://localhost:3000';

export function createSocket(identity) {
  return io(SERVER_URL, {
    auth: { devUid: identity.uid, username: identity.username },
    transports: ['websocket'],
    reconnectionDelay: 500,
    reconnectionDelayMax: 4000,
  });
}
