// Moderator view of flagged answer patterns (server/src/game/cheatSignals.js):
// players by how many matches flagged them. Read-only. Uses MONGODB_URI from
// server/.env (or ENV_FILE), the same as the server.
//
//   npm run cheat-log                 top 30 players with open flags
//   npm run cheat-log -- 100          top 100
//   npm run cheat-log -- --all        reviewed ones too (see `npm run moderate -- dismiss`)
//   npm run cheat-log -- <uid>        one player's flagged matches, newest first
//
// A flag is a reason to look, not proof: compare with their reports and history
// (`npm run moderate -- history <uid>`) before acting.
import { loadConfig } from '../src/config/index.js';
import { CHEAT_RULES } from '../src/game/cheatSignals.js';

const SIGNAL_LABELS = {
  'fast-correct': `right in under ${CHEAT_RULES.fastMs} ms`,
  'perfect-fast': `all right, median under ${CHEAT_RULES.perfectMedianMs / 1000} s`,
  'no-client-time': 'answers not sent by the FireTech app',
  'clock-jumps': 'client clock jumped',
};

const args = process.argv.slice(2);
const all = args.includes('--all');
const uid = args.find((a) => /^\d{9}$/.test(a));
const limit = Math.max(1, Math.min(500, Number(args.find((a) => /^\d{1,3}$/.test(a))) || 30));
const config = loadConfig();
if (!config.mongoUri) {
  console.error('No MONGODB_URI: flags are only saved in the database (without one they are only logged).');
  process.exit(1);
}

const when = (d) => d.toISOString().slice(0, 16).replace('T', ' ');
const describe = (s) => {
  const label = SIGNAL_LABELS[s.kind] ?? s.kind;
  if (s.kind === 'fast-correct') return `${label} ×${s.count} (fastest ${s.fastestMs} ms)`;
  if (s.kind === 'perfect-fast') return `${label} (${s.answers} answers, median ${s.medianMs} ms)`;
  if (s.kind === 'no-client-time') return `${label} ×${s.answers}`;
  if (s.kind === 'clock-jumps') return `${label} by ${Math.round(s.spreadMs / 1000)} s`;
  return label;
};

const { connectMongo } = await import('../src/repos/mongo/index.js');
const db = await connectMongo(config.mongoUri);
try {
  if (uid) {
    const user = await db.models.User.findOne({ uid }, 'username').lean();
    const rows = await db.cheatFlags.forPlayer(uid, limit);
    console.log(`${user?.username ?? '(deleted account)'} (UID ${uid}): ${rows.length} flagged match(es) shown`);
    for (const f of rows) {
      const st = f.stats ?? {};
      console.log(
        `  ${when(f.at)}  ${f.matchId}  ${f.arena ?? ''}${f.ranked ? ' ranked' : ''}  ${st.correct}/${st.answers} right, median ${st.medianMs} ms${f.reviewedAt ? '  [reviewed]' : ''}`,
      );
      for (const s of f.signals) console.log(`      - ${describe(s)}`);
    }
  } else {
    const rows = await db.cheatFlags.summary(limit, { all });
    if (!rows.length) console.log(all ? 'No flags yet.' : 'No open flags.');
    const names = new Map(
      (await db.models.User.find({ uid: { $in: rows.map((r) => r.uid) } }, 'uid username').lean()).map((u) => [u.uid, u.username]),
    );
    for (const r of rows) {
      const signals = Object.entries(r.signals).map(([k, n]) => `${SIGNAL_LABELS[k] ?? k} ×${n}`).join(', ');
      const name = (names.get(r.uid) ?? '(deleted)').padEnd(20);
      console.log(`${String(r.matches).padStart(3)} match(es) (${r.ranked} ranked)  ${name} UID ${r.uid}  ${signals}  last ${when(r.lastAt)}`);
    }
    if (rows.length) console.log('\nDetails: npm run cheat-log -- <uid>');
  }
} finally {
  await db.close();
}
