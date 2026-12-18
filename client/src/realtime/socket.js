// The single connection for the whole session. Socket.IO retries with backoff
// on its own; after every (re)connect the client asks to rejoin its match.
// Accounts send a fresh access token on every attempt; dev players send their
// claimed identity (accepted only when the server runs with --dev-auth).
import { io } from 'socket.io-client';
import { SERVER_URL } from '../lib/config.js';
import { accessToken } from '../lib/session.js';

export { SERVER_URL };

export function createSocket(identity) {
  const auth =
    identity.kind === 'dev'
      ? { devUid: identity.uid, username: identity.username }
      : (cb) =>
          accessToken()
            .then((token) => cb({ token }))
            .catch(() => cb({})); // no session: the server refuses, and the app signs out
  return io(SERVER_URL, {
    auth,
    transports: ['websocket'],
    reconnectionDelay: 500,
    reconnectionDelayMax: 4000,
  });
}
