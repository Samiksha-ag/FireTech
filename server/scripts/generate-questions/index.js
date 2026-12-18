// Generates output-prediction questions into content/questions/<arena>.generated.json.
//
//   node scripts/generate-questions/index.js [--seed 7] [--per 40]
//
// Every question's answer is checked twice: the template's model of the output
// must equal what a real interpreter prints. Any mismatch is a template bug, so
// the run fails and writes nothing. Same seed → byte-identical files.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DIFFICULTIES } from '@firetech/shared/constants';
import { validateQuestion } from '../../src/services/questionBank.js';
import { buildQuestion, keyOf, makeRand, proofOf } from './lib.js';
import { runAll, pythonAvailable, cppAvailable, javaAvailable, cleanupRunners } from './execute.js';
import { TEMPLATES, QUOTAS } from './templates/index.js';

const CONTENT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../content/questions');
const MAX_MISSES = 80; // consecutive duplicate variants before a template counts as exhausted

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : Number(process.argv[i + 1]);
}

/**
 * Round-robins the templates for one arena and difficulty until `per` unique
 * questions exist. A template stops at its `max`, so no single skill floods the
 * bank with number-swapped copies of itself.
 */
export function generate({ templates, per, rand, taken }) {
  const out = [];
  const live = templates.map((t) => ({ t, misses: 0, made: 0 }));
  const open = (x) => x.misses < MAX_MISSES && x.made < (x.t.max ?? Infinity);
  while (out.length < per && live.some(open)) {
    for (const x of live) {
      if (out.length >= per || !open(x)) continue;
      const q = buildQuestion(x.t, rand);
      const key = q && keyOf(q.prompt, q.codeBlock);
      if (!q || taken.has(key)) {
        x.misses++;
        continue;
      }
      x.misses = 0;
      x.made++;
      taken.add(key);
      out.push({ q, expected: q.options.find((o) => o.id === q.correctOptionId).text });
    }
  }
  return out;
}

async function main() {
  const seed = arg('seed', 7);
  const per = arg('per', 40);
  if (!(await pythonAvailable())) throw new Error('Python 3 is needed to verify the Python questions (set PYTHON=... if it is not on PATH).');
  if (!(await cppAvailable())) throw new Error('g++ is needed to verify the C++ questions (set CXX=... if it is not on PATH).');
  if (!(await javaAvailable())) throw new Error('A JDK (11+) is needed to verify the Java questions (set JAVA=... if java is not on PATH).');

  // Hand-written questions keep their prompt+code; generated ones must never collide with them.
  const files = (await readdir(CONTENT_DIR)).filter((f) => f.endsWith('.json'));
  const taken = new Set();
  for (const f of files.filter((f) => !f.endsWith('.generated.json'))) {
    for (const q of JSON.parse(await readFile(path.join(CONTENT_DIR, f), 'utf8'))) taken.add(keyOf(q.prompt, q.codeBlock));
  }

  const rand = makeRand(seed);
  // One group per arena and language, so every language gets `per` questions per
  // difficulty. A later template set (`set`) forms its own group at the end, so
  // adding it never changes what earlier groups draw from the seeded stream.
  const groups = new Map();
  for (const t of TEMPLATES) {
    const key = `${t.arena}/${t.language ?? 'any'}${t.set ? `#${t.set}` : ''}`;
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }

  const all = [];
  for (const [group, templates] of groups) {
    for (const d of DIFFICULTIES) {
      const want = QUOTAS[group]?.[d] ?? per;
      const made = generate({ templates: templates.filter((t) => t.difficulty === d), per: want, rand, taken });
      if (made.length < want) console.warn(`${group}/${d}: templates ran out at ${made.length} of ${want}`);
      all.push(...made);
    }
  }

  process.stdout.write(`Running ${all.length} snippets to verify answers… `);
  const outputs = await runAll(all.map(({ q }) => proofOf(q))).finally(cleanupRunners);
  console.log('done');

  const mismatches = all.filter((x, i) => x.expected !== outputs[i]).map((x) => ({ id: x.q.id, model: x.expected, actual: outputs[all.indexOf(x)], code: proofOf(x.q).code }));
  if (mismatches.length) {
    for (const m of mismatches.slice(0, 10)) console.error(`\n✗ ${m.id}\n${m.code}\n  model:  ${JSON.stringify(m.model)}\n  actual: ${JSON.stringify(m.actual)}`);
    throw new Error(`${mismatches.length} answer(s) disagree with the interpreter. Nothing was written.`);
  }

  for (const { q } of all) validateQuestion(q, 'generated');
  for (const arena of new Set(TEMPLATES.map((t) => t.arena))) {
    const list = all.filter(({ q }) => q.arena === arena).map(({ q }) => q);
    const file = path.join(CONTENT_DIR, `${arena}.generated.json`);
    await writeFile(file, `${JSON.stringify(list, null, 1)}\n`);
    const per = {};
    for (const q of list) per[`${q.language ?? 'any'}/${q.difficulty}`] = (per[`${q.language ?? 'any'}/${q.difficulty}`] ?? 0) + 1;
    console.log(`${path.basename(file)}: ${list.length} questions ${JSON.stringify(per)}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
