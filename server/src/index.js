// Boot: config → storage → question bank → app → rehydrate live matches → loops → listen.
import { loadConfig } from './config/index.js';
import { systemClock } from './lib/clock.js';
import { consoleLogger as log } from './lib/logger.js';
import { createApp } from './app.js';
import { loadQuestionBank } from './services/questionBank.js';
import { ProfileStore } from './services/profileStore.js';
import { MemoryPersistence } from './services/persistence.js';
import { devAuthenticate } from './services/devAuth.js';
import { AuthService } from './auth/authService.js';
import { createAccessTokens } from './auth/tokens.js';
import { MemoryCommunityRepo, MemoryDailyStatsRepo, MemoryFriendRepo, MemoryLikeRepo, MemoryRefreshTokenRepo, MemoryReportRepo, MemoryResetTokenRepo, MemoryUserRepo } from './repos/memory.js';
import { createMailer } from './auth/mailer.js';

let config;
try {
  config = loadConfig();
} catch (err) {
  log.error(err.message);
  process.exit(1);
}
for (const w of config.warnings) log.warn(w);

let db = null;
if (config.mongoUri) {
  try {
    db = await (await import('./repos/mongo/index.js')).connectMongo(config.mongoUri, { log });
  } catch (err) {
    const tls = /SSL|TLS|whitelist/i.test(err.message);
    const auth = /auth/i.test(err.message);
    log.error('could not connect to MongoDB', {
      reason: err.message.split('\n')[0],
      hint: auth
        ? 'Check the username and password in MONGODB_URI (no < > brackets).'
        : tls
          ? "Atlas refused this computer's IP: add it under Atlas → Network Access, wait until it is Active, then retry."
          : 'Could not reach the database: check MONGODB_URI in server/.env, Atlas → Network Access, and your internet connection.',
    });
    process.exit(1);
  }
}
const users = db?.users ?? new MemoryUserRepo();
const mailer = createMailer({ smtp: config.smtp, production: config.production, log });
const auth = new AuthService({
  users,
  refreshTokens: db?.refreshTokens ?? new MemoryRefreshTokenRepo(),
  accessTokens: createAccessTokens({ secret: config.jwtSecret }),
  clock: systemClock,
  resetTokens: db?.resetTokens ?? new MemoryResetTokenRepo(),
  mailer,
  appUrl: config.appUrl,
  log,
});

/** A JWT from /api/v1/auth; with --dev-auth, a claimed dev identity is accepted too. */
async function authenticate(handshake) {
  const token = handshake?.auth?.token;
  if (typeof token === 'string') return auth.verifyAccessToken(token);
  return config.devAuth ? devAuthenticate(handshake) : null;
}

const app = createApp({
  clock: systemClock,
  rng: Math.random,
  log,
  questionBank: await loadQuestionBank(config.contentDir),
  profiles: new ProfileStore({ repo: users, log }),
  persistence: db?.persistence ?? new MemoryPersistence(),
  friendRepo: db?.friends ?? new MemoryFriendRepo(),
  reportRepo: db?.reports ?? new MemoryReportRepo(),
  likeRepo: db?.likes ?? new MemoryLikeRepo(),
  moderationRepo: db?.moderation ?? null,
  cheatFlagRepo: db?.cheatFlags ?? null,
  statsRepo: db?.dailyStats ?? new MemoryDailyStatsRepo(),
  communityRepo: db?.community ?? new MemoryCommunityRepo(),
  newsRepo: users,
  turn: config.turn,
  dbUp: db ? () => db.conn.readyState === 1 : null,
  authenticate,
  auth,
  cookie: config.cookie,
  trustProxy: config.trustProxy,
  corsOrigins: config.corsOrigins,
  showdownStartUtcMinutes: config.showdownStartUtcMinutes,
  warSchedule: config.warSchedule,
  mailer,
});

const rehydrated = await app.service.rehydrate();
const stopLoops = app.startLoops();
const port = await app.listen(config.port);
log.info('firetech server listening', { port, storage: db ? 'mongodb' : 'memory', devAuth: config.devAuth, rehydrated });

async function shutdown(signal) {
  log.info('shutting down', { signal });
  stopLoops();
  await app.close();
  await db?.close();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
