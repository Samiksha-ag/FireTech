// Compiles hand-written concept questions from content/concepts/<arena>/*.txt
// into content/questions/<arena>.concepts.json.
//
//   npm run concepts            (from the repo root)
//
// Source format, one question per block, blocks separated by a blank line:
//
//   @topic number-systems        sticky defaults for the blocks below
//   @difficulty easy
//
//   ? How many bits are in one byte?
//   ~ SQL                        optional label for the code below
//   | SELECT 1;                  optional code, one line per "| "
//   = 8                          the right answer
//   - 4                          exactly three wrong answers
//   - 16
//   - 1024
//   : A byte is 8 bits. Four bits make a nibble.   the explanation (required)
//
// Lines starting with "#" are comments. Ids come from a hash of the prompt and
// code, so they stay stable when a file is reordered. Option order is shuffled
// with a seed from the same hash: stable, and the answer isn't always "a".
// The run fails, and writes nothing, on any malformed block, unknown topic, or
// a question that duplicates another anywhere in the bank.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { ARENAS, DIFFICULTIES, CURRICULUM } from '@firetech/shared/constants';
import { validateQuestion } from '../src/services/questionBank.js';
import { mulberry32, shuffle } from '../src/game/random.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../content');
export const SOURCE_DIR = path.join(ROOT, 'concepts');
export const OUT_DIR = path.join(ROOT, 'questions');
const OPTION_IDS = ['a', 'b', 'c', 'd'];
const SHORT = { dsa: 'dsa', 'core-cs': 'cs', development: 'dev', ai: 'ai', debugging: 'dbg', 'system-design': 'sd', cybersecurity: 'sec', 'mixed-tech': 'mix' };

/** The same question in any spacing, case or trailing punctuation is still the same question. */
export const sameKey = (prompt, code) =>
  `${String(prompt).toLowerCase().replace(/\s+/g, ' ').replace(/[?.!:\s]+$/, '').trim()}\u0000${String(code ?? '').replace(/\s+/g, ' ').trim()}`;

/** Parses one source file. Throws with file:line on the first problem. */
export function parseConcepts(text, { arena, file = 'source' }) {
  const topics = new Set((CURRICULUM[arena] ?? []).flatMap((c) => c.topics));
  const out = [];
  let topic = null;
  let difficulty = null;
  let block = null;
  let blockLine = 0;

  const fail = (line, why) => {
    throw new Error(`${file}:${line}: ${why}`);
  };
  const finish = () => {
    if (!block) return;
    const b = block;
    block = null;
    if (!b.prompt) fail(blockLine, 'a block needs a "? prompt" line');
    if (!b.answer) fail(blockLine, 'missing "= answer"');
    if (b.wrong.length !== 3) fail(blockLine, `needs exactly three "- wrong" lines, found ${b.wrong.length}`);
    if (!b.explanation) fail(blockLine, 'missing ": explanation"');
    const texts = [b.answer, ...b.wrong];
    if (new Set(texts.map((t) => t.toLowerCase())).size !== 4) fail(blockLine, 'the four options must all differ');
    if (!b.topic) fail(blockLine, 'no @topic set');
    if (topics.size && !topics.has(b.topic)) fail(blockLine, `topic "${b.topic}" is not in the ${arena} curriculum`);
    if (!DIFFICULTIES.includes(b.difficulty)) fail(blockLine, `no valid @difficulty set (got "${b.difficulty}")`);
    const code = b.code.length ? b.code.join('\n') : null;
    const hash = createHash('sha1').update(`${b.prompt}\u0000${code ?? ''}`).digest('hex');
    const order = shuffle(texts, mulberry32(parseInt(hash.slice(0, 8), 16)));
    const options = order.map((t, i) => ({ id: OPTION_IDS[i], text: t }));
    out.push({
      id: `c-${SHORT[arena] ?? arena}-${hash.slice(0, 10)}`,
      arena,
      difficulty: b.difficulty,
      format: code ? 'output-prediction' : 'mcq',
      status: 'live',
      tags: [b.topic, 'concept'],
      prompt: b.prompt,
      ...(code ? { codeBlock: code, ...(b.label ? { codeLabel: b.label } : {}) } : {}),
      options,
      correctOptionId: options[order.indexOf(b.answer)].id,
      explanation: b.explanation,
      _line: `${file}:${blockLine}`,
    });
  };

  text.split(/\r?\n/).forEach((raw, i) => {
    const n = i + 1;
    const line = raw.trimEnd();
    if (!line.trim() || line.startsWith('#')) {
      if (!line.trim()) finish();
      return;
    }
    const tag = line.slice(0, 2);
    const rest = line.slice(2);
    if (line.startsWith('@topic ')) {
      finish();
      topic = line.slice(7).trim();
      return;
    }
    if (line.startsWith('@difficulty ')) {
      finish();
      difficulty = line.slice(12).trim();
      return;
    }
    if (tag === '? ') {
      finish();
      block = { prompt: rest.trim(), code: [], label: null, answer: null, wrong: [], explanation: null, topic, difficulty };
      blockLine = n;
      return;
    }
    if (!block) fail(n, `"${line.slice(0, 20)}" is outside a question block`);
    if (tag === '| ' || line === '|') block.code.push(line === '|' ? '' : rest);
    else if (tag === '~ ') block.label = rest.trim();
    else if (tag === '= ') block.answer = rest.trim();
    else if (tag === '- ') block.wrong.push(rest.trim());
    else if (tag === ': ') block.explanation = (block.explanation ? `${block.explanation} ` : '') + rest.trim();
    else fail(n, `unknown line "${line.slice(0, 30)}"`);
  });
  finish();
  return out;
}

async function main() {
  const arenas = (await readdir(SOURCE_DIR, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name);
  const outputs = new Map();
  for (const arena of arenas) {
    if (!ARENAS.some((a) => a.id === arena)) throw new Error(`content/concepts/${arena}: not an arena`);
    const files = (await readdir(path.join(SOURCE_DIR, arena))).filter((f) => f.endsWith('.txt')).sort();
    const list = [];
    for (const f of files) list.push(...parseConcepts(await readFile(path.join(SOURCE_DIR, arena, f), 'utf8'), { arena, file: `${arena}/${f}` }));
    outputs.set(arena, list);
  }

  // Every other question already in the bank, so a concept never repeats one.
  const others = new Map();
  for (const f of (await readdir(OUT_DIR)).filter((f) => f.endsWith('.json') && !f.endsWith('.concepts.json'))) {
    for (const q of JSON.parse(await readFile(path.join(OUT_DIR, f), 'utf8'))) others.set(`${q.arena}\u0001${sameKey(q.prompt, q.codeBlock)}`, `${f} ${q.id}`);
  }
  const seen = new Map(others);
  const problems = [];
  for (const [arena, list] of outputs) {
    for (const q of list) {
      const key = `${arena}\u0001${sameKey(q.prompt, q.codeBlock)}`;
      if (seen.has(key)) problems.push(`${q._line}: duplicates ${seen.get(key)}`);
      else seen.set(key, q._line);
      try {
        validateQuestion(q, q._line);
      } catch (err) {
        problems.push(err.message);
      }
    }
  }
  if (problems.length) {
    for (const p of problems.slice(0, 20)) console.error(`✗ ${p}`);
    throw new Error(`${problems.length} problem(s). Nothing was written.`);
  }

  for (const [arena, list] of outputs) {
    const clean = list.map(({ _line, ...q }) => q);
    await writeFile(path.join(OUT_DIR, `${arena}.concepts.json`), `${JSON.stringify(clean, null, 1)}\n`);
    const per = Object.fromEntries(DIFFICULTIES.map((d) => [d, clean.filter((q) => q.difficulty === d).length]));
    console.log(`${arena}.concepts.json: ${clean.length} questions ${JSON.stringify(per)}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
