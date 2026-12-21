// Pure helpers for the question generator: seeded randomness, Python-style
// formatting, and turning one template variant into a bank question.
import { createHash } from 'node:crypto';
import { mulberry32, shuffle } from '../../src/game/random.js';

export function makeRand(seed) {
  const next = mulberry32(seed);
  const r = {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (items) => items[Math.floor(next() * items.length)],
    bool: (p = 0.5) => next() < p,
    shuffle: (items) => shuffle(items, next),
    sample: (items, k) => shuffle(items, next).slice(0, k),
    /** k distinct integers in [lo, hi], in random order. */
    distinctInts(k, lo, hi) {
      const all = [];
      for (let v = lo; v <= hi; v++) all.push(v);
      return shuffle(all, next).slice(0, k);
    },
  };
  return r;
}

// ------------------------------------------------------------ Python output
/** print() of a list of ints. */
export const pyList = (items) => `[${items.join(', ')}]`;

/** repr() of a float, as print() shows it. JS and Python both print the shortest round-trip form. */
export function pyFloat(x) {
  if (!Number.isFinite(x)) throw new RangeError(`pyFloat(${x})`);
  if (Number.isInteger(x)) return `${x}.0`;
  const s = String(x);
  if (s.includes('e')) throw new RangeError(`pyFloat(${x}) would need exponent form`);
  return s;
}

/** Python's round(x) for floats: ties go to the even neighbour. */
export function pyRound(x) {
  const f = Math.floor(x);
  if (x - f === 0.5) return f % 2 === 0 ? f : f + 1;
  return Math.round(x);
}

// ---------------------------------------------------------- question building
const OPTION_IDS = ['a', 'b', 'c', 'd'];
export const keyOf = (prompt, codeBlock) => `${prompt}\u0000${codeBlock ?? ''}`;

/**
 * Distractors in the template's order of plausibility, deduplicated, never the
 * answer. Numeric answers fall back to near neighbours if a template ran short.
 */
export function pickDistractors(expected, candidates, count = 3) {
  const out = [];
  for (const c of candidates) {
    const s = String(c);
    if (s && s !== expected && !out.includes(s)) out.push(s);
    if (out.length === count) return out;
  }
  if (/^-?\d+$/.test(expected)) {
    const n = Number(expected);
    for (const d of [1, -1, 2, -2, 3, 10]) {
      const s = String(n + d);
      if (!out.includes(s)) out.push(s);
      if (out.length === count) return out;
    }
  }
  return out;
}

/**
 * One template variant → a bank question. `expected` is the template's own
 * model of the output; the CLI later checks it against a real run. Returns
 * null when a variant can't produce three distinct wrong answers.
 */
export function buildQuestion(template, r) {
  const v = template.make(r);
  if (!v) return null;
  const distractors = pickDistractors(v.expected, v.distractors);
  if (distractors.length < 3) return null;
  const texts = r.shuffle([v.expected, ...distractors]);
  const options = texts.map((text, i) => ({ id: OPTION_IDS[i], text }));
  // Code-free questions (a conversion, a calculation) hash their prompt instead.
  const hash = createHash('sha1').update(v.code ?? v.prompt).digest('hex').slice(0, 8);
  const q = {
    id: `gen-${template.id}-${hash}`,
    arena: template.arena,
    difficulty: template.difficulty,
    format: v.format ?? (v.code ? 'output-prediction' : 'mcq'),
    status: 'live',
    tags: [v.topic ?? template.topic, 'generated'],
    prompt: v.prompt ?? (template.multiline ? 'What does this print? (Lines are shown separated by spaces.)' : 'What does this print?'),
    language: template.language ?? null,
    codeBlock: v.code ?? null,
    ...(v.codeLabel ? { codeLabel: v.codeLabel } : {}),
    options,
    correctOptionId: options[texts.indexOf(v.expected)].id,
    explanation: v.explanation,
  };
  // What proves the answer, when it isn't simply running the shown code: a
  // conversion checked by Python, SQL run by sqlite3. Never written to the bank.
  if (v.verify) Object.defineProperty(q, 'verify', { value: v.verify, enumerable: false });
  return q;
}

/** The program whose output must equal the answer. */
export const proofOf = (q) => q.verify ?? { language: q.language, code: q.codeBlock };
