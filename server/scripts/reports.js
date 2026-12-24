// Moderator view of player reports: who was reported by the most different
// players, for what, and when. Read-only. Uses MONGODB_URI from server/.env
// (or ENV_FILE), the same as the server.
//
//   npm run reports            top 30 players with open reports
//   npm run reports -- 100     top 100
//   npm run reports -- --all   reviewed ones too (see `npm run moderate -- dismiss`)
import { loadConfig } from '../src/config/index.js';
import { REPORT_REASON_LABELS } from '@firetech/shared/constants';

const args = process.argv.slice(2);
const all = args.includes('--all');
const limit = Math.max(1, Math.min(500, Number(args.find((a) => /^\d+$/.test(a))) || 30));
const config = loadConfig();
if (!config.mongoUri) {
  console.error('No MONGODB_URI: reports only exist in the database (in-memory reports vanish with the server).');
  process.exit(1);
}

const { connectMongo } = await import('../src/repos/mongo/index.js');
const db = await connectMongo(config.mongoUri);
try {
  const rows = await db.reports.summary(limit, { all });
  if (!rows.length) console.log(all ? 'No reports yet.' : 'No open reports.');
  for (const r of rows) {
    const reasons = Object.entries(r.reasons).map(([k, n]) => `${REPORT_REASON_LABELS[k] ?? k} ×${n}`).join(', ');
    const matches = r.matchIds.length ? `  matches: ${r.matchIds.slice(0, 3).join(', ')}${r.matchIds.length > 3 ? ', …' : ''}` : '';
    console.log(`${String(r.reporters).padStart(3)} reporter(s)  ${r.username.padEnd(20)} UID ${r.target}  ${reasons}  last ${r.lastAt.toISOString().slice(0, 16).replace('T', ' ')}${matches}`);
    // Chat reports: what they typed lately, as the reports caught it.
    for (const m of r.messages ?? []) console.log(`        ${new Date(m.at).toISOString().slice(0, 16).replace('T', ' ')} [${m.channel}] ${m.text}`);
  }
} finally {
  await db.close();
}
