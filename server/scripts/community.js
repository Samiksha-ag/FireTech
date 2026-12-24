// Community Questions, the moderator's side. Reviewers' three approvals put a
// question on the list; nothing goes live until it is accepted here. Uses
// MONGODB_URI from server/.env (or ENV_FILE), the same as the server, which
// picks an accepted question up within 5 minutes.
//
//   npm run community -- list                  questions with 3 approvals, oldest first
//   npm run community -- list pending          still in review (or: accepted, rejected)
//   npm run community -- show <id>             one question in full, with its votes
//   npm run community -- accept <id>           make it live
//   npm run community -- reject <id> <why…>    turn it down (the author sees it was rejected)
import { loadConfig } from '../src/config/index.js';
import { COMMUNITY_STATUSES, REJECT_REASONS } from '@firetech/shared/constants';

const USAGE = `Usage:
  npm run community -- list [${COMMUNITY_STATUSES.join('|')}]
  npm run community -- show <id>
  npm run community -- accept <id>
  npm run community -- reject <id> <why…>`;
const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
const [command, arg, ...words] = process.argv.slice(2);
if (!['list', 'show', 'accept', 'reject'].includes(command)) fail(USAGE);
if (command === 'list' && arg && !COMMUNITY_STATUSES.includes(arg)) fail(USAGE);
if (command !== 'list' && !/^cq-[0-9a-f]{12}$/.test(arg ?? '')) fail(`"${arg ?? ''}" is not a community question id (cq-…).`);

const config = loadConfig();
if (!config.mongoUri) fail('No MONGODB_URI: community questions live in the database.');
const { connectMongo } = await import('../src/repos/mongo/index.js');
const db = await connectMongo(config.mongoUri);
const reason = (id) => REJECT_REASONS.find((r) => r.id === id)?.label ?? id;

function print(q, { full = false } = {}) {
  console.log(`${q.id}  [${q.status}]  ${q.arena} · ${q.topic} · ${q.difficulty}  ✔${q.approvals} ✖${q.rejections}`);
  console.log(`  Q: ${q.prompt}`);
  if (!full) return;
  for (const o of q.options) console.log(`  ${o.id === q.correctOptionId ? '✔' : ' '} ${o.id}) ${o.text}`);
  console.log(`  Why: ${q.explanation}`);
  console.log(`  Author uid: ${q.author ?? '(deleted)'} · sent ${new Date(q.createdAt).toISOString()}`);
  for (const v of q.votes) console.log(`  vote: ${v.verdict}${v.reason ? ` (${reason(v.reason)})` : ''} by ${v.uid}`);
  if (q.note) console.log(`  Moderator note: ${q.note}`);
}

try {
  const repo = db.community;
  if (command === 'list') {
    const rows = await repo.byStatus(arg ?? 'ready', 200);
    if (!rows.length) console.log(`No ${arg ?? 'ready'} questions.`);
    for (const q of rows) print(q);
  } else if (command === 'show') {
    const q = await repo.get(arg);
    if (!q) fail(`No question ${arg}.`);
    print(q, { full: true });
  } else if (command === 'accept') {
    const q = await repo.decide(arg, 'accepted', { at: Date.now() });
    if (!q) fail(`${arg} is not waiting for a decision (see: show ${arg}).`);
    console.log(`${arg} accepted. It joins the game within 5 minutes.`);
  } else {
    const note = words.join(' ').trim();
    if (!note || note.length > 200) fail('Give a reason of 1–200 characters.');
    const q = await repo.decide(arg, 'rejected', { note, at: Date.now() });
    if (!q) fail(`${arg} is not waiting for a decision (see: show ${arg}).`);
    console.log(`${arg} rejected.`);
  }
} finally {
  await db.close();
}
