// DSA arena: JavaScript output-prediction templates. The same topics as the
// Python set, plus the traps that are JavaScript's own (default sort order,
// % keeping the dividend's sign). Node prints short arrays as "[ 1, 2 ]".
const T = (o) => ({ arena: 'dsa', language: 'javascript', ...o });

const WORDS = ['binary', 'pointer', 'stack', 'vector', 'kernel', 'socket', 'buffer', 'router', 'compiler', 'iterate', 'recursion', 'matrix', 'pattern', 'integer', 'queue'];
const REPEAT_WORDS = ['banana', 'mississippi', 'balloon', 'committee', 'bookkeeper', 'abracadabra', 'letter', 'success', 'engineering', 'programming', 'assessment', 'coffee', 'referee', 'parallel'];
const range = (a, b, s = 1) => {
  const out = [];
  for (let i = a; s > 0 ? i < b : i > b; i += s) out.push(i);
  return out;
};
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

/** console.log() of a short array of numbers (Node switches to columns above 6 items). */
export function jsArr(items) {
  if (items.length > 6) throw new RangeError('jsArr: Node prints arrays over 6 items across several lines');
  return items.length ? `[ ${items.join(', ')} ]` : '[]';
}

export const jsDsa = [
  // ------------------------------------------------------------------ easy
  T({
    id: 'jsd-slice',
    difficulty: 'easy',
    topic: 'arrays',
    make(r) {
      const a = r.distinctInts(6, 1, 30);
      const i = r.int(0, 3);
      const j = r.int(i + 2, 6);
      const res = jsArr(a.slice(i, j));
      return {
        code: `const a = [${a.join(', ')}];\nconsole.log(a.slice(${i}, ${j}));`,
        expected: res,
        distractors: [jsArr(a.slice(i, j + 1)), jsArr(a.slice(i + 1, j + 1)), jsArr(a.slice(i + 1, j)), jsArr(a.slice(Math.max(0, i - 1), j))],
        explanation: `slice(${i}, ${j}) copies from index ${i} up to, but not including, index ${j}: ${j - i} elements, ${res}. The original array is not changed.`,
      };
    },
  }),
  T({
    id: 'jsd-loop-sum',
    difficulty: 'easy',
    topic: 'loops',
    make(r) {
      const a = r.int(0, 5);
      const b = a + r.int(3, 7);
      const inclusive = r.bool(0.4);
      const vals = range(a, inclusive ? b + 1 : b);
      const total = sum(vals);
      return {
        code: `let total = 0;\nfor (let i = ${a}; i ${inclusive ? '<=' : '<'} ${b}; i++) {\n  total += i;\n}\nconsole.log(total);`,
        expected: String(total),
        distractors: inclusive ? [total - b, total + b + 1, total - a, total + 1] : [total + b, total - a, total - (b - 1), total + b + 1],
        explanation: `The loop runs for i = ${vals.join(', ')}${inclusive ? `, including ${b} because the test is <=` : `. It stops before ${b} because the test is <`}. Those add up to ${total}.`,
      };
    },
  }),
  T({
    id: 'jsd-alias',
    difficulty: 'easy',
    topic: 'references',
    make(r) {
      const n = r.int(2, 5);
      const a = r.distinctInts(n, 1, 9);
      const how = r.pick(['a', '[...a]', 'a.slice()', 'Array.from(a)']);
      const k = r.int(1, 2);
      const pushes = r.distinctInts(k, 10, 99).map((v) => `b.push(${v});`);
      const aliased = how === 'a';
      const answer = aliased ? n + k : n;
      return {
        code: `const a = [${a.join(', ')}];\nconst b = ${how};\n${pushes.join('\n')}\nconsole.log(a.length);`,
        expected: String(answer),
        distractors: [aliased ? n : n + k, answer + 1, n + k + 1, answer - 1],
        explanation: aliased
          ? `const b = a copies the reference, not the array. a and b point to the same array, so pushing through b also grows a, and a.length is ${answer}.`
          : `${how} makes a new array, so pushing to b leaves a with its original ${n} elements.`,
      };
    },
  }),
  T({
    id: 'jsd-indexof',
    difficulty: 'easy',
    topic: 'strings',
    make(r) {
      const w = r.pick(WORDS);
      const absent = 'qxzjvw'.split('').filter((ch) => !w.includes(ch));
      const c = r.bool(0.8) ? r.pick([...w]) : r.pick(absent);
      const idx = w.indexOf(c);
      return {
        code: `const s = "${w}";\nconsole.log(s.indexOf("${c}"));`,
        expected: String(idx),
        distractors: idx === -1 ? ['undefined', 'null', '0', String(w.length)] : [w.lastIndexOf(c), idx + 1, '-1', 'undefined'],
        explanation:
          idx === -1
            ? `"${c}" does not appear in "${w}", so indexOf returns -1. It never throws and never returns undefined.`
            : `indexOf returns the index of the first "${c}", counting from 0. In "${w}" that is index ${idx}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- medium
  T({
    id: 'jsd-division',
    difficulty: 'medium',
    topic: 'operators',
    make(r) {
      const y = r.int(2, 7);
      let x;
      do x = r.bool(0.7) ? r.int(-30, -1) : r.int(1, 30);
      while (x % y === 0 || Math.abs(x) < y); // |x| < y would make Math.trunc print -0
      const fn = r.pick(['floor', 'trunc']);
      const q = Math[fn](x / y);
      const other = fn === 'floor' ? Math.trunc(x / y) : Math.floor(x / y);
      const m = x % y;
      const pyMod = x - y * Math.floor(x / y);
      return {
        code: `const x = ${x}, y = ${y};\nconsole.log(Math.${fn}(x / y), x % y);`,
        expected: `${q} ${m}`,
        distractors: [`${other} ${m}`, `${q} ${pyMod}`, `${other} ${pyMod}`, `${q} ${-m}`, `${q + 1} ${m}`],
        explanation:
          `x / y is ${(x / y).toFixed(2)}. Math.${fn} ${fn === 'floor' ? 'rounds down, towards negative infinity' : 'drops the fraction, towards zero'}, giving ${q}. ` +
          `In JavaScript, % keeps the sign of the left operand, so ${x} % ${y} is ${m}.` +
          (x < 0 ? ` (Python's % follows the divisor's sign instead and would give ${pyMod}.)` : ''),
      };
    },
  }),
  T({
    id: 'jsd-count-map',
    difficulty: 'medium',
    topic: 'hashing',
    make(r) {
      const w = r.pick(REPEAT_WORDS);
      const letters = [...new Set(w)];
      const loop = `const counts = new Map();\nfor (const ch of "${w}") {\n  counts.set(ch, (counts.get(ch) ?? 0) + 1);\n}\n`;
      if (r.bool(0.6)) {
        const c = r.pick(letters);
        const n = [...w].filter((x) => x === c).length;
        return {
          code: `${loop}console.log(counts.get("${c}"));`,
          expected: String(n),
          distractors: [n + 1, n - 1 || n + 2, letters.length, w.length],
          explanation: `counts.get(ch) is undefined the first time a letter appears, and ?? 0 turns that into 0. Each occurrence then adds 1, and "${c}" appears ${n} time${n === 1 ? '' : 's'} in "${w}".`,
        };
      }
      return {
        code: `${loop}console.log(counts.size);`,
        expected: String(letters.length),
        distractors: [w.length, letters.length + 1, letters.length - 1, w.length - letters.length],
        explanation: `A Map has one key per distinct letter (${letters.join(', ')}), so size is ${letters.length}. A repeated letter only raises its count.`,
      };
    },
  }),
  T({
    id: 'jsd-stack-queue',
    difficulty: 'medium',
    topic: 'stack',
    make(r) {
      const queue = r.bool();
      const name = queue ? 'q' : 'st';
      const items = [];
      const lines = [];
      const vals = r.distinctInts(7, 1, 50);
      let vi = 0;
      for (let step = 0; step < 6; step++) {
        const canPop = items.length >= 2 || (items.length === 1 && step < 5 && step > 1);
        if (step >= 2 && canPop && r.bool(0.4)) {
          if (queue) items.shift();
          else items.pop();
          lines.push(queue ? 'q.shift();' : 'st.pop();');
        } else {
          const v = vals[vi++];
          items.push(v);
          lines.push(`${name}.push(${v});`);
        }
      }
      if (!items.length) {
        const v = vals[vi++];
        items.push(v);
        lines.push(`${name}.push(${v});`);
      }
      const n = items.length;
      const head = queue ? items[0] : items[n - 1];
      const other = queue ? items[n - 1] : items[0];
      return {
        topic: queue ? 'queue' : 'stack',
        code: `const ${name} = [];\n${lines.join('\n')}\nconsole.log(${queue ? 'q[0], q.length' : 'st[st.length - 1], st.length'});`,
        expected: `${head} ${n}`,
        distractors: [`${other} ${n}`, `${head} ${n + 1}`, `${other} ${n + 1}`, `${head} ${n - 1}`],
        explanation: queue
          ? `push adds at the end and shift removes from the front: first in, first out. Afterwards the array holds ${items.join(', ')}, so the front is ${head} and the length is ${n}.`
          : `push and pop both work on the end of the array: last in, first out. Afterwards it holds ${items.join(', ')}, so the top is ${head} and the length is ${n}.`,
      };
    },
  }),
  T({
    id: 'jsd-recursion',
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
        code: `function f(n) {\n  if (n <= ${b}) return ${base};\n  return ${form.expr};\n}\n\nconsole.log(f(${k}));`,
        expected: String(f(k)),
        distractors: [f(k - 1), f(k + 1), f(k) + base, f(k) - 1],
        explanation: `Work up from the base case: ${trace.join(', ')}.`,
      };
    },
  }),
  T({
    id: 'jsd-loop-step',
    difficulty: 'medium',
    topic: 'loops',
    make(r) {
      const s = r.pick([2, 3, -2, -3]);
      const a = s > 0 ? r.int(0, 5) : r.int(8, 15);
      const b = a + s * r.int(2, 4) + (s > 0 ? r.int(0, s - 1) : -r.int(0, -s - 1));
      const vals = range(a, b, s);
      const test = s > 0 ? `i < ${b}` : `i > ${b}`;
      const step = s > 0 ? `i += ${s}` : `i -= ${-s}`;
      return {
        code: `const out = [];\nfor (let i = ${a}; ${test}; ${step}) {\n  out.push(i);\n}\nconsole.log(out);`,
        expected: jsArr(vals),
        distractors: [jsArr(range(a, b + Math.sign(s), s)), jsArr(range(a + s, b, s)), jsArr([...vals].reverse()), jsArr(range(a, b + s, s))],
        explanation: `i starts at ${a} and moves by ${s} while ${test} holds: ${vals.join(', ')}.`,
      };
    },
  }),
  T({
    id: 'jsd-sort',
    difficulty: 'medium',
    topic: 'sorting',
    make(r) {
      let a;
      let lex;
      let num;
      do {
        a = r.shuffle([r.int(1, 9), r.int(10, 30), r.int(31, 99), r.int(100, 200), ...(r.bool() ? [r.int(2, 9)] : [])]);
        lex = a.map(String).sort().map(Number);
        num = [...a].sort((x, y) => x - y);
      } while (new Set(a).size !== a.length || lex.join() === num.join());
      const numeric = r.bool(0.35);
      const res = numeric ? num : lex;
      const i = lex.findIndex((v, k) => v > lex[k + 1]); // exists: text order differs from numeric order
      return {
        code: `const a = [${a.join(', ')}];\na.sort(${numeric ? '(x, y) => x - y' : ''});\nconsole.log(a);`,
        expected: jsArr(res),
        distractors: [jsArr(numeric ? lex : num), jsArr([...num].reverse()), jsArr(a), jsArr([...lex].reverse())],
        explanation: numeric
          ? `With a compare function, (x, y) => x - y sorts numbers by value: ${res.join(', ')}.`
          : `Without a compare function, sort() compares elements as strings, character by character. So "${lex[i]}" comes before "${lex[i + 1]}" because "${String(lex[i])[0]}" ${String(lex[i])[0] === String(lex[i + 1])[0] ? 'ties and the next character decides' : `< "${String(lex[i + 1])[0]}"`}. Pass (x, y) => x - y to sort numbers by value.`,
      };
    },
  }),

  // ------------------------------------------------------------------ hard
  T({
    id: 'jsd-fib',
    difficulty: 'hard',
    topic: 'recursion',
    make(r) {
      const classic = r.bool();
      const k = r.int(5, 12);
      const f = (n) => (n < 2 ? (classic ? n : 1) : f(n - 1) + f(n - 2));
      const g = (n) => (n < 2 ? (classic ? 1 : n) : g(n - 1) + g(n - 2));
      const seq = range(0, k + 1).map(f);
      return {
        code: `function f(n) {\n  if (n < 2) return ${classic ? 'n' : '1'};\n  return f(n - 1) + f(n - 2);\n}\n\nconsole.log(f(${k}));`,
        expected: String(f(k)),
        distractors: [f(k - 1), f(k + 1), g(k), f(k) + 1],
        explanation: `f(0) = ${f(0)} and f(1) = ${f(1)}, and every later value is the sum of the two before it: ${seq.join(', ')}. So f(${k}) = ${f(k)}.`,
      };
    },
  }),
  T({
    id: 'jsd-fib-calls',
    difficulty: 'hard',
    topic: 'recursion',
    make(r) {
      const k = r.int(3, 9);
      const calls = (n) => (n < 2 ? 1 : 1 + calls(n - 1) + calls(n - 2));
      const fib = (n) => (n < 2 ? n : fib(n - 1) + fib(n - 2));
      const seq = range(0, k + 1).map(calls);
      return {
        code: `let calls = 0;\n\nfunction f(n) {\n  calls++;\n  if (n < 2) return n;\n  return f(n - 1) + f(n - 2);\n}\n\nf(${k});\nconsole.log(calls);`,
        expected: String(calls(k)),
        distractors: [k + 1, fib(k), 2 ** k, calls(k - 1), 2 * k - 1],
        explanation: `Every f(n) with n ≥ 2 makes two more calls, so calls(n) = 1 + calls(n − 1) + calls(n − 2), with calls(0) = calls(1) = 1. That gives ${seq.join(', ')}, so f(${k}) makes ${calls(k)} calls. Memoisation would cut this to ${k + 1}.`,
      };
    },
  }),
  T({
    id: 'jsd-nested-loops',
    difficulty: 'hard',
    topic: 'complexity',
    make(r) {
      const n = r.int(3, 9);
      const inner = r.pick([
        { code: 'let j = 0; j < n; j++', count: () => n },
        { code: 'let j = 0; j < i; j++', count: (i) => i },
        { code: 'let j = i; j < n; j++', count: (i) => n - i },
        { code: 'let j = i + 1; j < n; j++', count: (i) => n - i - 1 },
      ]);
      const start = r.pick([0, 1]);
      const per = range(start, n).map((i) => inner.count(i));
      const total = sum(per);
      return {
        code: `const n = ${n};\nlet count = 0;\nfor (let i = ${start}; i < n; i++) {\n  for (${inner.code}) {\n    count++;\n  }\n}\nconsole.log(count);`,
        expected: String(total),
        distractors: [n * n, (n * (n - 1)) / 2, (n * (n + 1)) / 2, (n - 1) * (n - 1), total + n],
        explanation: `For i = ${start}…${n - 1} the inner loop runs ${per.join(' + ')} times, ${total} in total.${inner.count(0) === n && inner.count(1) === n ? '' : ' Triangular loops like this are still O(n²): about half of n × n.'}`,
      };
    },
  }),
  T({
    id: 'jsd-binary-search',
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
          `const a = [${a.join(', ')}];\nconst t = ${t};\nlet lo = 0, hi = a.length - 1, steps = 0;\nwhile (lo <= hi) {\n  const mid = Math.floor((lo + hi) / 2);\n  steps++;\n` +
          `  if (a[mid] === t) break;\n  if (a[mid] < t) lo = mid + 1;\n  else hi = mid - 1;\n}\nconsole.log(steps);`,
        expected: String(steps),
        distractors: [steps + 1, steps - 1 || steps + 2, max, a.indexOf(t) + 1 || n],
        explanation: `It checks index ${mids.map((m) => `${m} (${a[m]})`).join(', then ')}${present ? `, where it finds ${t}` : `, and then lo passes hi because ${t} is not in the array`}. That is ${steps} step${steps === 1 ? '' : 's'}. For ${n} items, binary search never needs more than ⌊log₂ ${n}⌋ + 1 = ${max}.`,
      };
    },
  }),
];
