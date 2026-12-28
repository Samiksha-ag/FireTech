// Connection lifecycle: authenticate once at the handshake, bind the socket to
// that uid for life, rate-limit and validate every inbound event, then hand it
// to a handler. Decides nothing about a match.
import { ERROR_CODES as ERR } from '@firetech/shared/events';
import { parseClientEvent } from '@firetech/shared/schemas';
import { createTokenBucket } from '../lib/rateLimit.js';
import { HANDLERS } from './handlers/index.js';
import { userRoom, matchRoom } from './emitters.js';

export const SOCKET_RATE_LIMIT = Object.freeze({ capacity: 20, refillPerSec: 8 });
/** Open tabs per player. Each socket has its own event budget, so this also caps one player's total rate. */
export const MAX_SOCKETS_PER_USER = 5;

/**
 * @param {object} a
 * @param {import('socket.io').Server} a.io
 * @param {(handshake: object) => Promise<{uid: string, username: string} | null>} a.authenticate
 * @param {import('../services/matchService.js').MatchService} a.service
 * @param {import('../services/friendService.js').FriendService} a.friends
 * @param {import('../services/partyService.js').PartyService} a.parties
 * @param {import('../services/leaderboardService.js').LeaderboardService} a.boards
 * @param {import('../services/reportService.js').ReportService} a.reports
 * @param {import('../services/blockService.js').BlockService} a.blocks
 * @param {import('../services/chatService.js').ChatService} [a.chat]  team and party chat, voice set-up
 * @param {(uid: string) => boolean} a.isSuspended  checked at every handshake, so a suspension holds across reconnects
 * @param {{ connected(uid: string, socket: object): void, disconnected(uid: string): void } | null} a.presence  the online counter and daily stats
 * @param {ReturnType<import('./emitters.js').createEmitters>} a.out
 * @param {{ now(): number }} a.clock
 * @param {object} a.log
 */
export function attachGateway({ io, authenticate, service, friends, parties, cups, notes, placement, practice, showdown = null, campus = null, war = null, cards = null, community = null, chat = null, wardrobe = null, missions = null, rooms = null, mail = null, pass = null, boards, reports, blocks, likes = null, isSuspended = () => false, presence = null, out, clock, log, rateLimit = SOCKET_RATE_LIMIT }) {
  io.use(async (socket, next) => {
    try {
      const identity = await authenticate(socket.handshake);
      if (!identity) return next(new Error('UNAUTHENTICATED'));
      const open = await io.in(userRoom(identity.uid)).fetchSockets();
      if (open.length >= MAX_SOCKETS_PER_USER) return next(new Error(ERR.TOO_MANY_TABS));
      socket.data.identity = Object.freeze({ uid: identity.uid, username: identity.username, dev: Boolean(identity.dev) });
      // The stored profile, before any event can need it. A token can outlive its account by up to 15 minutes.
      if (!(await service.loadPlayer(socket.data.identity))) return next(new Error(ERR.ACCOUNT_DELETED));
      if (isSuspended(identity.uid)) return next(new Error(ERR.ACCOUNT_SUSPENDED));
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
    friends.connected(uid).catch((err) => log.error('could not load friends', { uid, err }));
    parties.connected(uid);
    cups.connected(uid);
    placement?.connected(uid);
    practice?.connected(uid);
    showdown?.connected(uid);
    war?.connected(uid);
    missions?.connected(uid);
    rooms?.connected(uid);
    mail?.connected(uid).catch((err) => log.error('could not send mail', { uid, err }));
    pass?.connected(uid).catch((err) => log.error('could not send the Tech Pass', { uid, err }));
    blocks.connected(uid).catch((err) => log.error('could not send block list', { uid, err }));
    presence?.connected(uid, socket);

    const bucket = createTokenBucket(rateLimit, clock.now());

    for (const [eventName, handler] of Object.entries(HANDLERS)) {
      socket.on(eventName, (payload) => {
        if (!bucket.take(clock.now())) return out.socketError(socket, ERR.RATE_LIMITED);
        const parsed = parseClientEvent(eventName, payload);
        if (!parsed.ok) return out.socketError(socket, ERR.INVALID_PAYLOAD);
        const failed = (err) => {
          log.error('handler failed', { event: eventName, uid, err });
          out.socketError(socket, ERR.INTERNAL);
        };
        try {
          const code = handler({ uid, data: parsed.data, service, friends, parties, cups, notes, placement, practice, showdown, campus, war, cards, community, chat, wardrobe, missions, rooms, mail, pass, boards, reports, blocks, likes });
          // Match handlers answer at once; friend handlers wait on storage.
          if (code instanceof Promise) code.then((c) => c && out.socketError(socket, c), failed);
          else if (code) out.socketError(socket, code);
        } catch (err) {
          failed(err);
        }
      });
    }

    socket.on('disconnect', async () => {
      friends.disconnected(uid);
      presence?.disconnected(uid);
      try {
        // Only the player's last tab closing counts as leaving.
        const remaining = await io.in(userRoom(uid)).fetchSockets();
        if (remaining.length === 0) {
          service.disconnected(uid);
          parties.disconnected(uid);
          chat?.disconnected(uid);
          placement?.disconnected(uid);
          practice?.disconnected(uid);
          wardrobe?.disconnected(uid);
          rooms?.disconnected(uid);
        }
      } catch (err) {
        log.error('disconnect handling failed', { uid, err });
      }
    });
  });
}
