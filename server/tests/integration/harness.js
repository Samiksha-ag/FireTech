// A real server on a random port with a fake clock: sockets are real, time is
// driven by the test.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { io as connectClient } from 'socket.io-client';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { createApp } from '../../src/app.js';
import { FakeClock } from '../../src/lib/clock.js';
import { silentLogger } from '../../src/lib/logger.js';
import { mulberry32 } from '../../src/game/random.js';
import { loadQuestionBank } from '../../src/services/questionBank.js';
import { ProfileStore } from '../../src/services/profileStore.js';
import { MemoryPersistence } from '../../src/services/persistence.js';
import { devAuthenticate } from '../../src/services/devAuth.js';
import { loadAnswerOracle } from '../../scripts/answerOracle.js';

export const CONTENT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../content/questions');

/** Records every event a client receives; waitFor consumes the first match. */
export class Inbox {
  all = [];
  #pending = [];
  #waiters = new Set();

  constructor(socket) {
    socket.onAny((type, payload) => {
      this.all.push({ type, payload });
      this.#pending.push({ type, payload });
      for (const w of this.#waiters) w();
    });
  }

  waitFor(type, predicate = () => true, timeoutMs = 2000) {
    return new Promise((resolve, reject) => {
      const check = () => {
        const i = this.#pending.findIndex((e) => e.type === type && predicate(e.payload));
        if (i < 0) return false;
        resolve(this.#pending.splice(i, 1)[0].payload);
        return true;
      };
      if (check()) return;
      const waiter = () => {
        if (check()) {
          clearTimeout(timer);
          this.#waiters.delete(waiter);
        }
      };
      const timer = setTimeout(() => {
        this.#waiters.delete(waiter);
        reject(new Error(`Timed out waiting for "${type}". Pending: ${this.#pending.map((e) => e.type).join(', ')}`));
      }, timeoutMs);
      this.#waiters.add(waiter);
    });
  }

  /** Lets in-flight packets land, then reports whether any `type` arrived. */
  async none(type, settleMs = 100) {
    await new Promise((r) => setTimeout(r, settleMs));
    return !this.#pending.some((e) => e.type === type);
  }
}

export async function startHarness({ matchmakingConfig, persistence = new MemoryPersistence(), log = silentLogger, writeRetryDelaysMs, moderationRepo = null, cheatFlagRepo = null, mailer, startAt = 1_000_000 } = {}) {
  const clock = new FakeClock(startAt);
  const profiles = new ProfileStore();
  const app = createApp({
    clock,
    rng: mulberry32(42),
    log,
    questionBank: await loadQuestionBank(CONTENT_DIR),
    profiles,
    persistence,
    authenticate: devAuthenticate,
    matchmakingConfig,
    writeRetryDelaysMs,
    moderationRepo,
    cheatFlagRepo,
    mailer,
  });
  const port = await app.listen(0);
  const url = `http://localhost:${port}`;
  const oracle = await loadAnswerOracle(CONTENT_DIR);
  const sockets = new Set();

  function connect(devUid, username, { auth } = {}) {
    const socket = connectClient(url, {
      auth: auth ?? { devUid, username },
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
    });
    sockets.add(socket);
    const inbox = new Inbox(socket);
    const ready = new Promise((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
    });
    return { socket, inbox, uid: devUid, ready };
  }

  async function player(devUid, username) {
    const p = connect(devUid, username);
    await p.ready;
    return p;
  }

  /** Advances the fake clock and runs one engine tick. */
  function tick(ms = 0) {
    clock.advance(ms);
    app.service.tickMatches();
  }

  /** Queues every player for a casual solo match and forms it via bot backfill. */
  async function formMatch(players, { arena = 'dsa' } = {}) {
    for (const p of players) {
      p.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena });
      await p.inbox.waitFor(S.QUEUE_STATUS);
    }
    clock.advance(20_000);
    app.service.tickQueues();
    const found = await Promise.all(players.map((p) => p.inbox.waitFor(S.MATCH_FOUND)));
    return found[0];
  }

  /** Forms a match, readies everyone and plays through the countdown to round 1. */
  async function startMatch(players, opts) {
    const found = await formMatch(players, opts);
    for (const p of players) p.socket.emit(C.MATCH_READY, { matchId: found.matchId });
    const [countdown] = await Promise.all(players.map((p) => p.inbox.waitFor(S.MATCH_COUNTDOWN)));
    tick(countdown.startsAt - clock.now());
    const starts = await Promise.all(players.map((p) => p.inbox.waitFor(S.ROUND_START)));
    return { found, starts };
  }

  async function stop() {
    for (const s of sockets) s.disconnect();
    await app.close();
  }

  return { app, clock, profiles, persistence, oracle, url, connect, player, tick, formMatch, startMatch, stop };
}
