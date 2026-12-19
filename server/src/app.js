// Wires the server together without starting timers, so tests can build the
// real thing and drive its clock by hand.
import http from 'node:http';
import { Server } from 'socket.io';
import { createHttpApp } from './http/createHttpApp.js';
import { ENGINE_TICK_MS, MATCHMAKING } from '@firetech/shared/constants';
import { createEmitters } from './realtime/emitters.js';
import { attachGateway } from './realtime/gateway.js';
import { MatchService } from './services/matchService.js';
import { FriendService } from './services/friendService.js';
import { PartyService } from './services/partyService.js';
import { LeaderboardService } from './services/leaderboardService.js';
import { MemoryFriendRepo, MemoryReportRepo } from './repos/memory.js';
import { ReportService } from './services/reportService.js';

/** Oversized payloads are dropped at the transport, before any handler runs. */
const MAX_PAYLOAD_BYTES = 4096;

export function createApp({
  clock,
  rng,
  log,
  questionBank,
  profiles,
  persistence,
  friendRepo = new MemoryFriendRepo(),
  reportRepo = new MemoryReportRepo(),
  authenticate,
  auth = null, // AuthService: enables /api/v1/auth
  cookie = { secure: false, sameSite: 'lax' },
  trustProxy = false,
  corsOrigins = [],
  matchmakingConfig,
  writeRetryDelaysMs, // tests shorten the waits between failed database writes
}) {
  const httpApp = createHttpApp({
    auth,
    corsOrigins,
    cookie,
    clock,
    log,
    trustProxy,
    health: () => ({ liveMatches: service.liveMatches }),
  });
  const httpServer = http.createServer(httpApp);

  const io = new Server(httpServer, {
    serveClient: false,
    maxHttpBufferSize: MAX_PAYLOAD_BYTES,
    cors: { origin: corsOrigins },
  });
  const out = createEmitters(io);
  // Each needs the other: friends ask who is in a match; matches announce when presence changes.
  const friends = new FriendService({ repo: friendRepo, profiles, out, clock, log, inMatch: (uid) => Boolean(service.matchIdFor(uid)) });
  const service = new MatchService({
    clock,
    rng,
    questionBank,
    profiles,
    persistence,
    out,
    log,
    matchmakingConfig,
    writeRetryDelaysMs,
    onPresence: (uid) => friends.presenceChanged(uid),
    partyOf: (uid) => parties.of(uid),
  });
  const parties = new PartyService({ out, clock, profiles, friends, matches: service, log });
  const boards = new LeaderboardService({ profiles, out, clock });
  const reports = new ReportService({ repo: reportRepo, profiles, out, clock });
  attachGateway({ io, authenticate, service, friends, parties, boards, reports, out, clock, log });

  /** Starts the engine tick and the matchmaking tick. Returns a stop function. */
  function startLoops() {
    const guarded = (name, fn) => () => {
      try {
        fn();
      } catch (err) {
        log.error(`${name} failed`, { err });
      }
    };
    const timers = [
      setInterval(guarded('match tick', () => service.tickMatches()), ENGINE_TICK_MS),
      setInterval(guarded('queue tick', () => service.tickQueues()), matchmakingConfig?.TICK_MS ?? MATCHMAKING.TICK_MS),
    ];
    return () => timers.forEach(clearInterval);
  }

  function listen(port) {
    return new Promise((resolve) => httpServer.listen(port, () => resolve(httpServer.address().port)));
  }

  async function close() {
    await new Promise((resolve) => io.close(() => resolve()));
    await service.flush();
  }

  return { httpServer, io, service, friends, parties, reports, startLoops, listen, close };
}
