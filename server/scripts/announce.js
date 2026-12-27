// Announcements: a mail in every player's inbox, optionally with coins.
// Uses MONGODB_URI from server/.env (or ENV_FILE), the same as the server.
// Players get it the next time they open the game (within 5 minutes for those
// online). Each player can claim its coins once.
//
//   npm run announce -- list
//   npm run announce -- send --title "Weekend event" --body "Double fun…" [--coins 100] [--days 7]
//   npm run announce -- stop <id>      ends it now (mail already delivered stays, unclaimed coins go)
import { loadConfig } from '../src/config/index.js';
import { MAIL_TITLE_MAX, MAIL_BODY_MAX, NEWS_MAX_COINS } from '@firetech/shared/constants';

const USAGE = `Usage:
  npm run announce -- list
  npm run announce -- send --title "<title>" --body "<message>" [--coins 0-${NEWS_MAX_COINS}] [--days 1-60]
  npm run announce -- stop <id>`;
const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};

const [command, ...rest] = process.argv.slice(2);
if (!['list', 'send', 'stop'].includes(command)) fail(USAGE);
const flag = (name) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : undefined;
};

const config = loadConfig();
if (!config.mongoUri) fail('No MONGODB_URI: announcements live in the database.');
const { connectMongo } = await import('../src/repos/mongo/index.js');
const db = await connectMongo(config.mongoUri);
const { News } = db.models;
const day = 24 * 60 * 60_000;

try {
  if (command === 'list') {
    const all = await News.find({}).sort({ sentAt: -1 }).limit(20).lean();
    if (!all.length) console.log('No announcements yet.');
    for (const n of all) {
      const live = n.expiresAt > Date.now() ? `until ${new Date(n.expiresAt).toISOString().slice(0, 10)}` : 'ended';
      console.log(`${n._id.padEnd(18)} ${live.padEnd(17)} ◆${String(n.coins).padEnd(5)} ${n.title}`);
    }
  } else if (command === 'send') {
    const title = (flag('title') ?? '').trim();
    const body = (flag('body') ?? '').trim();
    const coins = Number(flag('coins') ?? 0);
    const days = Number(flag('days') ?? 7);
    if (!title || title.length > MAIL_TITLE_MAX) fail(`--title: 1–${MAIL_TITLE_MAX} characters.`);
    if (!body || body.length > MAIL_BODY_MAX) fail(`--body: 1–${MAIL_BODY_MAX} characters.`);
    if (!Number.isInteger(coins) || coins < 0 || coins > NEWS_MAX_COINS) fail(`--coins: a whole number from 0 to ${NEWS_MAX_COINS}.`);
    if (!Number.isInteger(days) || days < 1 || days > 60) fail('--days: 1 to 60.');
    const now = Date.now();
    const id = `news-${now.toString(36)}`;
    await News.create({ _id: id, title, body, coins, sentAt: now, expiresAt: now + days * day });
    console.log(`Sent ${id}: "${title}"${coins ? ` with ◆${coins}` : ''}, running for ${days} day(s).`);
  } else {
    const id = rest[0];
    if (!id) fail(USAGE);
    const res = await News.updateOne({ _id: id }, { $set: { expiresAt: Date.now() } });
    console.log(res.matchedCount ? `${id} has ended.` : `No announcement ${id}.`);
  }
} finally {
  await db.close();
}
