// DSA arena: Python output-prediction templates. Each make(r) returns the code,
// the template's model of its output, plausible wrong answers and the "why".
import { pyList } from '../lib.js';

const T = (o) => ({ arena: 'dsa', language: 'python', ...o });

const WORDS = ['python', 'binary', 'pointer', 'stack', 'vector', 'kernel', 'socket', 'buffer', 'router', 'compiler', 'iterate', 'recursion', 'matrix', 'pattern', 'integer'];
const REPEAT_WORDS = ['banana', 'mississippi', 'balloon', 'committee', 'bookkeeper', 'abracadabra', 'letter', 'success', 'engineering', 'programming', 'assessment', 'coffee', 'referee', 'parallel'];
const range = (a, b, s = 1) => {
  const out = [];
  for (let i = a; s > 0 ? i < b : i > b; i += s) out.push(i);
  return out;
};
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

export const pythonDsa = [
  // ------------------------------------------------------------------ easy
  T({
    id: 'py-slice',
    difficulty: 'easy',
    topic: 'slicing',
    make(r) {
      const a = r.distinctInts(6, 1, 30);
      const i = r.int(0, 3);
      const j = r.int(i + 2, 6);
      const res = pyList(a.slice(i, j));
      return {
        code: `a = ${pyList(a)}\nprint(a[${i}:${j}])`,
        expected: res,
        distractors: [pyList(a.slice(i, j + 1)), pyList(a.slice(i + 1, j + 1)), pyList(a.slice(i + 1, j)), pyList(a.slice(Math.max(0, i - 1), j))],
        explanation: `a[${i}:${j}] starts at index ${i} and stops just before index ${j}, so it takes ${j - i} elements: ${res}.`,
      };
    },
  }),
  T({
    id: 'py-range-sum',
    difficulty: 'easy',
    topic: 'loops',
    make(r) {
      const a = r.int(0, 5);
      const b = a + r.int(3, 7);
      const vals = range(a, b);
      const total = sum(vals);
      return {
        code: `total = 0\nfor i in range(${a}, ${b}):\n    total += i\nprint(total)`,
        expected: String(total),
        distractors: [total + b, total - a, total - (b - 1), total + b + 1],
        explanation: `range(${a}, ${b}) gives ${vals.join(', ')}. It stops before ${b}, and those numbers add up to ${total}.`,
      };
    },
  }),
  T({
    id: 'py-alias',
    difficulty: 'easy',
    topic: 'references',
    make(r) {
      const n = r.int(2, 5);
      const a = r.distinctInts(n, 1, 9);
      const how = r.pick(['b = a', 'b = a[:]', 'b = list(a)', 'b = a.copy()']);
      const k = r.int(1, 2);
      const appends = r.distinctInts(k, 10, 99).map((v) => `b.append(${v})`);
      const aliased = how === 'b = a';
      const answer = aliased ? n + k : n;
      return {
        code: `a = ${pyList(a)}\n${how}\n${appends.join('\n')}\nprint(len(a))`,
        expected: String(answer),
        distractors: [aliased ? n : n + k, answer + 1, n + k + 1, answer - 1],
        explanation: aliased
          ? `b = a does not copy the list. It gives the same list a second name, so appending through b also changes a, and len(a) is ${answer}.`
          : `${how.slice(4)} makes a new list, so appending to b leaves a with its original ${n} elements.`,
      };
    },
  }),
  T({
    id: 'py-find',
    difficulty: 'easy',
    topic: 'strings',
    make(r) {
      const w = r.pick(WORDS);
      const absent = 'qxzjvw'.split('').filter((ch) => !w.includes(ch));
      const c = r.bool(0.8) ? r.pick([...w]) : r.pick(absent);
      const idx = w.indexOf(c);
      return {
        code: `s = "${w}"\nprint(s.find("${c}"))`,
        expected: String(idx),
        distractors: idx === -1 ? ['None', 'ValueError', '0', String(w.length)] : [w.lastIndexOf(c), idx + 1, '-1', 'None'],
        explanation:
          idx === -1
            ? `"${c}" does not appear in "${w}", so find returns -1. (s.index() would raise ValueError instead.)`
            : `find returns the index of the first "${c}", counting from 0. In "${w}" that is index ${idx}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- medium
  T({
    id: 'py-slice-step',
    difficulty: 'medium',
    topic: 'slicing',
    make(r) {
      const w = r.pick(WORDS.filter((x) => x.length >= 6));
      const k = r.int(2, 3);
      if (r.bool()) {
        const i = r.int(0, 2);
        const idx = range(i, w.length, k);
        const res = idx.map((j) => w[j]).join('');
        const alt = (start, step) => range(start, w.length, step).map((j) => w[j]).join('');
        return {
          code: `s = "${w}"\nprint(s[${i}::${k}])`,
          expected: res,
          distractors: [alt(i + 1, k), alt(i, k + 1), alt(0, k), [...res].reverse().join('')],
          explanation: `s[${i}::${k}] starts at index ${i} and takes every ${k}th character: indices ${idx.join(', ')} give "${res}".`,
        };
      }
      const idx = range(w.length - 1, -1, -k);
      const res = idx.map((j) => w[j]).join('');
      return {
        code: `s = "${w}"\nprint(s[::-${k}])`,
        expected: res,
        distractors: [[...w].reverse().join(''), range(0, w.length, k).map((j) => w[j]).join(''), range(w.length - 2, -1, -k).map((j) => w[j]).join('')],
        explanation: `A negative step walks backwards from the last character, ${k} at a time: indices ${idx.join(', ')} give "${res}".`,
      };
    },
  }),
  T({
    id: 'py-floordiv',
    difficulty: 'medium',
    topic: 'operators',
    make(r) {
      const y = r.int(2, 7);
      let x;
      do x = r.bool(0.7) ? r.int(-30, -1) : r.int(1, 30);
      while (x % y === 0);
      const q = Math.floor(x / y);
      const m = x - y * q;
      const tq = Math.trunc(x / y);
      return {
        code: `print(${x} // ${y}, ${x} % ${y})`,
        expected: `${q} ${m}`,
        distractors: [`${tq} ${x % y}`, `${q} ${x % y}`, `${tq} ${m}`, `${q + 1} ${m}`, `${q} ${-m}`],
        explanation:
          `// rounds down, towards negative infinity: ${x} / ${y} ≈ ${(x / y).toFixed(2)}, so ${x} // ${y} = ${q}. ` +
          `% follows from x == y * (x // y) + x % y, so ${x} − ${y}×(${q}) = ${m}.` +
          (x < 0 ? ' C, Java and JavaScript truncate towards zero instead, which is why they give a different answer.' : ''),
      };
    },
  }),
  T({
    id: 'py-count-dict',
    difficulty: 'medium',
    topic: 'hashing',
    make(r) {
      const w = r.pick(REPEAT_WORDS);
      const letters = [...new Set(w)];
      const loop = `counts = {}\nfor ch in "${w}":\n    counts[ch] = counts.get(ch, 0) + 1\n`;
      if (r.bool(0.6)) {
        const c = r.pick(letters);
        const n = [...w].filter((x) => x === c).length;
        return {
          code: `${loop}print(counts["${c}"])`,
          expected: String(n),
          distractors: [n + 1, n - 1 || n + 2, letters.length, w.length],
          explanation: `get(ch, 0) returns 0 the first time a letter appears, so each letter's count rises once per occurrence. "${c}" appears ${n} time${n === 1 ? '' : 's'} in "${w}".`,
        };
      }
      return {
        code: `${loop}print(len(counts))`,
        expected: String(letters.length),
        distractors: [w.length, letters.length + 1, letters.length - 1, w.length - letters.length],
        explanation: `The dictionary gets one key per distinct letter (${letters.join(', ')}), which makes ${letters.length} keys. A repeated letter only raises its count.`,
      };
    },
  }),
  T({
    id: 'py-stack-queue',
    difficulty: 'medium',
    topic: 'stack',
    make(r) {
      const queue = r.bool();
      const items = [];
      const lines = [];
      const vals = r.distinctInts(6, 1, 50);
      let vi = 0;
      for (let step = 0; step < 6; step++) {
        const canPop = items.length >= 2 || (items.length === 1 && step < 5 && step > 1);
        if (step >= 2 && canPop && r.bool(0.4)) {
          if (queue) items.shift();
          else items.pop();
          lines.push(queue ? 'q.popleft()' : 'st.pop()');
        } else {
          const v = vals[vi++];
          items.push(v);
          lines.push(queue ? `q.append(${v})` : `st.append(${v})`);
        }
      }
      if (!items.length) {
        const v = vals[vi++];
        items.push(v);
        lines.push(queue ? `q.append(${v})` : `st.append(${v})`);
      }
      const n = items.length;
      const head = queue ? items[0] : items[n - 1];
      const other = queue ? items[n - 1] : items[0];
      return {
        topic: queue ? 'queue' : 'stack',
        code: queue
          ? `from collections import deque\nq = deque()\n${lines.join('\n')}\nprint(q[0], len(q))`
          : `st = []\n${lines.join('\n')}\nprint(st[-1], len(st))`,
        expected: `${head} ${n}`,
        distractors: [`${other} ${n}`, `${head} ${n + 1}`, `${other} ${n + 1}`, `${head} ${n - 1}`],
        explanation: queue
          ? `deque.popleft() removes from the front (first in, first out). Afterwards the queue holds ${pyList(items)}, so the front is ${head} and the length is ${n}.`
          : `A list used as a stack pops from the end (last in, first out). Afterwards it holds ${pyList(items)}, so the top is ${head} and the length is ${n}.`,
      };
    },
  }),
  T({
    id: 'py-recursion',
    difficulty: 'medium',
    topic: 'recursion',
    make(r) {
      const b = r.int(0, 1);
      const base = r.int(1, 3);
      const form = r.pick([
        { expr: 'n + f(n - 1)', step: (n, prev) => n + prev },
        { expr: '2 * f(n - 1)', step: (n, prev) => 2 * prev },
        { expr: 'f(n - 1) + 3', step: (n, prev) => prev + 3 },
        { expr: 'n * f(n - 1)', step: (n, prev) => n * prev },
      ]);
      const k = b + r.int(2, 5);
      const f = (n) => (n <= b ? base : form.step(n, f(n - 1)));
      const trace = range(b, k + 1).map((n) => `f(${n}) = ${f(n)}`);
      return {
        code: `def f(n):\n    if n <= ${b}:\n        return ${base}\n    return ${form.expr}\n\nprint(f(${k}))`,
        expected: String(f(k)),
        distractors: [f(k - 1), f(k + 1), f(k) + base, f(k) - 1],
        explanation: `Work up from the base case: ${trace.join(', ')}.`,
      };
    },
  }),
  T({
    id: 'py-range-step',
    difficulty: 'medium',
    topic: 'loops',
    make(r) {
      const s = r.pick([2, 3, -2, -3]);
      const a = s > 0 ? r.int(0, 5) : r.int(8, 15);
      const b = a + s * r.int(2, 4) + (s > 0 ? r.int(0, s - 1) : -r.int(0, -s - 1));
      const vals = range(a, b, s);
      return {
        code: `out = []\nfor i in range(${a}, ${b}, ${s}):\n    out.append(i)\nprint(out)`,
        expected: pyList(vals),
        distractors: [pyList(range(a, b + Math.sign(s), s)), pyList(range(a + s, b, s)), pyList([...vals].reverse()), pyList(range(a, b + s, s))],
        explanation: `range(${a}, ${b}, ${s}) starts at ${a} and adds ${s} each step, stopping before it reaches ${b}: ${pyList(vals)}.`,
      };
    },
  }),

  // ------------------------------------------------------------------ hard
  T({
    id: 'py-fib',
    difficulty: 'hard',
    topic: 'recursion',
    make(r) {
      const classic = r.bool();
      const k = r.int(5, 12);
      const f = (n) => (n < 2 ? (classic ? n : 1) : f(n - 1) + f(n - 2));
      const g = (n) => (n < 2 ? (classic ? 1 : n) : g(n - 1) + g(n - 2));
      const seq = range(0, k + 1).map(f);
      return {
        code: `def f(n):\n    if n < 2:\n        return ${classic ? 'n' : '1'}\n    return f(n - 1) + f(n - 2)\n\nprint(f(${k}))`,
        expected: String(f(k)),
        distractors: [f(k - 1), f(k + 1), g(k), f(k) + 1],
        explanation: `f(0) = ${f(0)} and f(1) = ${f(1)}, and every later value is the sum of the two before it: ${seq.join(', ')}. So f(${k}) = ${f(k)}.`,
      };
    },
  }),
  T({
    id: 'py-fib-calls',
    difficulty: 'hard',
    topic: 'recursion',
    make(r) {
      const k = r.int(3, 9);
      const calls = (n) => (n < 2 ? 1 : 1 + calls(n - 1) + calls(n - 2));
      const fib = (n) => (n < 2 ? n : fib(n - 1) + fib(n - 2));
      const seq = range(0, k + 1).map(calls);
      return {
        code: `calls = 0\n\ndef f(n):\n    global calls\n    calls += 1\n    if n < 2:\n        return n\n    return f(n - 1) + f(n - 2)\n\nf(${k})\nprint(calls)`,
        expected: String(calls(k)),
        distractors: [k + 1, fib(k), 2 ** k, calls(k - 1), 2 * k - 1],
        explanation: `Every f(n) with n ≥ 2 makes two more calls, so calls(n) = 1 + calls(n − 1) + calls(n − 2), with calls(0) = calls(1) = 1. That gives ${seq.join(', ')}, so f(${k}) makes ${calls(k)} calls. This exponential blow-up is why memoisation helps.`,
      };
    },
  }),
  T({
    id: 'py-nested-loops',
    difficulty: 'hard',
    topic: 'complexity',
    make(r) {
      const n = r.int(3, 9);
      const inner = r.pick([
        { code: 'range(n)', count: () => n },
        { code: 'range(i)', count: (i) => i },
        { code: 'range(i, n)', count: (i) => n - i },
        { code: 'range(i + 1, n)', count: (i) => n - i - 1 },
      ]);
      const start = r.pick([0, 1]);
      const per = range(start, n).map((i) => inner.count(i));
      const total = sum(per);
      return {
        code: `n = ${n}\ncount = 0\nfor i in range(${start ? '1, ' : ''}n):\n    for j in ${inner.code}:\n        count += 1\nprint(count)`,
        expected: String(total),
        distractors: [n * n, (n * (n - 1)) / 2, (n * (n + 1)) / 2, (n - 1) * (n - 1), total + n],
        explanation: `For i = ${start}…${n - 1} the inner loop runs ${per.join(' + ')} times, ${total} in total.${inner.code === 'range(n)' ? '' : ' Triangular loops like this are still O(n²): about half of n × n.'}`,
      };
    },
  }),
  T({
    id: 'py-binary-search',
    difficulty: 'hard',
    topic: 'searching',
    make(r) {
      const n = r.int(7, 15);
      const a = r.distinctInts(n, 1, 60).sort((x, y) => x - y);
      const present = r.bool(0.7);
      let t;
      if (present) t = r.pick(a);
      else do t = r.int(1, 61); while (a.includes(t));
      let lo = 0;
      let hi = n - 1;
      const mids = [];
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2);
        mids.push(mid);
        if (a[mid] === t) break;
        if (a[mid] < t) lo = mid + 1;
        else hi = mid - 1;
      }
      const steps = mids.length;
      const max = Math.floor(Math.log2(n)) + 1;
      return {
        code:
          `a = ${pyList(a)}\nt = ${t}\nlo, hi = 0, len(a) - 1\nsteps = 0\nwhile lo <= hi:\n    mid = (lo + hi) // 2\n    steps += 1\n` +
          `    if a[mid] == t:\n        break\n    if a[mid] < t:\n        lo = mid + 1\n    else:\n        hi = mid - 1\nprint(steps)`,
        expected: String(steps),
        distractors: [steps + 1, steps - 1 || steps + 2, max, a.indexOf(t) + 1 || n],
        explanation: `It checks index ${mids.map((m) => `${m} (${a[m]})`).join(', then ')}${present ? `, where it finds ${t}` : `, and then lo passes hi because ${t} is not in the list`}. That is ${steps} step${steps === 1 ? '' : 's'}. For ${n} items, binary search never needs more than ⌊log₂ ${n}⌋ + 1 = ${max}.`,
      };
    },
  }),
];
