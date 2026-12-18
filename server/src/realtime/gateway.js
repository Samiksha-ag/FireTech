// Connection lifecycle: authenticate once at the handshake, bind the socket to
// that uid for life, rate-limit and validate every inbound event, then hand it
// to a handler. Decides nothing about a match.
import { ERROR_CODES as ERR } from '@firetech/shared/events';
import { parseClientEvent } from '@firetech/shared/schemas';
import { createTokenBucket } from '../lib/rateLimit.js';
import { HANDLERS } from './handlers/index.js';
import { userRoom, matchRoom } from './emitters.js';

export const SOCKET_RATE_LIMIT = Object.freeze({ capacity: 20, refillPerSec: 8 });

/**
 * @param {object} a
 * @param {import('socket.io').Server} a.io
 * @param {(handshake: object) => Promise<{uid: string, username: string} | null>} a.authenticate
 * @param {import('../services/matchService.js').MatchService} a.service
 * @param {ReturnType<import('./emitters.js').createEmitters>} a.out
 * @param {{ now(): number }} a.clock
 * @param {object} a.log
 */
export function attachGateway({ io, authenticate, service, out, clock, log, rateLimit = SOCKET_RATE_LIMIT }) {
  io.use(async (socket, next) => {
    try {
      const identity = await authenticate(socket.handshake);
      if (!identity) return next(new Error('UNAUTHENTICATED'));
      socket.data.identity = Object.freeze({ uid: identity.uid, username: identity.username, dev: Boolean(identity.dev) });
      await service.loadPlayer(socket.data.identity); // the stored profile, before any event can need it
      next();
    } catch (err) {
      log.warn('handshake failed', { err });
      next(new Error('UNAUTHENTICATED'));
    }
  });

  io.on('connection', (socket) => {
    const { uid } = socket.data.identity;
    socket.join(userRoom(uid));
    const liveMatchId = service.connected(socket.data.identity);
    if (liveMatchId) socket.join(matchRoom(liveMatchId)); // the client still sends match:rejoin for state

    const bucket = createTokenBucket(rateLimit, clock.now());

    for (const [eventName, handler] of Object.entries(HANDLERS)) {
      socket.on(eventName, (payload) => {
        if (!bucket.take(clock.now())) return out.socketError(socket, ERR.RATE_LIMITED);
        const parsed = parseClientEvent(eventName, payload);
        if (!parsed.ok) return out.socketError(socket, ERR.INVALID_PAYLOAD);
        try {
          const code = handler({ uid, data: parsed.data, service });
          if (code) out.socketError(socket, code);
        } catch (err) {
          log.error('handler failed', { event: eventName, uid, err });
          out.socketError(socket, ERR.INTERNAL);
        }
      });
    }

    socket.on('disconnect', async () => {
      try {
        // Only the player's last tab closing counts as leaving.
        const remaining = await io.in(userRoom(uid)).fetchSockets();
        if (remaining.length === 0) service.disconnected(uid);
      } catch (err) {
        log.error('disconnect handling failed', { uid, err });
      }
    });
  });
}
