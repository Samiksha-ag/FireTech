// Moderator actions on a player, usually after `npm run reports`. Each one
// changes the database and is logged in `moderationActions`; the running server
// picks it up within 30 s and applies it to the player if they are online
// (a suspended player is disconnected at once). Uses MONGODB_URI from
// server/.env (or ENV_FILE), the same as the server.
//
//   npm run moderate -- rename <uid> [new_name]     default: player_<last 6 of UID>
//   npm run moderate -- suspend <uid> <days|forever> [reason…]
//   npm run moderate -- unsuspend <uid>
//   npm run moderate -- reset-rank <uid>
//   npm run moderate -- dismiss <uid>                marks their reports and cheat flags reviewed
//   npm run moderate -- history <uid>
import { loadConfig } from '../src/config/index.js';
import { START_RATING, USERNAME_RULE, usernameProblem } from '@firetech/shared/constants';

const USAGE = `Usage:
  npm run moderate -- rename <uid> [new_name]
  npm run moderate -- suspend <uid> <days|forever> [reason…]
  npm run moderate -- unsuspend <uid>
  npm run moderate -- reset-rank <uid>
  npm run moderate -- dismiss <uid>
  npm run moderate -- history <uid>`;
const FOREVER = new Date(Date.UTC(2100, 0, 1)); // the sign-in message calls this "permanent"

const [command, uid, ...rest] = process.argv.slice(2);
const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
if (!command || !/^\d{9}$/.test(uid ?? '')) fail(USAGE);

const config = loadConfig();
if (!config.mongoUri) fail('No MONGODB_URI: moderation works on the database.');

const { connectMongo } = await import('../src/repos/mongo/index.js');
const db = await connectMongo(config.mongoUri);
const { User, RefreshToken } = db.models;
const now = new Date();
const log = (action, detail = {}) => db.moderation.record({ uid, action, detail, at: now });

try {
  const user = await User.findOne({ uid }, '-_id uid username rating rankedMatches suspendedUntil').lean();
  if (!user) fail(`No account has UID ${uid}.`);
  const who = `${user.username} (UID ${uid})`;

  switch (command) {
    case 'rename': {
      const username = rest[0] ?? `player_${uid.slice(-6)}`;
      if (!USERNAME_RULE.test(username)) fail('A name is 3–20 letters, numbers or underscores.');
      if (usernameProblem(username)) fail(`"${username}" is not allowed by the username filter.`);
      const taken = await User.exists({ usernameKey: username.toLowerCase(), uid: { $ne: uid } });
      if (taken) fail(`"${username}" is taken.`);
      await User.updateOne({ uid }, { $set: { username, usernameKey: username.toLowerCase() } });
      await RefreshToken.updateMany({ uid }, { $set: { username } }); // the next token refresh carries the new name
      await log('rename', { from: user.username, username });
      console.log(`Renamed ${who} to ${username}.`);
      break;
    }
    case 'suspend': {
      const [length, ...why] = rest;
      const days = Number(length);
      if (length !== 'forever' && !(Number.isInteger(days) && days > 0 && days <= 3650)) fail('Give a number of days (1–3650) or "forever".');
      const until = length === 'forever' ? FOREVER : new Date(now.getTime() + days * 86_400_000);
      await User.updateOne({ uid }, { $set: { suspendedUntil: until } });
      await RefreshToken.deleteMany({ uid }); // every signed-in device is signed out
      await log('suspend', { until: until.toISOString(), reason: why.join(' ') || null });
      console.log(`Suspended ${who} ${length === 'forever' ? 'permanently' : `until ${until.toISOString().slice(0, 10)}`}.`);
      break;
    }
    case 'unsuspend': {
      await User.updateOne({ uid }, { $set: { suspendedUntil: null } });
      await log('unsuspend');
      console.log(`${who} can sign in again.`);
      break;
    }
    case 'reset-rank': {
      await User.updateOne({ uid }, { $set: { rating: START_RATING, rankedMatches: 0 } });
      await log('reset-rank', { rating: user.rating, rankedMatches: user.rankedMatches });
      console.log(`Reset ${who} from ${user.rating} to ${START_RATING} rating.`);
      break;
    }
    case 'dismiss': {
      const n = await db.reports.dismiss(uid, now);
      const flags = await db.cheatFlags.dismiss(uid, now);
      await log('dismiss', { reports: n, cheatFlags: flags });
      console.log(`Marked ${n} report(s) and ${flags} cheat flag(s) about ${who} as reviewed. \`--all\` on \`npm run reports\` or \`npm run cheat-log\` still shows them.`);
      break;
    }
    case 'history': {
      const rows = await db.moderation.history(uid);
      console.log(`${who}${user.suspendedUntil && user.suspendedUntil > now ? `, suspended until ${user.suspendedUntil.toISOString().slice(0, 10)}` : ''}`);
      if (!rows.length) console.log('No moderator actions yet.');
      for (const r of rows) console.log(`  ${r.at.toISOString().slice(0, 16).replace('T', ' ')}  ${r.action.padEnd(10)} ${JSON.stringify(r.detail)}`);
      break;
    }
    default:
      fail(USAGE);
  }
} finally {
  await db.close();
}
