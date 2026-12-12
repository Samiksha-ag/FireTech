// Boot: config → question bank → app → rehydrate live matches → loops → listen.
import { loadConfig } from './config/index.js';
import { systemClock } from './lib/clock.js';
import { consoleLogger as log } from './lib/logger.js';
import { createApp } from './app.js';
import { loadQuestionBank } from './services/questionBank.js';
import { MemoryProfileStore } from './services/profileStore.js';
import { MemoryPersistence } from './services/persistence.js';
import { devAuthenticate, rejectAll } from './services/devAuth.js';

const config = loadConfig();
const questionBank = await loadQuestionBank(config.contentDir);

const app = createApp({
  clock: systemClock,
  rng: Math.random,
  log,
  questionBank,
  profiles: new MemoryProfileStore(),
  persistence: new MemoryPersistence(),
  authenticate: config.devAuth ? devAuthenticate : rejectAll,
  corsOrigins: config.corsOrigins,
});

const rehydrated = await app.service.rehydrate();
const stopLoops = app.startLoops();
const port = await app.listen(config.port);
log.info('firetech server listening', { port, devAuth: config.devAuth, rehydrated });
if (!config.devAuth) log.warn('no auth configured yet: every socket connection will be rejected (start with --dev-auth)');

async function shutdown(signal) {
  log.info('shutting down', { signal });
  stopLoops();
  await app.close();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
