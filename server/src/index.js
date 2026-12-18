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
import { MemoryRefreshTokenRepo, MemoryUserRepo } from './repos/memory.js';

let config;
try {
  config = loadConfig();
} catch (err) {
  log.error(err.message);
  process.exit(1);
}
for (const w of config.warnings) log.warn(w);

const db = config.mongoUri ? await (await import('./repos/mongo/index.js')).connectMongo(config.mongoUri, { log }) : null;
const users = db?.users ?? new MemoryUserRepo();
const auth = new AuthService({
  users,
  refreshTokens: db?.refreshTokens ?? new MemoryRefreshTokenRepo(),
  accessTokens: createAccessTokens({ secret: config.jwtSecret }),
  clock: systemClock,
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
  authenticate,
  auth,
  cookie: config.cookie,
  trustProxy: config.trustProxy,
  corsOrigins: config.corsOrigins,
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
