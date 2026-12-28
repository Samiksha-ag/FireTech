// Copies the whole database into one gzipped file (src/services/backup.js) and
// keeps only the newest ones. The VM runs it every night (deploy/DEPLOY.md,
// "Backups"). Read-only for the database.
// Uses MONGODB_URI from server/.env (or ENV_FILE), the same as the server.
//
//   npm run backup                              into ./backups, keeps 14
//   npm run backup -- --dir /var/backups/firetech --keep 14
//   npm run backup -- --list                    shows the backups in the folder
//
// BACKUP_PING_URL (optional, e.g. a free healthchecks.io check): pinged after a
// good backup, and at <url>/fail after a failed one, so a silent night sends an email.
import { resolve, join } from 'node:path';
import { stat } from 'node:fs/promises';
import mongoose from 'mongoose';
import { loadConfig } from '../src/config/index.js';
import { writeBackup, listBackups } from '../src/services/backup.js';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const dir = resolve(opt('--dir', process.env.BACKUP_DIR || 'backups'));
const keep = Math.max(1, Math.min(365, Number(opt('--keep', 14)) || 14));

const mb = (bytes) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
/** Tells the monitor how the night went; a monitor that is down never fails the backup. */
let pingUrl = null;
const ping = async (suffix = '') => {
  if (pingUrl) await fetch(`${pingUrl}${suffix}`, { signal: AbortSignal.timeout(10_000) }).catch(() => {});
};

if (args.includes('--list')) {
  const names = await listBackups(dir);
  if (!names.length) console.log(`No backups in ${dir} yet.`);
  for (const n of names) console.log(`${n}  ${mb((await stat(join(dir, n))).size)}`);
  process.exit(0);
}

const config = loadConfig();
pingUrl = config.backupPingUrl;
if (!config.mongoUri) {
  console.error('No MONGODB_URI: without a database there is nothing to back up.');
  await ping('/fail');
  process.exit(1);
}
const conn = mongoose.createConnection(config.mongoUri, { serverSelectionTimeoutMS: 15_000, maxPoolSize: 2, autoIndex: false });
try {
  await conn.asPromise();
  const started = Date.now();
  const { file, collections, removed } = await writeBackup(conn, dir, { keep });
  const docs = Object.values(collections).reduce((a, b) => a + b, 0);
  console.log(`Backup saved: ${file} (${mb((await stat(file)).size)}, ${docs} documents, ${((Date.now() - started) / 1000).toFixed(1)} s)`);
  for (const [n, c] of Object.entries(collections)) console.log(`  ${n.padEnd(20)} ${c}`);
  if (removed.length) console.log(`Old backups removed (keeping ${keep}): ${removed.join(', ')}`);
  await ping();
} catch (err) {
  console.error('Backup failed:', err.message);
  process.exitCode = 1;
  await ping('/fail');
} finally {
  await conn.close();
}
