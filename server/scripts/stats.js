// Daily site numbers (src/services/siteStats.js): page views, unique visitors,
// players who connected, sign-ups and finished matches, per UTC day. Read-only.
// Uses MONGODB_URI from server/.env (or ENV_FILE), the same as the server.
//
//   npm run stats              the last 14 days
//   npm run stats -- 60        the last 60 days
//
// Today's row lags by up to a minute: the server writes its counts once a minute.
import { loadConfig } from '../src/config/index.js';
import { COUNTERS } from '../src/services/siteStats.js';

const days = Math.max(1, Math.min(366, Number(process.argv[2]) || 14));
const config = loadConfig();
if (!config.mongoUri) {
  console.error('No MONGODB_URI: without a database the numbers live only in server memory and are gone on restart.');
  process.exit(1);
}

const { connectMongo } = await import('../src/repos/mongo/index.js');
const db = await connectMongo(config.mongoUri);
try {
  const rows = await db.dailyStats.recent(days);
  const width = 10;
  console.log(['day'.padEnd(12), ...COUNTERS.map((c) => c.padStart(width))].join(''));
  const total = Object.fromEntries(COUNTERS.map((c) => [c, 0]));
  for (const r of rows) {
    console.log([r.day.padEnd(12), ...COUNTERS.map((c) => String(r[c] ?? 0).padStart(width))].join(''));
    for (const c of COUNTERS) total[c] += r[c] ?? 0;
  }
  if (!rows.length) console.log('No numbers yet: they appear a minute after the first visit.');
  else console.log(['total'.padEnd(12), ...COUNTERS.map((c) => (c === 'visitors' || c === 'players' ? '-' : String(total[c])).padStart(width))].join(''));
  console.log(`\nAccounts: ${await db.models.User.estimatedDocumentCount()}`);
  console.log('(visitors and players are counted once per day, so they are not added up across days)');
} finally {
  await db.close();
}
