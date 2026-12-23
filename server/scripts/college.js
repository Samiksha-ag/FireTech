// College names for the campus boards. A college is created by its domain the
// first time a student verifies with it, and shows as that domain
// (iitb.ac.in) until it is given a name here. Uses MONGODB_URI from
// server/.env (or ENV_FILE), the same as the server. The boards pick a new
// name up within 5 minutes.
//
//   npm run college -- list                     every college with verified players
//   npm run college -- name <domain> <name…>    e.g. name iitb.ac.in IIT Bombay
//   npm run college -- unname <domain>          back to showing the domain
import { loadConfig } from '../src/config/index.js';
import { CAMPUS, collegeOf } from '@firetech/shared/constants';

const USAGE = `Usage:
  npm run college -- list
  npm run college -- name <domain> <name…>
  npm run college -- unname <domain>`;
const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
const [command, domain, ...words] = process.argv.slice(2);
if (!['list', 'name', 'unname'].includes(command)) fail(USAGE);
if (command !== 'list' && collegeOf(`x@${domain ?? ''}`) !== domain) fail(`"${domain}" is not a college domain (it ends in ${CAMPUS.DOMAIN_SUFFIXES.join(' or ')}, like iitb.ac.in).`);

const config = loadConfig();
if (!config.mongoUri) fail('No MONGODB_URI: college names live in the database.');
const { connectMongo } = await import('../src/repos/mongo/index.js');
const db = await connectMongo(config.mongoUri);
const { User, College } = db.models;

try {
  if (command === 'list') {
    const rows = await User.aggregate([
      { $match: { 'campus.college': { $type: 'string' } } },
      { $group: { _id: '$campus.college', verified: { $sum: 1 }, counted: { $sum: { $cond: [{ $gte: ['$rankedMatches', CAMPUS.COUNT_AFTER_RANKED] }, 1, 0] } } } },
      { $sort: { verified: -1, _id: 1 } },
    ]);
    const names = new Map((await College.find({}).lean()).map((c) => [c._id, c.name]));
    if (!rows.length) console.log('No verified students yet.');
    for (const r of rows) console.log(`${r._id.padEnd(28)} ${String(r.verified).padStart(5)} verified ${String(r.counted).padStart(5)} counted   ${names.get(r._id) ?? '(no name: shows the domain)'}`);
  } else if (command === 'name') {
    const name = words.join(' ').trim();
    if (!name || name.length > 80) fail('Give a name of 1–80 characters.');
    await College.updateOne({ _id: domain }, { $set: { name } }, { upsert: true });
    console.log(`${domain} now shows as "${name}".`);
  } else {
    const res = await College.deleteOne({ _id: domain });
    console.log(res.deletedCount ? `${domain} shows as its domain again.` : `${domain} had no name.`);
  }
} finally {
  await db.close();
}
