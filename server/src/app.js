// Wires the server together without starting timers, so tests can build the
// real thing and drive its clock by hand.
import http from 'node:http';
import { Server } from 'socket.io';
import { createHttpApp } from './http/createHttpApp.js';
import { ENGINE_TICK_MS, MATCHMAKING, ONLINE_BROADCAST_MS, COMMUNITY } from '@firetech/shared/constants';
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { createEmitters, userRoom } from './realtime/emitters.js';
import { attachGateway } from './realtime/gateway.js';
import { MatchService } from './services/matchService.js';
import { FriendService } from './services/friendService.js';
import { PartyService } from './services/partyService.js';
import { RoomService } from './services/roomService.js';
import { MailService } from './services/mailService.js';
import { PassService } from './services/passService.js';
import { CupService } from './services/cupService.js';
import { NotesService } from './services/notesService.js';
import { PlacementService } from './services/placementService.js';
import { PracticeService } from './services/practiceService.js';
import { WardrobeService } from './services/wardrobeService.js';
import { MissionService } from './services/missionService.js';
import { LeaderboardService } from './services/leaderboardService.js';
import { MemoryFriendRepo, MemoryReportRepo, MemoryDailyStatsRepo, MemoryCommunityRepo, MemoryUserRepo, MemoryLikeRepo } from './repos/memory.js';
import { LikeService } from './services/likeService.js';
import { SiteStats, STATS_FLUSH_MS } from './services/siteStats.js';
import { ReportService } from './services/reportService.js';
import { BlockService } from './services/blockService.js';
import { ShowdownService } from './services/showdownService.js';
import { WarService } from './services/warService.js';
import { SkillCardService } from './services/skillCardService.js';
import { CommunityService } from './services/communityService.js';
import { CampusService } from './services/campusService.js';
import { ChatService } from './services/chatService.js';
import { NO_MAILER } from './auth/mailer.js';

/** Oversized payloads are dropped at the transport, before any handler runs. A voice offer (SDP) is the biggest. */
const MAX_PAYLOAD_BYTES = 16_384;
/** How often voice lists drop players whose team or party changed (a match began or ended). */
const VOICE_REFRESH_MS = 2_000;
/** How often the server picks up moderator actions (a find on an indexed field: nothing for Atlas). */
export const MODERATION_POLL_MS = 30_000;

export function createApp({
  clock,
  rng,
  log,
  questionBank,
  profiles,
  persistence,
  friendRepo = new MemoryFriendRepo(),
  reportRepo = new MemoryReportRepo(),
  likeRepo = new MemoryLikeRepo(), // profile likes and dislikes
  cheatFlagRepo = null, // CheatFlagRepo: where flagged answer patterns go (always logged either way)
  moderationRepo = null, // ModerationRepo: when set, moderator actions are applied to live players
  statsRepo = new MemoryDailyStatsRepo(), // daily counts: views, visitors, players, sign-ups, matches
  authenticate,
  auth = null, // AuthService: enables /api/v1/auth
  cookie = { secure: false, sameSite: 'lax' },
  trustProxy = false,
  corsOrigins = [],
  matchmakingConfig,
  writeRetryDelaysMs, // tests shorten the waits between failed database writes
  showdownStartUtcMinutes = null, // moves the Daily Showdown (SHOWDOWN_TIME_UTC); null: the default time
  warSchedule = null, // moves the College War (WAR_TIME_UTC): { weekday, startUtcMinutes }; null: the default
  mailer = NO_MAILER, // campus codes go out through the same mailer as password resets
  communityRepo = new MemoryCommunityRepo(), // Community Questions: submissions and votes
  newsRepo = new MemoryUserRepo(), // announcements for every player's Mail (the users repository)
  turn = null, // voice relay (TURN_URLS + TURN_SECRET): { urls, secret }; without it voice uses STUN only
  dbUp = null, // () => is the database connected; null: no database (memory storage)
}) {
  const siteStats = new SiteStats({ repo: statsRepo, clock, log });
  /** Open tabs per connected player: a player with three tabs is one person online. */
  const tabs = new Map();
  const onlineNow = () => ({ online: tabs.size, inMatch: service.inMatch, searching: service.searching });
  let lastOnline = '';
  /** Tells everyone the new numbers, only when they changed. */
  function broadcastOnline() {
    const now = onlineNow();
    const key = JSON.stringify(now);
    if (key === lastOnline) return false;
    lastOnline = key;
    out.toEveryone(S.ONLINE, now);
    return true;
  }
  const presence = {
    connected(uid, socket) {
      tabs.set(uid, (tabs.get(uid) ?? 0) + 1);
      siteStats.player(uid);
      out.toSocket(socket, S.ONLINE, onlineNow());
    },
    disconnected(uid) {
      const n = (tabs.get(uid) ?? 1) - 1;
      if (n > 0) tabs.set(uid, n);
      else tabs.delete(uid);
    },
  };

  const httpApp = createHttpApp({
    auth,
    corsOrigins,
    cookie,
    clock,
    log,
    trustProxy,
    health: () => ({ liveMatches: service.liveMatches, online: tabs.size, ...(dbUp ? { db: dbUp() ? 'up' : 'down' } : {}) }),
    stats: siteStats,
    cards: { publicCard: (id) => cards.publicCard(id) },
    accounts: {
      busy: (uid) => Boolean(service.matchIdFor(uid)),
      remove: (uid) => removeAccount(uid),
    },
  });
  const httpServer = http.createServer(httpApp);

  const io = new Server(httpServer, {
    serveClient: false,
    maxHttpBufferSize: MAX_PAYLOAD_BYTES,
    cors: { origin: corsOrigins },
  });
  const out = createEmitters(io);
  // Each needs the other: friends ask who is in a match; matches announce when presence changes.
  const friends = new FriendService({ repo: friendRepo, profiles, out, clock, log, persistence, inMatch: (uid) => Boolean(service.matchIdFor(uid)) });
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
    onPresence: (uid) => {
      friends.presenceChanged(uid);
      parties.presenceChanged(uid); // into a match: Ready again for the next one
    },
    partyOf: (uid) => parties.of(uid),
    inCup: (uid) => cups.inCup(uid),
    inPlacement: (uid) => placement.inPlacement(uid),
    inPractice: (uid) => practice.inPractice(uid),
    onMatchFinished: (summary) => {
      if (!summary.void) siteStats.match();
      cups.matchFinished(summary);
      showdown.matchFinished(summary);
      war.matchFinished(summary);
      missions.matchFinished(summary);
      rooms.matchFinished(summary);
      mail.matchFinished(summary);
      pass.matchFinished(summary);
      likes.matchFinished(summary); // declared further down, long before any match can end
      chat.refresh();
    },
    cheatFlags: cheatFlagRepo,
  });
  const parties = new PartyService({ out, clock, profiles, friends, matches: service, log });
  const wardrobe = new WardrobeService({ profiles, out, parties, clock, log });
  const missions = new MissionService({ profiles, friends, out, clock, log });
  const rooms = new RoomService({ out, clock, profiles, matches: service, friends, persistence, log });
  const mail = new MailService({ profiles, newsRepo, out, clock, log });
  const pass = new PassService({ profiles, out, clock, log });
  const cups = new CupService({ out, clock, profiles, friends, matches: service, questionBank, log });
  const notes = new NotesService({ persistence, questionBank, out, clock, profiles });
  const placement = new PlacementService({ questionBank, profiles, matches: service, out, clock, rng, inCup: (uid) => cups.inCup(uid), inPractice: (uid) => practice.inPractice(uid), log });
  const practice = new PracticeService({
    questionBank,
    profiles,
    persistence,
    matches: service,
    out,
    clock,
    rng,
    busy: (uid) => (placement.inPlacement(uid) ? ERR.IN_PLACEMENT : cups.inCup(uid) ? ERR.IN_CUP : null),
    onFinished: (uid) => missions.practiceFinished(uid),
    log,
  });
  const showdown = new ShowdownService({
    matches: service,
    profiles,
    persistence,
    questionBank,
    out,
    clock,
    rng,
    online: (uid) => tabs.has(uid),
    busy: (uid) => cups.inCup(uid) || placement.inPlacement(uid) || practice.inPractice(uid),
    startUtcMinutes: showdownStartUtcMinutes ?? undefined,
    log,
  });
  const war = new WarService({
    matches: service,
    profiles,
    persistence,
    questionBank,
    out,
    clock,
    online: (uid) => tabs.has(uid),
    busy: (uid) => cups.inCup(uid) || placement.inPlacement(uid) || practice.inPractice(uid),
    schedule: warSchedule ?? undefined,
    log,
  });
  const cards = new SkillCardService({ profiles, persistence, out, clock, log });
  const community = new CommunityService({ repo: communityRepo, profiles, questionBank, out, clock, log });
  const campus = new CampusService({ profiles, mailer, out, clock, log });
  const likes = new LikeService({ repo: likeRepo, profiles, matches: service, out, clock, log });
  const boards = new LeaderboardService({ profiles, out, clock, authoredCount: (uid) => community.authoredCount(uid), likes, friendsOf: (uid) => friends.friendUids(uid) });
  const chat = new ChatService({ out, clock, profiles, matches: service, parties, turn, log });
  const reports = new ReportService({ repo: reportRepo, profiles, out, clock, chat });
  const blocks = new BlockService({ profiles, friends, parties, out });
  const isSuspended = (uid) => profiles.isSuspended(uid, clock.now());
  attachGateway({ io, authenticate, service, friends, parties, cups, notes, placement, practice, showdown, campus, war, cards, community, chat, wardrobe, missions, rooms, mail, pass, boards, reports, blocks, likes, isSuspended, presence, out, clock, log });

  /**
   * Applies moderator actions written by scripts/moderate.js to players online
   * now. A suspended player's tabs are cut off; their reconnect is refused at the
   * handshake. Everyone else just gets their new profile.
   */
  async function applyModeration() {
    if (!moderationRepo) return 0;
    const pending = await moderationRepo.pending(100);
    for (const action of pending) {
      if (!profiles.applyModeration(action)) continue;
      if (action.action === 'suspend') io.in(userRoom(action.uid)).disconnectSockets(true);
      else out.toUser(action.uid, S.PROFILE_UPDATE, profiles.view(action.uid));
    }
    await moderationRepo.markApplied(pending.map((a) => a.id), new Date(clock.now()));
    if (pending.length) log.info('moderation applied', { count: pending.length });
    return pending.length;
  }

  /**
   * After the account itself is gone (AuthService.removeAccount): its social
   * data, and its live state. Open tabs are cut off, and their reconnect is
   * refused because the profile no longer loads. Match results stay, as the
   * privacy page says: other players' history includes them.
   */
  async function removeAccount(uid) {
    if (service.isQueued(uid)) service.leaveQueue(uid);
    if (parties.of(uid)) parties.leave(uid);
    cups.leave(uid); // no-op (NOT_IN_CUP) when they have none
    placement.quit(uid); // no-op (NOT_IN_PLACEMENT) when there is no test
    practice.quit(uid);
    showdown.forget(uid);
    war.forget(uid);
    cards.forget(uid);
    community.forget(uid);
    chat.forget(uid);
    await communityRepo.removeUser(uid);
    campus.forget(uid);
    const formerFriends = await friendRepo.removeUser(uid);
    await reportRepo.removeUser(uid);
    await likeRepo.removeUser(uid);
    likes.forget(uid);
    await cheatFlagRepo?.removeUser(uid);
    profiles.forget(uid);
    io.in(userRoom(uid)).disconnectSockets(true);
    await friends.forget(uid, formerFriends);
  }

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
      setInterval(guarded('cup tick', () => cups.tick()), matchmakingConfig?.TICK_MS ?? MATCHMAKING.TICK_MS),
      setInterval(guarded('placement tick', () => placement.tick()), matchmakingConfig?.TICK_MS ?? MATCHMAKING.TICK_MS),
      setInterval(guarded('practice tick', () => practice.tick()), matchmakingConfig?.TICK_MS ?? MATCHMAKING.TICK_MS),
      setInterval(guarded('showdown tick', () => showdown.tick()), matchmakingConfig?.TICK_MS ?? MATCHMAKING.TICK_MS),
      setInterval(guarded('war tick', () => war.tick()), matchmakingConfig?.TICK_MS ?? MATCHMAKING.TICK_MS),
      setInterval(guarded('voice refresh', () => chat.refresh()), VOICE_REFRESH_MS),
    ];
    timers.push(setInterval(guarded('online broadcast', broadcastOnline), ONLINE_BROADCAST_MS));
    timers.push(setInterval(() => siteStats.flush().catch((err) => log.error('stats flush failed', { err })), STATS_FLUSH_MS));
    const communityPoll = () => community.loadAccepted().catch((err) => log.error('community poll failed', { err }));
    communityPoll();
    timers.push(setInterval(communityPoll, COMMUNITY.POLL_MS));
    if (moderationRepo) {
      const poll = () => applyModeration().catch((err) => log.error('moderation poll failed', { err }));
      poll();
      timers.push(setInterval(poll, MODERATION_POLL_MS));
    }
    return () => timers.forEach(clearInterval);
  }

  function listen(port) {
    return new Promise((resolve) => httpServer.listen(port, () => resolve(httpServer.address().port)));
  }

  async function close() {
    await new Promise((resolve) => io.close(() => resolve()));
    await service.flush();
    await siteStats.flush().catch((err) => log.error('stats flush failed', { err }));
  }

  return { httpServer, io, service, friends, parties, rooms, mail, pass, newsRepo, cups, placement, practice, showdown, war, campus, community, chat, reports, blocks, siteStats, broadcastOnline, onlineNow, applyModeration, startLoops, listen, close };
}
