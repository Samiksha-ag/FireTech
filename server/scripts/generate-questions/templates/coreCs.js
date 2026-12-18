// Core CS: computed questions (number systems, logic, SQL, scheduling, paging,
// subnetting, caches). Language-free: most show no code, SQL shows a query.
// Every answer is modelled here AND proved by a Python program (`verify`), the
// SQL ones by running the query in sqlite3.
import { pyFloat } from '../lib.js';

const T = (o) => ({ arena: 'core-cs', language: null, ...o });
const py = (code) => ({ language: 'python', code });
const bin = (n) => n.toString(2);
const hex = (n) => n.toString(16).toUpperCase();
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const f2 = (x) => x.toFixed(2);
// JS toFixed and Python's f"{x:.2f}" can disagree on exact halves; inputs below avoid them.
const pyF2 = (expr) => `print(f"{${expr}:.2f}")`;

// ------------------------------------------------------------------ SQL helpers
const NAMES = ['Asha', 'Bilal', 'Chen', 'Divya', 'Eli', 'Farah', 'Gopal', 'Hana', 'Ivan', 'Jaya', 'Kiran', 'Leo', 'Meera', 'Nikhil'];
const DEPTS = ['Eng', 'Sales', 'Ops', 'Design'];

/** The table as comment lines above the query, so the player sees the data. */
function showTable(name, cols, rows) {
  const widths = cols.map((c, i) => Math.max(c.length, ...rows.map((r) => String(r[i]).length)));
  const line = (cells) => `-- ${cells.map((v, i) => String(v).padEnd(widths[i])).join(' | ')}`.trimEnd();
  return [`-- table: ${name}`, line(cols), ...rows.map(line)].join('\n');
}

/** A Python program that builds the tables in sqlite3, runs the query and prints the result. */
function sqlProof(tables, query, mode) {
  const lines = ['import sqlite3', "db = sqlite3.connect(':memory:')"];
  for (const t of tables) {
    lines.push(`db.execute("CREATE TABLE ${t.name} (${t.cols.map((c, i) => `${c} ${t.types[i]}`).join(', ')})")`);
    const values = t.rows.map((r) => `(${r.map((v) => (typeof v === 'string' ? `'${v}'` : v === null ? 'None' : v)).join(', ')})`).join(', ');
    lines.push(`db.executemany("INSERT INTO ${t.name} VALUES (${t.cols.map(() => '?').join(', ')})", [${values}])`);
  }
  lines.push(`rows = db.execute("""${query}""").fetchall()`);
  if (mode === 'count') lines.push('print(len(rows))');
  else lines.push("print(', '.join(str(v) for row in rows for v in row))");
  return py(lines.join('\n'));
}

function students(r, n = r.int(5, 7)) {
  const names = r.sample(NAMES, n);
  const marks = r.distinctInts(n, 31, 99);
  return names.map((name, i) => [name, marks[i]]);
}

function employees(r, n = r.int(6, 8)) {
  const names = r.sample(NAMES, n);
  const pay = r.distinctInts(n, 30, 95).map((k) => k * 1000);
  const depts = r.sample(DEPTS, 3);
  return names.map((name, i) => [name, depts[i % 3 === 0 ? 0 : r.int(0, 2)], pay[i]]);
}

// ------------------------------------------------------------- OS simulations
function fifoFaults(refs, frames) {
  const mem = [];
  let faults = 0;
  for (const p of refs) {
    if (mem.includes(p)) continue;
    faults++;
    if (mem.length === frames) mem.shift();
    mem.push(p);
  }
  return faults;
}

function lruFaults(refs, frames) {
  const mem = [];
  let faults = 0;
  for (const p of refs) {
    const i = mem.indexOf(p);
    if (i >= 0) {
      mem.splice(i, 1);
      mem.push(p);
      continue;
    }
    faults++;
    if (mem.length === frames) mem.shift();
    mem.push(p);
  }
  return faults;
}

function optimalFaults(refs, frames) {
  const mem = [];
  let faults = 0;
  refs.forEach((p, t) => {
    if (mem.includes(p)) return;
    faults++;
    if (mem.length < frames) return void mem.push(p);
    const nextUse = mem.map((m) => {
      const k = refs.indexOf(m, t + 1);
      return k === -1 ? Infinity : k;
    });
    mem.splice(nextUse.indexOf(Math.max(...nextUse)), 1, p);
  });
  return faults;
}

const PY_PAGING = `def fifo(refs, n):
    mem, faults = [], 0
    for p in refs:
        if p in mem: continue
        faults += 1
        if len(mem) == n: mem.pop(0)
        mem.append(p)
    return faults
def lru(refs, n):
    mem, faults = [], 0
    for p in refs:
        if p in mem:
            mem.remove(p); mem.append(p); continue
        faults += 1
        if len(mem) == n: mem.pop(0)
        mem.append(p)
    return faults
def opt(refs, n):
    mem, faults = [], 0
    for t, p in enumerate(refs):
        if p in mem: continue
        faults += 1
        if len(mem) < n:
            mem.append(p); continue
        nxt = [refs.index(m, t + 1) if m in refs[t + 1:] else float('inf') for m in mem]
        mem[nxt.index(max(nxt))] = p
    return faults
`;

/** Waiting times when all processes arrive at 0 and run in the given order. */
function waits(bursts) {
  let t = 0;
  return bursts.map((b) => {
    const w = t;
    t += b;
    return w;
  });
}

function roundRobinCompletion(bursts, q) {
  const left = [...bursts];
  const done = new Array(bursts.length).fill(0);
  const queue = bursts.map((_, i) => i);
  let t = 0;
  while (queue.length) {
    const i = queue.shift();
    const run = Math.min(q, left[i]);
    t += run;
    left[i] -= run;
    if (left[i] > 0) queue.push(i);
    else done[i] = t;
  }
  return done;
}

const PY_RR = `def rr(bursts, q):
    left, done, queue, t = list(bursts), [0] * len(bursts), list(range(len(bursts))), 0
    while queue:
        i = queue.pop(0)
        run = min(q, left[i])
        t += run
        left[i] -= run
        if left[i] > 0: queue.append(i)
        else: done[i] = t
    return done
`;

const ip = (a) => a.join('.');
function maskOf(prefix) {
  return Array.from({ length: 4 }, (_, i) => {
    const bitsHere = Math.max(0, Math.min(8, prefix - i * 8));
    return bitsHere === 0 ? 0 : (0xff << (8 - bitsHere)) & 0xff;
  });
}

export const coreCs = [
  // ======================================================================= EASY
  T({
    id: 'cs-bin-to-dec',
    difficulty: 'easy',
    topic: 'number-systems',
    max: 30,
    make(r) {
      const n = r.int(5, 255);
      const b = bin(n);
      const reversed = parseInt([...b].reverse().join(''), 2);
      return {
        prompt: `What is the binary number ${b} in decimal?`,
        verify: py(`print(int('${b}', 2))`),
        expected: String(n),
        distractors: [reversed, [...b].filter((c) => c === '1').length * 10 + b.length, n + 1, n - 1, n * 2],
        explanation: `Each binary digit is a power of 2, from 2⁰ on the right. ${b} = ${[...b]
          .map((c, i) => (c === '1' ? 2 ** (b.length - 1 - i) : null))
          .filter((x) => x !== null)
          .join(' + ')} = ${n}.`,
      };
    },
  }),
  T({
    id: 'cs-dec-to-bin',
    difficulty: 'easy',
    topic: 'number-systems',
    max: 25,
    make(r) {
      const n = r.int(5, 127);
      const b = bin(n);
      return {
        prompt: `What is the decimal number ${n} in binary?`,
        verify: py(`print(bin(${n})[2:])`),
        expected: b,
        distractors: [[...b].reverse().join(''), bin(n + 1), bin(n - 1), bin(n ^ 1), bin(n * 2)],
        explanation: `Write ${n} as a sum of powers of 2: ${n} = ${[...b]
          .map((c, i) => (c === '1' ? 2 ** (b.length - 1 - i) : null))
          .filter((x) => x !== null)
          .join(' + ')}, so the bits are ${b}.`,
      };
    },
  }),
  T({
    id: 'cs-hex-to-dec',
    difficulty: 'easy',
    topic: 'number-systems',
    max: 25,
    make(r) {
      const n = r.int(26, 255);
      const h = hex(n);
      return {
        prompt: `What is the hexadecimal number 0x${h} in decimal?`,
        verify: py(`print(int('${h}', 16))`),
        expected: String(n),
        distractors: [parseInt(h[0], 16) * 10 + parseInt(h[1], 16), n + 16, n - 16, n + 1, parseInt(h[1] + h[0], 16)],
        explanation: `Hex digits are powers of 16 (A=10 … F=15). 0x${h} = ${parseInt(h[0], 16)} × 16 + ${parseInt(h[1], 16)} = ${n}.`,
      };
    },
  }),
  T({
    id: 'cs-dec-to-hex',
    difficulty: 'easy',
    topic: 'number-systems',
    max: 20,
    make(r) {
      const n = r.int(26, 255);
      const h = hex(n);
      return {
        prompt: `What is the decimal number ${n} in hexadecimal?`,
        verify: py(`print(format(${n}, 'X'))`),
        expected: h,
        distractors: [hex(n + 1), hex(n - 1), h[1] + h[0], hex(n + 16), String(n)],
        explanation: `${n} ÷ 16 = ${Math.floor(n / 16)} remainder ${n % 16}. Those digits are ${hex(Math.floor(n / 16))} and ${hex(n % 16)}, so ${n} = 0x${h}.`,
      };
    },
  }),
  T({
    id: 'cs-bits-needed',
    difficulty: 'easy',
    topic: 'computer-basics',
    max: 15,
    make(r) {
      const n = r.bool(0.5) ? 2 ** r.int(3, 16) - 1 : r.int(10, 5000);
      const bits = n.toString(2).length;
      return {
        prompt: `What is the fewest bits that can store every whole number from 0 to ${n}?`,
        verify: py(`print((${n}).bit_length())`),
        expected: String(bits),
        distractors: [bits + 1, bits - 1, Math.ceil(bits / 8) * 8, String(n).length],
        explanation: `k bits store 2^k values: 0 to 2^k − 1. 2^${bits - 1} − 1 = ${2 ** (bits - 1) - 1} is too small for ${n}, and 2^${bits} − 1 = ${2 ** bits - 1} is enough, so ${bits} bits.`,
      };
    },
  }),
  T({
    id: 'cs-storage-units',
    difficulty: 'easy',
    topic: 'computer-basics',
    max: 12,
    make(r) {
      const unit = r.pick([
        ['KB', 'bytes', 1024],
        ['MB', 'KB', 1024],
        ['GB', 'MB', 1024],
      ]);
      const k = r.int(2, 16);
      return {
        prompt: `Using 1 ${unit[0]} = 1024 ${unit[1]}, how many ${unit[1]} are in ${k} ${unit[0]}?`,
        verify: py(`print(${k} * 1024)`),
        expected: String(k * 1024),
        distractors: [k * 1000, k * 1024 * 8, k * 512, k * 100],
        explanation: `${k} × 1024 = ${k * 1024}. Memory sizes use powers of 2, so each step up (bytes → KB → MB → GB) is ×1024, not ×1000.`,
      };
    },
  }),
  T({
    id: 'cs-bitwise',
    difficulty: 'easy',
    topic: 'boolean-logic',
    max: 30,
    make(r) {
      const a = r.int(5, 31);
      const b = r.int(5, 31);
      if (a === b) return this.make(r);
      const op = r.pick([
        ['AND', '&', a & b],
        ['OR', '|', a | b],
        ['XOR', '^', a ^ b],
      ]);
      const others = [a & b, a | b, a ^ b, a + b].filter((x) => x !== op[2]);
      const w = Math.max(bin(a).length, bin(b).length);
      return {
        prompt: `What is ${a} ${op[0]} ${b}, applied bit by bit?`,
        verify: py(`print(${a} ${op[1]} ${b})`),
        expected: String(op[2]),
        distractors: others,
        explanation: `${a} = ${bin(a).padStart(w, '0')} and ${b} = ${bin(b).padStart(w, '0')}. ${
          { AND: 'AND keeps a 1 only where both have one', OR: 'OR keeps a 1 where either has one', XOR: 'XOR keeps a 1 where exactly one has one' }[op[0]]
        }: ${bin(op[2]).padStart(w, '0')} = ${op[2]}.`,
      };
    },
  }),
  T({
    id: 'cs-shift',
    difficulty: 'easy',
    topic: 'boolean-logic',
    max: 15,
    make(r) {
      const n = r.int(3, 40);
      const k = r.int(1, 3);
      const left = r.bool();
      const v = left ? n << k : n >> k;
      return {
        prompt: `What is ${n} ${left ? '<<' : '>>'} ${k} (a bit shift ${left ? 'left' : 'right'} by ${k})?`,
        verify: py(`print(${n} ${left ? '<<' : '>>'} ${k})`),
        expected: String(v),
        distractors: [left ? n >> k : n << k, left ? n * k : Math.floor(n / k), n + k, left ? v * 2 : v + 1],
        explanation: left
          ? `Shifting left by ${k} adds ${k} zero bit(s), which multiplies by 2^${k}: ${n} × ${2 ** k} = ${v}.`
          : `Shifting right by ${k} drops the last ${k} bit(s), which divides by 2^${k} and rounds down: ${n} ÷ ${2 ** k} → ${v}.`,
      };
    },
  }),
  T({
    id: 'cs-truth-count',
    difficulty: 'easy',
    topic: 'boolean-logic',
    max: 20,
    make(r) {
      const exprs = [
        ['(A AND B) OR C', '(a and b) or c'],
        ['A AND (B OR C)', 'a and (b or c)'],
        ['(A OR B) AND NOT C', '(a or b) and not c'],
        ['NOT A OR (B AND C)', '(not a) or (b and c)'],
        ['A XOR B', 'a != b'],
        ['(A XOR B) AND C', '(a != b) and c'],
        ['NOT (A AND B AND C)', 'not (a and b and c)'],
        ['A OR B OR C', 'a or b or c'],
        ['(A AND NOT B) OR (B AND NOT C)', '(a and not b) or (b and not c)'],
        ['NOT A AND NOT B', '(not a) and (not b)'],
        ['(A OR C) AND (B OR NOT C)', '(a or c) and (b or not c)'],
        ['A AND B AND C', 'a and b and c'],
      ];
      const [shown, pyExpr] = r.pick(exprs);
      const jsExpr = new Function('a', 'b', 'c', `return ${pyExpr.replace(/\band\b/g, '&&').replace(/\bor\b/g, '||').replace(/\bnot\b/g, '!')};`);
      let n = 0;
      for (const a of [false, true]) for (const b of [false, true]) for (const c of [false, true]) if (jsExpr(a, b, c)) n++;
      return {
        prompt: `A, B and C can each be true or false: 8 combinations. For how many of them is ${shown} true?`,
        verify: py(`from itertools import product\nprint(sum(1 for a, b, c in product([False, True], repeat=3) if ${pyExpr}))`),
        expected: String(n),
        distractors: [8 - n, n + 1, n - 1, n + 2, 4],
        explanation: `Write out the truth table (or reason it through): ${shown} is true in ${n} of the 8 rows and false in ${8 - n}.`,
      };
    },
  }),
  T({
    id: 'cs-ascii',
    difficulty: 'easy',
    topic: 'computer-basics',
    max: 12,
    make(r) {
      const upper = r.bool();
      const base = upper ? 65 : 97;
      const k = r.int(2, 20);
      const ch = String.fromCharCode(base + k);
      return {
        prompt: `In ASCII, '${upper ? 'A' : 'a'}' is ${base}. What is the code for '${ch}'?`,
        verify: py(`print(ord('${ch}'))`),
        expected: String(base + k),
        distractors: [base + k + 1, base + k - 1, upper ? 97 + k : 65 + k, base + k + 10],
        explanation: `Letters are consecutive in ASCII. '${ch}' is ${k} letter(s) after '${upper ? 'A' : 'a'}', so ${base} + ${k} = ${base + k}. Lowercase codes are 32 more than uppercase.`,
      };
    },
  }),
  T({
    id: 'cs-loop-count',
    difficulty: 'easy',
    topic: 'programming-basics',
    max: 20,
    make(r) {
      const start = r.int(0, 5);
      const step = r.pick([1, 2, 3, 5]);
      const end = start + r.int(6, 30);
      const strict = r.bool();
      let n = 0;
      for (let i = start; strict ? i < end : i <= end; i += step) n++;
      const op = strict ? '<' : '<=';
      return {
        prompt: 'How many times does the loop body run?',
        code: `count = 0\nfor (i = ${start}; i ${op} ${end}; i = i + ${step})\n    count = count + 1`,
        codeLabel: 'Pseudocode',
        verify: py(`print(len(range(${start}, ${end}${strict ? '' : ' + 1'}, ${step})))`),
        expected: String(n),
        distractors: [n + 1, n - 1, end - start, Math.floor((end - start) / step) + (strict ? 1 : 2)],
        explanation: `i takes the values ${start}, ${start + step}, … while i ${op} ${end}, stepping by ${step}. That is ${n} value(s), so the body runs ${n} time(s).`,
      };
    },
  }),
  T({
    id: 'cs-sql-filter-count',
    difficulty: 'easy',
    topic: 'sql',
    max: 25,
    make(r) {
      const rows = students(r);
      const cut = r.int(45, 80);
      const op = r.pick(['>', '>=', '<']);
      const test = { '>': (m) => m > cut, '>=': (m) => m >= cut, '<': (m) => m < cut }[op];
      const n = rows.filter(([, m]) => test(m)).length;
      const query = `SELECT COUNT(*) FROM students WHERE marks ${op} ${cut};`;
      return {
        prompt: 'What does this query return?',
        code: `${showTable('students', ['name', 'marks'], rows)}\n\n${query}`,
        codeLabel: 'SQL',
        verify: sqlProof([{ name: 'students', cols: ['name', 'marks'], types: ['TEXT', 'INTEGER'], rows }], query, 'flat'),
        expected: String(n),
        distractors: [rows.length - n, rows.length, n + 1, n - 1],
        explanation: `WHERE keeps only rows with marks ${op} ${cut}: ${rows
          .filter(([, m]) => test(m))
          .map(([nm]) => nm)
          .join(', ') || 'none'}. COUNT(*) counts them: ${n}.`,
      };
    },
  }),
  T({
    id: 'cs-sql-aggregate',
    difficulty: 'easy',
    topic: 'sql',
    max: 25,
    make(r) {
      const rows = students(r, r.int(4, 6));
      const marks = rows.map(([, m]) => m);
      const fn = r.pick(['MAX', 'MIN', 'SUM']);
      const value = { MAX: Math.max(...marks), MIN: Math.min(...marks), SUM: sum(marks) }[fn];
      const query = `SELECT ${fn}(marks) FROM students;`;
      return {
        prompt: 'What does this query return?',
        code: `${showTable('students', ['name', 'marks'], rows)}\n\n${query}`,
        codeLabel: 'SQL',
        verify: sqlProof([{ name: 'students', cols: ['name', 'marks'], types: ['TEXT', 'INTEGER'], rows }], query, 'flat'),
        expected: String(value),
        distractors: [Math.max(...marks), Math.min(...marks), sum(marks), rows.length, marks[0]].filter((x) => x !== value),
        explanation: `${fn} looks at every marks value (${marks.join(', ')}) and returns ${fn === 'SUM' ? 'their total' : fn === 'MAX' ? 'the largest' : 'the smallest'}: ${value}.`,
      };
    },
  }),
  T({
    id: 'cs-sql-order-limit',
    difficulty: 'easy',
    topic: 'sql',
    max: 20,
    make(r) {
      const rows = students(r);
      const desc = r.bool();
      const k = r.int(1, 2);
      const sorted = [...rows].sort((a, b) => (desc ? b[1] - a[1] : a[1] - b[1]));
      const picked = sorted.slice(0, k).map(([n]) => n);
      const query = `SELECT name FROM students ORDER BY marks ${desc ? 'DESC' : 'ASC'} LIMIT ${k};`;
      const flipped = [...sorted].reverse().slice(0, k).map(([n]) => n);
      return {
        prompt: 'What does this query return? (Several rows are shown separated by commas.)',
        code: `${showTable('students', ['name', 'marks'], rows)}\n\n${query}`,
        codeLabel: 'SQL',
        verify: sqlProof([{ name: 'students', cols: ['name', 'marks'], types: ['TEXT', 'INTEGER'], rows }], query, 'flat'),
        expected: picked.join(', '),
        distractors: [flipped.join(', '), sorted.slice(1, k + 1).map(([n]) => n).join(', '), rows.slice(0, k).map(([n]) => n).join(', '), sorted.slice(0, k + 1).map(([n]) => n).join(', ')],
        explanation: `ORDER BY marks ${desc ? 'DESC puts the highest' : 'ASC puts the lowest'} first, and LIMIT ${k} keeps the first ${k} row(s): ${picked.join(', ')}.`,
      };
    },
  }),

  // ===================================================================== MEDIUM
  T({
    id: 'cs-twos-complement-read',
    difficulty: 'medium',
    topic: 'number-systems',
    max: 20,
    make(r) {
      const v = r.int(-120, -2);
      const b = (v & 0xff).toString(2).padStart(8, '0');
      return {
        prompt: `In 8-bit two's complement, what value does ${b} represent?`,
        verify: py(`u = int('${b}', 2)\nprint(u - 256 if u >= 128 else u)`),
        expected: String(v),
        distractors: [v & 0xff, -(v & 0x7f), -v, v - 1],
        explanation: `The leading 1 means negative. As unsigned, ${b} = ${v & 0xff}; subtract 2⁸ = 256: ${v & 0xff} − 256 = ${v}.`,
      };
    },
  }),
  T({
    id: 'cs-twos-complement-write',
    difficulty: 'medium',
    topic: 'number-systems',
    max: 15,
    make(r) {
      const v = -r.int(2, 100);
      const b = (v & 0xff).toString(2).padStart(8, '0');
      const magnitude = (-v).toString(2).padStart(8, '0');
      const inverted = [...magnitude].map((c) => (c === '1' ? '0' : '1')).join('');
      return {
        prompt: `How is ${v} written in 8-bit two's complement?`,
        verify: py(`print(format(${v} & 0xFF, '08b'))`),
        expected: b,
        distractors: [inverted, `1${magnitude.slice(1)}`, magnitude, ((v + 1) & 0xff).toString(2).padStart(8, '0')],
        explanation: `Take ${-v} = ${magnitude}, flip every bit (${inverted}), then add 1: ${b}. The second option, flipping without adding 1, is one's complement.`,
      };
    },
  }),
  T({
    id: 'cs-hamming',
    difficulty: 'medium',
    topic: 'computer-basics',
    max: 15,
    make(r) {
      const len = r.int(7, 10);
      const a = Array.from({ length: len }, () => r.int(0, 1)).join('');
      const flips = r.distinctInts(r.int(1, 5), 0, len - 1);
      const b = [...a].map((c, i) => (flips.includes(i) ? (c === '1' ? '0' : '1') : c)).join('');
      const d = flips.length;
      return {
        prompt: `What is the Hamming distance between ${a} and ${b}?`,
        verify: py(`print(sum(x != y for x, y in zip('${a}', '${b}')))`),
        expected: String(d),
        distractors: [len - d, d + 1, d - 1, [...a].filter((c) => c === '1').length],
        explanation: `Hamming distance counts the positions where the bits differ. They differ at ${d} position(s). Error-detecting codes are built around this distance.`,
      };
    },
  }),
  T({
    id: 'cs-xor-swap-trace',
    difficulty: 'medium',
    topic: 'boolean-logic',
    max: 12,
    make(r) {
      const x = r.int(3, 30);
      const y = r.int(3, 30);
      if (x === y) return this.make(r);
      const ax = x ^ y;
      return {
        prompt: `x = ${x} and y = ${y}. After "x = x XOR y" and then "y = x XOR y", what is y?`,
        verify: py(`x, y = ${x}, ${y}\nx = x ^ y\ny = x ^ y\nprint(y)`),
        expected: String(x),
        distractors: [y, ax, x + y, Math.abs(x - y)].filter((v) => v !== x),
        explanation: `After the first step x holds ${x} XOR ${y} = ${ax}. Then y = (${x} XOR ${y}) XOR ${y} = ${x}, because XOR-ing the same value twice cancels out. This is the first half of the XOR swap.`,
      };
    },
  }),
  T({
    id: 'cs-sql-group-having',
    difficulty: 'medium',
    topic: 'sql',
    max: 25,
    make(r) {
      const rows = employees(r);
      const min = r.int(1, 2);
      const counts = {};
      for (const [, d] of rows) counts[d] = (counts[d] ?? 0) + 1;
      const n = Object.values(counts).filter((c) => c > min).length;
      const query = `SELECT dept, COUNT(*) FROM employees GROUP BY dept HAVING COUNT(*) > ${min};`;
      return {
        prompt: 'How many rows does this query return?',
        code: `${showTable('employees', ['name', 'dept', 'salary'], rows)}\n\n${query}`,
        codeLabel: 'SQL',
        verify: sqlProof([{ name: 'employees', cols: ['name', 'dept', 'salary'], types: ['TEXT', 'TEXT', 'INTEGER'], rows }], query, 'count'),
        expected: String(n),
        distractors: [Object.keys(counts).length, rows.length, n + 1, Math.max(0, n - 1), Object.values(counts).filter((c) => c >= min).length],
        explanation: `GROUP BY makes one row per department: ${Object.entries(counts)
          .map(([d, c]) => `${d} (${c})`)
          .join(', ')}. HAVING then keeps groups with more than ${min} employee(s): ${n} row(s).`,
      };
    },
  }),
  T({
    id: 'cs-sql-avg',
    difficulty: 'medium',
    topic: 'sql',
    max: 15,
    make(r) {
      const rows = students(r, 4);
      const marks = rows.map(([, m]) => m);
      const avg = sum(marks) / 4; // a multiple of 0.25: exact in binary, so Python prints it exactly
      const query = 'SELECT AVG(marks) FROM students;';
      return {
        prompt: 'What does this query return?',
        code: `${showTable('students', ['name', 'marks'], rows)}\n\n${query}`,
        codeLabel: 'SQL',
        verify: sqlProof([{ name: 'students', cols: ['name', 'marks'], types: ['TEXT', 'INTEGER'], rows }], query, 'flat'),
        expected: pyFloat(avg),
        distractors: [String(Math.floor(avg)), String(sum(marks)), pyFloat((Math.max(...marks) + Math.min(...marks)) / 2), pyFloat(avg + 1)],
        explanation: `AVG adds the values and divides by how many there are: (${marks.join(' + ')}) / 4 = ${pyFloat(avg)}. SQLite's AVG always returns a real number.`,
      };
    },
  }),
  T({
    id: 'cs-sql-join-count',
    difficulty: 'medium',
    topic: 'sql',
    max: 20,
    make(r) {
      const people = r.sample(NAMES, r.int(4, 5)).map((n, i) => [i + 1, n]);
      const orders = Array.from({ length: r.int(3, 6) }, (_, i) => [100 + i, r.int(1, people.length + 1), r.int(2, 40) * 10]);
      const left = r.bool();
      const matched = orders.filter(([, c]) => c <= people.length).length;
      const unmatchedPeople = people.filter(([id]) => !orders.some(([, c]) => c === id)).length;
      const n = left ? matched + unmatchedPeople : matched;
      const query = left
        ? 'SELECT c.name, o.id FROM customers c LEFT JOIN orders o ON o.customer_id = c.id;'
        : 'SELECT c.name, o.id FROM customers c JOIN orders o ON o.customer_id = c.id;';
      return {
        prompt: 'How many rows does this query return?',
        code: `${showTable('customers', ['id', 'name'], people)}\n${showTable('orders', ['id', 'customer_id', 'amount'], orders)}\n\n${query}`,
        codeLabel: 'SQL',
        verify: sqlProof(
          [
            { name: 'customers', cols: ['id', 'name'], types: ['INTEGER', 'TEXT'], rows: people },
            { name: 'orders', cols: ['id', 'customer_id', 'amount'], types: ['INTEGER', 'INTEGER', 'INTEGER'], rows: orders },
          ],
          query,
          'count',
        ),
        expected: String(n),
        distractors: [left ? matched : matched + unmatchedPeople, people.length, orders.length, people.length * orders.length, n + 1],
        explanation: left
          ? `An inner join gives one row per order that has a customer (${matched}). LEFT JOIN also keeps each customer with no order, with NULLs (${unmatchedPeople} more): ${n}.`
          : `An inner join keeps only matching pairs: one row per order whose customer_id exists in customers. That is ${n}. Orders pointing at a missing customer are dropped.`,
      };
    },
  }),
  T({
    id: 'cs-fcfs-wait',
    difficulty: 'medium',
    topic: 'scheduling',
    max: 20,
    make(r) {
      const n = r.int(3, 4);
      const bursts = Array.from({ length: n }, () => r.int(1, 12));
      const avg = sum(waits(bursts)) / n;
      const sjf = sum(waits([...bursts].sort((a, b) => a - b))) / n;
      const tat = (sum(waits(bursts)) + sum(bursts)) / n;
      const names = bursts.map((_, i) => `P${i + 1}`);
      return {
        prompt: `Processes ${names.join(', ')} arrive at time 0 in that order with CPU bursts ${bursts.join(', ')}. Under FCFS, what is the average waiting time? (2 decimal places)`,
        verify: py(`b = [${bursts.join(', ')}]\nw, t = [], 0\nfor x in b:\n    w.append(t); t += x\n${pyF2(`sum(w) / len(b)`)}`),
        expected: f2(avg),
        distractors: [f2(sjf), f2(tat), f2(sum(bursts) / n), f2(avg + 1)],
        explanation: `FCFS runs them in arrival order. Waiting times: ${waits(bursts).join(', ')} (each waits for everyone before it). Average: ${sum(waits(bursts))} / ${n} = ${f2(avg)}.`,
      };
    },
  }),
  T({
    id: 'cs-subnet-hosts',
    difficulty: 'medium',
    topic: 'subnetting',
    max: 11,
    make(r) {
      const p = r.int(20, 30);
      const hosts = 2 ** (32 - p) - 2;
      return {
        prompt: `How many usable host addresses does a /${p} IPv4 network have?`,
        verify: py(`import ipaddress\nprint(ipaddress.ip_network('10.0.0.0/${p}').num_addresses - 2)`),
        expected: String(hosts),
        distractors: [hosts + 2, hosts / 2 - 1, 2 ** (p - 20), 32 - p],
        explanation: `/${p} leaves ${32 - p} host bits: 2^${32 - p} = ${hosts + 2} addresses. The first (network) and last (broadcast) can't be given to hosts, so ${hosts}.`,
      };
    },
  }),
  T({
    id: 'cs-page-number',
    difficulty: 'medium',
    topic: 'os-advanced',
    max: 20,
    make(r) {
      const kb = r.pick([1, 2, 4, 8]);
      const size = kb * 1024;
      const page = r.int(1, 40);
      const offset = r.int(1, size - 1);
      const addr = page * size + offset;
      return {
        prompt: `With ${kb} KB pages, which page number holds virtual address ${addr}?`,
        verify: py(`print(${addr} // ${size})`),
        expected: String(page),
        distractors: [offset, page + 1, Math.floor(addr / 1000), page - 1],
        explanation: `Page number = address ÷ page size, rounded down: ${addr} ÷ ${size} = ${page} (offset ${offset} inside the page).`,
      };
    },
  }),
  T({
    id: 'cs-fifo-faults',
    difficulty: 'medium',
    topic: 'os-advanced',
    max: 25,
    make(r) {
      const refs = Array.from({ length: r.int(9, 12) }, () => r.int(1, 5));
      const frames = r.int(3, 4);
      const f = fifoFaults(refs, frames);
      return {
        prompt: `With ${frames} empty frames and FIFO replacement, how many page faults does this reference string cause? ${refs.join(' ')}`,
        verify: py(`${PY_PAGING}print(fifo([${refs.join(', ')}], ${frames}))`),
        expected: String(f),
        distractors: [lruFaults(refs, frames), optimalFaults(refs, frames), new Set(refs).size, f + 1, f - 1],
        explanation: `FIFO evicts the page that has been in memory longest. Every first use of a page is a fault (${new Set(refs).size} distinct pages), plus faults for pages evicted and needed again: ${f} in total.`,
      };
    },
  }),
  T({
    id: 'cs-cpu-time',
    difficulty: 'medium',
    topic: 'architecture',
    max: 15,
    make(r) {
      const millions = r.int(2, 20) * 10;
      const cpi = r.pick([1, 2, 3, 4]);
      const ghz = r.pick([1, 2, 4]);
      const ms = (millions * cpi) / ghz; // (M·10^6 · CPI) / (GHz·10^9) s = M·CPI/GHz ms
      return {
        prompt: `A program runs ${millions} million instructions at an average CPI of ${cpi} on a ${ghz} GHz CPU. How many milliseconds does it take?`,
        verify: py(`s = ${millions}e6 * ${cpi} / (${ghz}e9)\nprint(f"{s * 1000:g}")`),
        expected: `${+ms.toFixed(6)}`,
        distractors: [`${+((millions * ghz) / cpi).toFixed(6)}`, `${+(millions / ghz).toFixed(6)}`, `${+(ms * 1000).toFixed(6)}`, `${+(millions * cpi).toFixed(6)}`].filter((x) => x !== `${+ms.toFixed(6)}`),
        explanation: `CPU time = instructions × CPI ÷ clock rate = ${millions}×10⁶ × ${cpi} ÷ ${ghz}×10⁹ s = ${+ms.toFixed(6)} ms.`,
      };
    },
  }),

  // ======================================================================= HARD
  T({
    id: 'cs-lru-faults',
    difficulty: 'hard',
    topic: 'os-advanced',
    max: 25,
    make(r) {
      const refs = Array.from({ length: r.int(10, 13) }, () => r.int(1, 6));
      const frames = r.int(3, 4);
      const f = lruFaults(refs, frames);
      return {
        prompt: `With ${frames} empty frames and LRU replacement, how many page faults does this reference string cause? ${refs.join(' ')}`,
        verify: py(`${PY_PAGING}print(lru([${refs.join(', ')}], ${frames}))`),
        expected: String(f),
        distractors: [fifoFaults(refs, frames), optimalFaults(refs, frames), f + 1, f - 1, new Set(refs).size],
        explanation: `LRU evicts the page unused for the longest time. Tracing the string with ${frames} frames gives ${f} faults (FIFO would give ${fifoFaults(refs, frames)}, optimal ${optimalFaults(refs, frames)}).`,
      };
    },
  }),
  T({
    id: 'cs-optimal-faults',
    difficulty: 'hard',
    topic: 'os-advanced',
    max: 15,
    make(r) {
      const refs = Array.from({ length: r.int(10, 12) }, () => r.int(1, 6));
      const frames = 3;
      const f = optimalFaults(refs, frames);
      return {
        prompt: `With 3 empty frames and optimal (Belady's) replacement, how many page faults does this reference string cause? ${refs.join(' ')}`,
        verify: py(`${PY_PAGING}print(opt([${refs.join(', ')}], 3))`),
        expected: String(f),
        distractors: [lruFaults(refs, frames), fifoFaults(refs, frames), f + 1, f - 1, new Set(refs).size],
        explanation: `Optimal evicts the page whose next use is furthest away (or never). It gives the fewest possible faults: ${f} here, against LRU ${lruFaults(refs, frames)} and FIFO ${fifoFaults(refs, frames)}.`,
      };
    },
  }),
  T({
    id: 'cs-sjf-wait',
    difficulty: 'hard',
    topic: 'scheduling',
    max: 20,
    make(r) {
      const bursts = r.distinctInts(r.int(4, 5), 1, 15);
      const n = bursts.length;
      const sorted = [...bursts].sort((a, b) => a - b);
      const avg = sum(waits(sorted)) / n;
      const fcfs = sum(waits(bursts)) / n;
      return {
        prompt: `Processes P1–P${n} all arrive at time 0 with CPU bursts ${bursts.join(', ')}. Under non-preemptive SJF, what is the average waiting time? (2 decimal places)`,
        verify: py(`b = sorted([${bursts.join(', ')}])\nw, t = [], 0\nfor x in b:\n    w.append(t); t += x\n${pyF2(`sum(w) / len(b)`)}`),
        expected: f2(avg),
        distractors: [f2(fcfs), f2((sum(waits(sorted)) + sum(bursts)) / n), f2(avg + 0.5), f2(sum(bursts) / n)].filter((x) => x !== f2(avg)),
        explanation: `SJF runs the shortest job first: ${sorted.join(', ')}. Waiting times ${waits(sorted).join(', ')} sum to ${sum(waits(sorted))}; ÷ ${n} = ${f2(avg)}. SJF gives the minimum average wait when all arrive together.`,
      };
    },
  }),
  T({
    id: 'cs-rr-completion',
    difficulty: 'hard',
    topic: 'scheduling',
    max: 20,
    make(r) {
      const bursts = Array.from({ length: r.int(3, 4) }, () => r.int(2, 10));
      const q = r.int(2, 4);
      const done = roundRobinCompletion(bursts, q);
      const who = r.int(0, bursts.length - 1);
      return {
        prompt: `Round robin, quantum ${q}. P1–P${bursts.length} arrive at time 0 in order with bursts ${bursts.join(', ')}. At what time does P${who + 1} finish?`,
        verify: py(`${PY_RR}print(rr([${bursts.join(', ')}], ${q})[${who}])`),
        expected: String(done[who]),
        distractors: [sum(bursts.slice(0, who + 1)), done[who] + q, done[who] - 1, sum(bursts), ...done.filter((_, i) => i !== who)],
        explanation: `Each process runs at most ${q} units, then goes to the back of the queue. Tracing the queue, P${who + 1} finishes at ${done[who]} (all finish at ${done.join(', ')}).`,
      };
    },
  }),
  T({
    id: 'cs-network-address',
    difficulty: 'hard',
    topic: 'subnetting',
    max: 25,
    make(r) {
      const p = r.int(22, 29);
      const addr = [r.pick([10, 172, 192]), r.int(0, 255), r.int(0, 255), r.int(1, 254)];
      const mask = maskOf(p);
      const net = addr.map((o, i) => o & mask[i]);
      const bcast = addr.map((o, i) => (o & mask[i]) | (~mask[i] & 0xff));
      const askBroadcast = r.bool();
      const answer = ip(askBroadcast ? bcast : net);
      return {
        prompt: `What is the ${askBroadcast ? 'broadcast' : 'network'} address of ${ip(addr)}/${p}?`,
        verify: py(`import ipaddress\nn = ipaddress.ip_network('${ip(addr)}/${p}', strict=False)\nprint(n.${askBroadcast ? 'broadcast_address' : 'network_address'})`),
        expected: answer,
        distractors: [ip(askBroadcast ? net : bcast), ip(addr), ip(mask), ip([...addr.slice(0, 3), 0])],
        explanation: `/${p} means mask ${ip(mask)}. AND the address with the mask for the network address (${ip(net)}); set all host bits to 1 for the broadcast address (${ip(bcast)}).`,
      };
    },
  }),
  T({
    id: 'cs-amat',
    difficulty: 'hard',
    topic: 'architecture',
    max: 15,
    make(r) {
      const hit = r.int(1, 4);
      const miss = r.pick([2, 4, 5, 10, 20]);
      const penalty = r.pick([50, 80, 100, 120, 200]);
      const amat = hit + (miss / 100) * penalty;
      return {
        prompt: `A cache has a ${hit} ns hit time, a ${miss}% miss rate and a ${penalty} ns miss penalty. What is the average memory access time in ns?`,
        verify: py(`print(f"{${hit} + ${miss} / 100 * ${penalty}:g}")`),
        expected: `${+amat.toFixed(6)}`,
        distractors: [`${+((miss / 100) * penalty).toFixed(6)}`, `${hit + penalty}`, `${+(hit * (1 - miss / 100) + (miss / 100) * penalty).toFixed(6)}`, `${+(amat + hit).toFixed(6)}`].filter((x) => x !== `${+amat.toFixed(6)}`),
        explanation: `AMAT = hit time + miss rate × miss penalty = ${hit} + ${miss / 100} × ${penalty} = ${+amat.toFixed(6)} ns. Every access pays the hit time; misses pay the penalty on top.`,
      };
    },
  }),
  T({
    id: 'cs-amdahl',
    difficulty: 'hard',
    topic: 'architecture',
    max: 15,
    make(r) {
      const p = r.pick([50, 60, 75, 80, 90, 95]);
      const n = r.pick([2, 4, 8, 16]);
      const s = 1 / (1 - p / 100 + p / 100 / n);
      return {
        prompt: `${p}% of a program can run in parallel. By Amdahl's law, what is the speedup on ${n} cores? (2 decimal places)`,
        verify: py(pyF2(`1 / ((1 - ${p} / 100) + ${p} / 100 / ${n})`)),
        expected: f2(s),
        distractors: [f2(n), f2((n * p) / 100), f2(1 / (1 - p / 100)), f2(s + 0.5)].filter((x) => x !== f2(s)),
        explanation: `Speedup = 1 / ((1 − P) + P/N) = 1 / (${1 - p / 100} + ${p / 100}/${n}) = ${f2(s)}. The serial ${100 - p}% caps it: even infinite cores give at most ${f2(1 / (1 - p / 100))}×.`,
      };
    },
  }),
  T({
    id: 'cs-sql-subquery',
    difficulty: 'hard',
    topic: 'dbms-advanced',
    max: 25,
    make(r) {
      const rows = employees(r);
      const avg = sum(rows.map(([, , s]) => s)) / rows.length;
      const above = rows.filter(([, , s]) => s > avg).length;
      const byDept = r.bool();
      if (byDept) {
        const depts = [...new Set(rows.map(([, d]) => d))];
        const result = rows.filter(([, d, s]) => {
          const ds = rows.filter(([, d2]) => d2 === d).map(([, , x]) => x);
          return s > sum(ds) / ds.length;
        }).length;
        const query = 'SELECT name FROM employees e\nWHERE salary > (SELECT AVG(salary) FROM employees WHERE dept = e.dept);';
        return {
          prompt: 'How many rows does this query return?',
          code: `${showTable('employees', ['name', 'dept', 'salary'], rows)}\n\n${query}`,
          codeLabel: 'SQL',
          topic: 'dbms-advanced',
          verify: sqlProof([{ name: 'employees', cols: ['name', 'dept', 'salary'], types: ['TEXT', 'TEXT', 'INTEGER'], rows }], query, 'count'),
          expected: String(result),
          distractors: [above, depts.length, rows.length - result, result + 1],
          explanation: `A correlated subquery is re-run for each row: each employee is compared with the average of their own department. ${result} earn more than their department's average.`,
        };
      }
      const query = 'SELECT name FROM employees\nWHERE salary > (SELECT AVG(salary) FROM employees);';
      return {
        prompt: 'How many rows does this query return?',
        code: `${showTable('employees', ['name', 'dept', 'salary'], rows)}\n\n${query}`,
        codeLabel: 'SQL',
        verify: sqlProof([{ name: 'employees', cols: ['name', 'dept', 'salary'], types: ['TEXT', 'TEXT', 'INTEGER'], rows }], query, 'count'),
        expected: String(above),
        distractors: [rows.length - above, rows.length, above + 1, Math.max(0, above - 1)],
        explanation: `The subquery runs once: the average salary is ${+avg.toFixed(2)}. ${above} employee(s) earn more than that.`,
      };
    },
  }),
  T({
    id: 'cs-sql-distinct-null',
    difficulty: 'hard',
    topic: 'dbms-advanced',
    max: 15,
    make(r) {
      const people = r.sample(NAMES, r.int(5, 7));
      const cities = ['Pune', 'Delhi', 'Agra'];
      const rows = people.map((n) => [n, r.bool(0.25) ? null : r.pick(cities)]);
      const kind = r.pick(['distinct', 'count-col', 'count-star']);
      const nonNull = rows.filter(([, c]) => c !== null);
      const answers = {
        distinct: new Set(rows.map(([, c]) => c)).size,
        'count-col': nonNull.length,
        'count-star': rows.length,
      };
      const query = { distinct: 'SELECT DISTINCT city FROM users;', 'count-col': 'SELECT COUNT(city) FROM users;', 'count-star': 'SELECT COUNT(*) FROM users;' }[kind];
      const value = answers[kind];
      const shown = rows.map(([n, c]) => [n, c ?? 'NULL']);
      return {
        prompt: kind === 'distinct' ? 'How many rows does this query return?' : 'What does this query return?',
        code: `${showTable('users', ['name', 'city'], shown)}\n\n${query}`,
        codeLabel: 'SQL',
        verify: sqlProof([{ name: 'users', cols: ['name', 'city'], types: ['TEXT', 'TEXT'], rows }], query, kind === 'distinct' ? 'count' : 'flat'),
        expected: String(value),
        distractors: [...Object.values(answers), new Set(nonNull.map(([, c]) => c)).size, value + 1].filter((x) => x !== value),
        explanation: {
          distinct: `DISTINCT keeps one row per different value, and NULL counts as one value here: ${value} row(s).`,
          'count-col': `COUNT(column) skips NULLs: ${value} of the ${rows.length} rows have a city.`,
          'count-star': `COUNT(*) counts rows, NULLs included: ${value}.`,
        }[kind],
      };
    },
  }),
];

// One quota per difficulty for this group (the 500 / 300 / 200 split of an
// arena's 1,000 comes from these plus the hand-written concepts).
export const CORE_CS_QUOTA = Object.freeze({ easy: 240, medium: 150, hard: 100 });
