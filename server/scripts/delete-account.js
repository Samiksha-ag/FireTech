// Deletes a player's account when they ask (the privacy policy promises it):
// the user document, sign-in sessions, friendships and reports by or about
// them. Finished matches stay, so other players' history is unchanged.
// Uses MONGODB_URI from server/.env (or ENV_FILE), the same as the server.
//
//   npm run delete-account -- 123456789          shows what would go
//   npm run delete-account -- 123456789 --yes    deletes it
import { loadConfig } from '../src/config/index.js';

const [uid, confirm] = process.argv.slice(2);
if (!/^\d{9}$/.test(uid ?? '')) {
  console.error('Usage: npm run delete-account -- <9-digit UID> [--yes]');
  process.exit(1);
}
const config = loadConfig();
if (!config.mongoUri) {
  console.error('No MONGODB_URI: accounts only exist in the database.');
  process.exit(1);
}

const { connectMongo } = await import('../src/repos/mongo/index.js');
const db = await connectMongo(config.mongoUri);
try {
  const { User, RefreshToken, Friendship, Report, CheatFlag, PasswordReset } = db.models;
  const user = await User.findOne({ uid }, '-_id uid username').lean();
  if (!user) {
    console.log(`No account has UID ${uid}.`);
  } else {
    const filters = [
      [RefreshToken, { uid }, 'sign-in sessions'],
      [Friendship, { users: uid }, 'friend links'],
      [Report, { $or: [{ reporter: uid }, { target: uid }] }, 'reports by or about them'],
      [CheatFlag, { uid }, 'cheat flags'],
      [PasswordReset, { uid }, 'reset links'],
    ];
    const counts = await Promise.all(filters.map(([m, f]) => m.countDocuments(f)));
    console.log(`Account ${user.username} (UID ${uid}): ${filters.map(([, , label], i) => `${counts[i]} ${label}`).join(', ')}.`);
    if (confirm !== '--yes') {
      console.log('Nothing deleted. Run again with --yes to delete.');
    } else {
      for (const [m, f] of filters) await m.deleteMany(f);
      await db.users.remove(uid); // also takes them off other players' block lists
      console.log('Deleted. Their sessions are gone; a tab they still have open stops working when it reconnects or the server restarts.');
    }
  }
} finally {
  await db.close();
}
