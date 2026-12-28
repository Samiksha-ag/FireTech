// Database backups: every collection, every document, in one gzipped file of
// JSON lines (Extended JSON, so ObjectIds and Dates come back as themselves).
// Atlas M0 (the free tier) has no backups of its own, so the VM takes one
// every night (deploy/DEPLOY.md, "Backups"). Scripts: scripts/backup.js and
// scripts/restore.js.
//
// File layout, one JSON value per line:
//   { "firetech": "backup", "v": 1, "at": "<ISO time>", "collections": { "<name>": <count>, ... } }
//     (counts are taken just before the copy: a game running meanwhile can move them by a few)
//   { "c": "<collection>", "d": <document> }   ... one line per document
import { createWriteStream, createReadStream } from 'node:fs';
import { mkdir, readdir, rename, unlink, chmod } from 'node:fs/promises';
import { join } from 'node:path';
import { createGzip, createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import mongoose from 'mongoose';

const { EJSON } = mongoose.mongo.BSON;
const NAME = /^firetech-\d{4}-\d{2}-\d{2}_\d{4}\.ndjson\.gz$/;
const BATCH = 500;

/** firetech-2026-12-28_0300.ndjson.gz, in UTC: names sort by time. */
export const backupName = (now) => `firetech-${new Date(now).toISOString().slice(0, 16).replace('T', '_').replace(':', '')}.ndjson.gz`;

/** The names of the backups in a folder, oldest first. Other files are left alone. */
export async function listBackups(dir) {
  const names = await readdir(dir).catch((err) => (err.code === 'ENOENT' ? [] : Promise.reject(err)));
  return names.filter((n) => NAME.test(n)).sort();
}

/**
 * Writes one backup of the database behind a Mongoose connection into dir, then
 * deletes the oldest backups beyond `keep`. The file is written as .part and
 * renamed when complete, so a half-written backup never counts as one.
 * Returns { file, collections: { name: count }, removed: [names] }.
 */
export async function writeBackup(conn, dir, { now = Date.now(), keep = 14 } = {}) {
  await mkdir(dir, { recursive: true });
  const names = (await conn.db.listCollections({}, { nameOnly: true }).toArray())
    .map((c) => c.name)
    .filter((n) => !n.startsWith('system.'))
    .sort();
  const collections = {};
  for (const n of names) collections[n] = await conn.db.collection(n).countDocuments();
  const file = join(dir, backupName(now));
  const part = `${file}.part`;

  async function* lines() {
    yield `${JSON.stringify({ firetech: 'backup', v: 1, at: new Date(now).toISOString(), collections })}\n`;
    for (const n of names) {
      for await (const d of conn.db.collection(n).find({}).batchSize(BATCH)) yield `${JSON.stringify({ c: n, d: EJSON.serialize(d) })}\n`;
    }
  }
  // 0o640: player data, readable by the server's group only (DEPLOY.md lets the ubuntu user in).
  await pipeline(Readable.from(lines()), createGzip(), createWriteStream(part, { mode: 0o640 }));
  await chmod(part, 0o640).catch(() => {}); // the umask may have taken bits off; no-op on Windows
  await rename(part, file);

  const all = await listBackups(dir);
  const removed = all.slice(0, Math.max(0, all.length - Math.max(1, keep)));
  for (const n of removed) await unlink(join(dir, n));
  return { file, collections, removed };
}

/** Reads a backup line by line: yields the header first, then { c, d } with d as a BSON document. */
export async function* readBackup(file) {
  const rl = createInterface({ input: createReadStream(file).pipe(createGunzip()), crlfDelay: Infinity });
  let first = true;
  for await (const line of rl) {
    if (!line) continue;
    const row = JSON.parse(line);
    if (first) {
      if (row.firetech !== 'backup' || row.v !== 1) throw new Error(`${file} is not a FireTech backup`);
      first = false;
      yield row;
      continue;
    }
    yield { c: row.c, d: EJSON.deserialize(row.d) };
  }
  if (first) throw new Error(`${file} is empty`);
}

/** The header of a backup: { at, collections }. */
export async function backupInfo(file) {
  for await (const header of readBackup(file)) return header;
  return null;
}

/**
 * Puts a backup back into the database. Refuses when any collection in the file
 * already holds documents, unless `replace` (then those collections are emptied
 * first). Stop the server before restoring: its cache would write over the result.
 * Returns { collections: { name: inserted } }.
 */
export async function restoreBackup(conn, file, { replace = false } = {}) {
  const header = await backupInfo(file);
  const names = Object.keys(header.collections);
  const full = [];
  for (const n of names) if ((await conn.db.collection(n).estimatedDocumentCount()) > 0) full.push(n);
  if (full.length && !replace) {
    const err = new Error(`these collections already hold data: ${full.join(', ')} (add --replace to empty them first)`);
    err.code = 'NOT_EMPTY';
    throw err;
  }
  for (const n of full) await conn.db.collection(n).deleteMany({});

  const inserted = Object.fromEntries(names.map((n) => [n, 0]));
  let batch = [];
  let current = null;
  const flush = async () => {
    if (!batch.length) return;
    await conn.db.collection(current).insertMany(batch, { ordered: true });
    inserted[current] += batch.length;
    batch = [];
  };
  let skipHeader = true;
  for await (const row of readBackup(file)) {
    if (skipHeader) {
      skipHeader = false;
      continue;
    }
    if (row.c !== current) {
      await flush();
      current = row.c;
    }
    batch.push(row.d);
    if (batch.length >= BATCH) await flush();
  }
  await flush();
  return { collections: inserted };
}
