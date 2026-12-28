// Puts a backup from scripts/backup.js back into the database.
// Uses MONGODB_URI from server/.env (or ENV_FILE), the same as the server.
// Stop the server first (sudo systemctl stop firetech): its cache would write
// over what comes back. Steps: deploy/DEPLOY.md, "Backups".
//
//   npm run restore -- <file>                      shows what is in it, changes nothing
//   npm run restore -- <file> --yes                restores into an empty database
//   npm run restore -- <file> --yes --replace      empties those collections first
import { resolve } from 'node:path';
import { loadConfig } from '../src/config/index.js';
import { backupInfo, restoreBackup } from '../src/services/backup.js';

const args = process.argv.slice(2);
const fileArg = args.find((a) => !a.startsWith('--'));
if (!fileArg) {
  console.error('Usage: npm run restore -- <backup file> [--yes] [--replace]');
  process.exit(1);
}
const file = resolve(fileArg);
const header = await backupInfo(file).catch((err) => {
  console.error(`Cannot read ${file}: ${err.message}`);
  process.exit(1);
});
console.log(`Backup from ${header.at}:`);
for (const [n, c] of Object.entries(header.collections)) console.log(`  ${n.padEnd(20)} ${c}`);
if (!args.includes('--yes')) {
  console.log('\nNothing changed. Add --yes to restore it (and --replace if the database already has data).');
  process.exit(0);
}

const config = loadConfig();
if (!config.mongoUri) {
  console.error('No MONGODB_URI: set it to the database to restore into.');
  process.exit(1);
}
const { connectMongo } = await import('../src/repos/mongo/index.js');
const db = await connectMongo(config.mongoUri); // builds the indexes first, so unique keys hold
try {
  const { collections } = await restoreBackup(db.conn, file, { replace: args.includes('--replace') });
  console.log('\nRestored:');
  for (const [n, c] of Object.entries(collections)) console.log(`  ${n.padEnd(20)} ${c}`);
  console.log('Now start the server again: sudo systemctl start firetech');
} catch (err) {
  console.error(err.code === 'NOT_EMPTY' ? `Refused: ${err.message}` : `Restore failed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await db.close();
}
