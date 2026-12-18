// DSA arena: Java output-prediction templates. Snippets show `main` and any
// static helpers; the runner wraps them in `import java.util.*; public class
// Main { ... }`. Same topics as the other languages, plus Java's own traps:
// == vs equals, the Integer cache, left-to-right string concatenation, int
// overflow and char arithmetic. Common in placement tests.
import { pyFloat } from '../lib.js';

const T = (o) => ({ arena: 'dsa', language: 'java', ...o });

const WORDS = ['binary', 'pointer', 'stack', 'vector', 'kernel', 'socket', 'buffer', 'router', 'compiler', 'iterate', 'recursion', 'matrix', 'pattern', 'integer', 'interface'];
const REPEAT_WORDS = ['banana', 'mississippi', 'balloon', 'committee', 'bookkeeper', 'abracadabra', 'letter', 'success', 'engineering', 'programming', 'assessment', 'coffee', 'referee', 'parallel'];
const range = (a, b, s = 1) => {
  const out = [];
  for (let i = a; s > 0 ? i < b : i > b; i += s) out.push(i);
  return out;
};
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const main = (body, before = '') =>
  `${before ? `${before}\n\n` : ''}public static void main(String[] args) {\n${body.map((l) => (l ? `    ${l}` : '')).join('\n')}\n}`;
const println = (expr) => `System.out.println(${expr});`;
/** Java's 32-bit int arithmetic. */
const int32 = (big) => Number(BigInt.asIntN(32, big));
const bools = (a, b) => `${a} ${b}`;
const ALL_BOOLS = [bools(true, true), bools(true, false), bools(false, true), bools(false, false)];

export const javaDsa = [
  // ------------------------------------------------------------------ easy
  T({
    id: 'java-int-division',
    difficulty: 'easy',
    topic: 'operators',
    make(r) {
      const b = r.int(2, 7);
      let a;
      do a = r.int(7, 40);
      while (a % b === 0);
      const q = Math.trunc(a / b);
      if (r.bool(0.55)) {
        return {
          code: main([`int a = ${a}, b = ${b};`, println('a / b + " " + a % b')]),
          expected: `${q} ${a % b}`,
          distractors: [`${pyFloat(a / b)} ${a % b}`, `${q + 1} ${a % b}`, `${q} ${b - (a % b)}`, `${pyFloat(q)} ${a % b}`],
          explanation: `Both operands are int, so a / b is integer division: ${a} / ${b} = ${q}, the fraction is dropped. a % b is the remainder, ${a} − ${b}×${q} = ${a % b}.`,
        };
      }
      const cast = r.pick(['(double) a / b', 'a / (double) b', 'a * 1.0 / b', '(double) (a / b)']);
      const late = cast === '(double) (a / b)';
      const val = late ? pyFloat(q) : pyFloat(a / b);
      return {
        code: main([`int a = ${a}, b = ${b};`, println(cast)]),
        expected: val,
        distractors: [late ? pyFloat(a / b) : pyFloat(q), String(q), (a / b).toFixed(2), String(q + 1)],
        explanation: late
          ? `The parentheses run a / b first, as int division (${q}), and only then convert to double, so it prints ${val}. Cast an operand, not the result.`
          : `${cast} makes one operand a double, so the division is done in floating point: ${val}. A double always prints with a decimal point in Java.`,
      };
    },
  }),
  T({
    id: 'java-loop-sum',
    difficulty: 'easy',
    topic: 'loops',
    make(r) {
      const a = r.int(0, 5);
      const b = a + r.int(3, 7);
      const inclusive = r.bool(0.4);
      const vals = range(a, inclusive ? b + 1 : b);
      const total = sum(vals);
      return {
        code: main(['int total = 0;', `for (int i = ${a}; i ${inclusive ? '<=' : '<'} ${b}; i++) {`, '    total += i;', '}', println('total')]),
        expected: String(total),
        distractors: inclusive ? [total - b, total + b + 1, total - a, total + 1] : [total + b, total - a, total - (b - 1), total + b + 1],
        explanation: `The loop runs for i = ${vals.join(', ')}${inclusive ? `, including ${b} because the test is <=` : `. It stops before ${b} because the test is <`}. Those add up to ${total}.`,
      };
    },
  }),
  T({
    id: 'java-array-ref',
    difficulty: 'easy',
    topic: 'references',
    make(r) {
      const n = r.int(3, 5);
      const a = r.distinctInts(n, 1, 9);
      const v = r.int(10, 99);
      const how = r.pick(['a', 'a.clone()', 'Arrays.copyOf(a, a.length)', 'a']);
      const aliased = how === 'a';
      const res = aliased ? `${v} ${v}` : `${a[0]} ${v}`;
      return {
        code: main([`int[] a = {${a.join(', ')}};`, `int[] b = ${how};`, `b[0] = ${v};`, println('a[0] + " " + b[0]')]),
        expected: res,
        distractors: [aliased ? `${a[0]} ${v}` : `${v} ${v}`, `${a[0]} ${a[0]}`, `${v} ${a[0]}`],
        explanation: aliased
          ? 'int[] b = a copies the reference, not the array: a and b are the same array, so b[0] = … changes a[0] too.'
          : `${how} makes a new array with the same values. Changing b[0] leaves a[0] at ${a[0]}.`,
      };
    },
  }),
  T({
    id: 'java-string',
    difficulty: 'easy',
    topic: 'strings',
    make(r) {
      const w = r.pick(WORDS);
      if (r.bool(0.4)) {
        const c = r.pick([...w]);
        const idx = w.indexOf(c);
        return {
          code: main([`String s = "${w}";`, println(`s.indexOf('${c}')`)]),
          expected: String(idx),
          distractors: [w.lastIndexOf(c), idx + 1, idx - 1 < 0 ? w.length : idx - 1, '-1'],
          explanation: `indexOf returns the index of the first '${c}', counting from 0. In "${w}" that is index ${idx}.`,
        };
      }
      const i = r.int(0, Math.min(3, w.length - 3));
      const j = r.int(i + 2, Math.min(i + 4, w.length - 1));
      const res = w.slice(i, j);
      return {
        code: main([`String s = "${w}";`, println(`s.substring(${i}, ${j})`)]),
        expected: res,
        distractors: [w.slice(i, i + j), w.slice(i, j + 1), w.slice(i + 1, j + 1), w.slice(i + 1, j)],
        explanation: `substring(begin, end) runs from index ${i} up to, but not including, index ${j}: "${res}". The second argument is an end index, not a length as in C++'s substr.`,
      };
    },
  }),
  T({
    id: 'java-char',
    difficulty: 'easy',
    topic: 'types',
    make(r) {
      const ch = r.pick([...'abcdefghijklmnopqrstuvwxy', ...'ABCDEFGHIJKLMNOPQRSTUVWXY']);
      const code = ch.charCodeAt(0);
      const next = String.fromCharCode(code + 1);
      const form = r.pick(['int', 'cast', 'increment']);
      const lines =
        form === 'int'
          ? [`char c = '${ch}';`, println('c + 1')]
          : form === 'cast'
            ? [`char c = '${ch}';`, println('(char) (c + 1)')]
            : [`char c = '${ch}';`, 'c++;', println('c')];
      const expected = form === 'int' ? String(code + 1) : next;
      return {
        code: main(lines),
        expected,
        distractors: [form === 'int' ? next : String(code + 1), `${ch}1`, String(code), ch],
        explanation:
          form === 'int'
            ? `char is a number underneath. In c + 1 the char '${ch}' (code ${code}) is promoted to int, so it prints ${code + 1}, not a letter.`
            : form === 'cast'
              ? `c + 1 is the int ${code + 1}; casting it back to char gives the next letter, '${next}'.`
              : `c++ adds 1 to the char's code (${code} → ${code + 1}) and keeps the type char, so it prints '${next}'.`,
      };
    },
  }),

  // ---------------------------------------------------------------- medium
  T({
    id: 'java-neg-division',
    difficulty: 'medium',
    topic: 'operators',
    make(r) {
      const y = r.int(2, 7);
      let x;
      do x = r.int(-30, -y - 1);
      while (x % y === 0);
      const q = Math.trunc(x / y);
      const m = x % y;
      const fq = Math.floor(x / y);
      const fm = x - y * fq;
      return {
        code: main([`int x = ${x}, y = ${y};`, println('x / y + " " + x % y')]),
        expected: `${q} ${m}`,
        distractors: [`${fq} ${fm}`, `${q} ${fm}`, `${fq} ${m}`, `${q} ${-m}`],
        explanation: `Java's integer division truncates towards zero: ${x} / ${y} ≈ ${(x / y).toFixed(2)} becomes ${q}. The remainder takes the sign of x: ${x} − ${y}×(${q}) = ${m}. (Math.floorDiv and Math.floorMod round down instead, like Python: ${fq} ${fm}.)`,
      };
    },
  }),
  T({
    id: 'java-concat',
    difficulty: 'medium',
    topic: 'strings',
    make(r) {
      const [a, b, c] = r.distinctInts(3, 1, 9);
      const s = r.pick(['"x"', '"#"', '"="', '":"']);
      const lit = JSON.parse(s);
      const forms = [
        { expr: `${a} + ${b} + ${s} + ${c}`, out: `${a + b}${lit}${c}`, why: `${a} + ${b} are both ints, so they add to ${a + b} first. From the string on, every + joins text` },
        { expr: `${s} + ${a} + ${b}`, out: `${lit}${a}${b}`, why: `The string comes first, so ${s} + ${a} is already text and ${b} is joined on, not added` },
        { expr: `${s} + (${a} + ${b})`, out: `${lit}${a + b}`, why: `The parentheses add ${a} + ${b} = ${a + b} as numbers before it meets the string` },
        { expr: `${a} + ${s} + ${b} + ${c}`, out: `${a}${lit}${b}${c}`, why: `${a} + ${s} is text, and everything after it is joined as text` },
        { expr: `${a} + ${b} + ${c} + ${s}`, out: `${a + b + c}${lit}`, why: `All three ints add up to ${a + b + c} before the string is reached` },
      ];
      const f = r.pick(forms);
      return {
        code: main([println(f.expr)]),
        expected: f.out,
        distractors: [`${a}${b}${lit}${c}`, `${lit}${a + b}`, `${a + b}${lit}${c}`, `${lit}${a}${b}`, `${a}${lit}${b}${c}`, `${a + b + c}${lit}`, `${a}${b}${c}${lit}`],
        explanation: `+ is evaluated left to right, and it adds while both sides are numbers. ${f.why}, so it prints ${f.out}.`,
      };
    },
  }),
  T({
    id: 'java-increment',
    difficulty: 'medium',
    topic: 'operators',
    make(r) {
      let i = r.int(1, 9);
      const start = i;
      const ops = r.sample(['i++', '++i', 'i--', '--i'], 2);
      const step = (op, get, set) => {
        const v = get();
        if (op === 'i++') return set(v + 1), v;
        if (op === '++i') return set(v + 1), v + 1;
        if (op === 'i--') return set(v - 1), v;
        return set(v - 1), v - 1;
      };
      const [a, b] = ops.map((op) => step(op, () => i, (v) => (i = v)));
      const swap = { 'i++': '++i', '++i': 'i++', 'i--': '--i', '--i': 'i--' };
      let j = start;
      const flipped = ops.map((op) => step(swap[op], () => j, (v) => (j = v)));
      return {
        code: main([`int i = ${start};`, `int a = ${ops[0]};`, `int b = ${ops[1]};`, println('a + " " + b + " " + i')]),
        expected: `${a} ${b} ${i}`,
        distractors: [`${flipped[0]} ${flipped[1]} ${j}`, `${flipped[0]} ${b} ${i}`, `${a} ${flipped[1]} ${i}`, `${a} ${b} ${start}`, `${start} ${start} ${i}`],
        explanation: `Postfix (i++, i--) gives the old value and then changes i. Prefix (++i, --i) changes i first and gives the new value. So a = ${a}, b = ${b}, and i ends at ${i}.`,
      };
    },
  }),
  T({
    id: 'java-string-equals',
    difficulty: 'medium',
    topic: 'strings',
    make(r) {
      const w = r.pick(['fire', 'code', 'java', 'node', 'byte', 'loop']);
      const k = r.int(1, w.length - 1);
      const [head, tail] = [w.slice(0, k), w.slice(k)];
      const form = r.pick([
        { decl: `String b = "${head}" + "${tail}";`, same: true, why: `"${head}" + "${tail}" is a compile-time constant, so the compiler stores it as the same pooled "${w}": a and b are one object` },
        { decl: `String b = new String("${w}");`, same: false, why: 'new String(...) always makes a fresh object, so a == b compares two different references' },
        { decl: `String h = "${head}";\nString b = h + "${tail}";`, same: false, why: 'h is a variable, so h + "…" is joined at run time into a new String object, not the pooled one' },
        { decl: `String b = new String("${w}").intern();`, same: true, why: 'intern() returns the pooled copy of the text, which is the same object as the literal' },
      ]);
      const expected = bools(form.same, true);
      return {
        code: main([`String a = "${w}";`, ...form.decl.split('\n'), println('(a == b) + " " + a.equals(b)')]),
        expected,
        distractors: ALL_BOOLS,
        explanation: `== compares references; equals compares the characters. ${form.why}, so a == b is ${form.same}. a.equals(b) is true either way. Always compare strings with equals.`,
      };
    },
  }),
  T({
    id: 'java-map',
    difficulty: 'medium',
    topic: 'hashing',
    make(r) {
      const w = r.pick(REPEAT_WORDS);
      const letters = [...new Set(w)];
      const count = (c) => [...w].filter((x) => x === c).length;
      const kind = r.pick(['get', 'get', 'size', 'first']);
      const type = kind === 'first' ? 'TreeMap' : 'HashMap';
      const loop = [`Map<Character, Integer> counts = new ${type}<>();`, `for (char ch : "${w}".toCharArray()) {`, '    counts.put(ch, counts.getOrDefault(ch, 0) + 1);', '}'];
      if (kind === 'get') {
        const c = r.pick(letters);
        const n = count(c);
        return {
          code: main([...loop, println(`counts.get('${c}')`)]),
          expected: String(n),
          distractors: [n + 1, n - 1 || n + 2, letters.length, w.length],
          explanation: `getOrDefault(ch, 0) gives 0 for a letter not seen yet, so each occurrence adds 1. '${c}' appears ${n} time${n === 1 ? '' : 's'} in "${w}".`,
        };
      }
      if (kind === 'size') {
        return {
          code: main([...loop, println('counts.size()')]),
          expected: String(letters.length),
          distractors: [w.length, letters.length + 1, letters.length - 1, w.length - letters.length],
          explanation: `The map holds one key per distinct letter (${letters.join(', ')}), so size() is ${letters.length}.`,
        };
      }
      const sorted = [...letters].sort();
      const first = sorted[0];
      return {
        code: main([...loop.map((l) => l.replace('Map<Character, Integer> counts', 'TreeMap<Character, Integer> counts')), println('counts.firstKey() + " " + counts.get(counts.firstKey())')]),
        expected: `${first} ${count(first)}`,
        distractors: [`${w[0]} ${count(w[0])}`, `${first} 1`, `${sorted.at(-1)} ${count(sorted.at(-1))}`, `${w[0]} 1`],
        explanation: `A TreeMap keeps its keys sorted, so firstKey() is the smallest letter, '${first}', not the first one in the word. It appears ${count(first)} time${count(first) === 1 ? '' : 's'}. A HashMap has no such order.`,
      };
    },
  }),
  T({
    id: 'java-stack-queue',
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
          lines.push(queue ? 'q.poll();' : 'st.pop();');
        } else {
          const v = vals[vi++];
          items.push(v);
          lines.push(queue ? `q.offer(${v});` : `st.push(${v});`);
        }
      }
      if (!items.length) {
        const v = vals[vi++];
        items.push(v);
        lines.push(queue ? `q.offer(${v});` : `st.push(${v});`);
      }
      const n = items.length;
      const head = queue ? items[0] : items[n - 1];
      const other = queue ? items[n - 1] : items[0];
      return {
        topic: queue ? 'queue' : 'stack',
        code: main([queue ? 'Queue<Integer> q = new LinkedList<>();' : 'Deque<Integer> st = new ArrayDeque<>();', ...lines, println(`${name}.peek() + " " + ${name}.size()`)]),
        expected: `${head} ${n}`,
        distractors: [`${other} ${n}`, `${head} ${n + 1}`, `${other} ${n + 1}`, `${head} ${n - 1}`],
        explanation: queue
          ? `offer adds at the back and poll removes from the front: first in, first out. Afterwards the queue holds ${items.join(', ')} (front first), so peek() is ${head} and size() is ${n}.`
          : `ArrayDeque used as a stack: push and pop both work on the top, last in, first out. Afterwards it holds ${items.join(', ')} (bottom first), so peek() is ${head} and size() is ${n}.`,
      };
    },
  }),
  T({
    id: 'java-recursion',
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
        code: main([println(`f(${k})`)], `static int f(int n) {\n    if (n <= ${b}) return ${base};\n    return ${form.expr};\n}`),
        expected: String(f(k)),
        distractors: [f(k - 1), f(k + 1), f(k) + base, f(k) - 1],
        explanation: `Work up from the base case: ${trace.join(', ')}.`,
      };
    },
  }),

  // ------------------------------------------------------------------ hard
  T({
    id: 'java-fib',
    difficulty: 'hard',
    topic: 'recursion',
    make(r) {
      const classic = r.bool();
      const k = r.int(5, 12);
      const f = (n) => (n < 2 ? (classic ? n : 1) : f(n - 1) + f(n - 2));
      const g = (n) => (n < 2 ? (classic ? 1 : n) : g(n - 1) + g(n - 2));
      const seq = range(0, k + 1).map(f);
      return {
        code: main([println(`f(${k})`)], `static int f(int n) {\n    if (n < 2) return ${classic ? 'n' : '1'};\n    return f(n - 1) + f(n - 2);\n}`),
        expected: String(f(k)),
        distractors: [f(k - 1), f(k + 1), g(k), f(k) + 1],
        explanation: `f(0) = ${f(0)} and f(1) = ${f(1)}, and every later value is the sum of the two before it: ${seq.join(', ')}. So f(${k}) = ${f(k)}.`,
      };
    },
  }),
  T({
    id: 'java-fib-calls',
    difficulty: 'hard',
    topic: 'recursion',
    make(r) {
      const k = r.int(3, 9);
      const calls = (n) => (n < 2 ? 1 : 1 + calls(n - 1) + calls(n - 2));
      const fib = (n) => (n < 2 ? n : fib(n - 1) + fib(n - 2));
      const seq = range(0, k + 1).map(calls);
      return {
        code: main([`f(${k});`, println('calls')], `static int calls = 0;\n\nstatic int f(int n) {\n    calls++;\n    if (n < 2) return n;\n    return f(n - 1) + f(n - 2);\n}`),
        expected: String(calls(k)),
        distractors: [k + 1, fib(k), 2 ** k, calls(k - 1), 2 * k - 1],
        explanation: `Every f(n) with n ≥ 2 makes two more calls, so calls(n) = 1 + calls(n − 1) + calls(n − 2), with calls(0) = calls(1) = 1. That gives ${seq.join(', ')}, so f(${k}) makes ${calls(k)} calls. Memoisation would cut this to ${k + 1}.`,
      };
    },
  }),
  T({
    id: 'java-nested-loops',
    difficulty: 'hard',
    topic: 'complexity',
    make(r) {
      const n = r.int(3, 9);
      const inner = r.pick([
        { code: 'int j = 0; j < n; j++', count: () => n },
        { code: 'int j = 0; j < i; j++', count: (i) => i },
        { code: 'int j = i; j < n; j++', count: (i) => n - i },
        { code: 'int j = i + 1; j < n; j++', count: (i) => n - i - 1 },
      ]);
      const start = r.pick([0, 1]);
      const per = range(start, n).map((i) => inner.count(i));
      const total = sum(per);
      return {
        code: main([`int n = ${n}, count = 0;`, `for (int i = ${start}; i < n; i++) {`, `    for (${inner.code}) {`, '        count++;', '    }', '}', println('count')]),
        expected: String(total),
        distractors: [n * n, (n * (n - 1)) / 2, (n * (n + 1)) / 2, (n - 1) * (n - 1), total + n],
        explanation: `For i = ${start}…${n - 1} the inner loop runs ${per.join(' + ')} times, ${total} in total.${inner.count(0) === n && inner.count(1) === n ? '' : ' Triangular loops like this are still O(n²): about half of n × n.'}`,
      };
    },
  }),
  T({
    id: 'java-binary-search',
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
        const mid = lo + Math.floor((hi - lo) / 2);
        mids.push(mid);
        if (a[mid] === t) break;
        if (a[mid] < t) lo = mid + 1;
        else hi = mid - 1;
      }
      const steps = mids.length;
      const max = Math.floor(Math.log2(n)) + 1;
      return {
        code: main([
          `int[] a = {${a.join(', ')}};`,
          `int t = ${t}, lo = 0, hi = a.length - 1, steps = 0;`,
          'while (lo <= hi) {',
          '    int mid = lo + (hi - lo) / 2;',
          '    steps++;',
          '    if (a[mid] == t) break;',
          '    if (a[mid] < t) lo = mid + 1;',
          '    else hi = mid - 1;',
          '}',
          println('steps'),
        ]),
        expected: String(steps),
        distractors: [steps + 1, steps - 1 || steps + 2, max, a.indexOf(t) + 1 || n],
        explanation: `It checks index ${mids.map((m) => `${m} (${a[m]})`).join(', then ')}${present ? `, where it finds ${t}` : `, and then lo passes hi because ${t} is not in the array`}. That is ${steps} step${steps === 1 ? '' : 's'}. lo + (hi − lo) / 2 avoids the int overflow that (lo + hi) / 2 hits on huge arrays. For ${n} items, binary search never needs more than ⌊log₂ ${n}⌋ + 1 = ${max}.`,
      };
    },
  }),
  T({
    id: 'java-integer-cache',
    difficulty: 'hard',
    topic: 'types',
    make(r) {
      const small = r.int(-128, 127);
      const big = r.bool() ? r.int(128, 999) : r.int(-999, -129);
      const order = r.bool();
      const [v1, v2] = order ? [small, big] : [big, small];
      const cached = (v) => v >= -128 && v <= 127;
      return {
        code: main([`Integer a = ${v1}, b = ${v1};`, `Integer c = ${v2}, d = ${v2};`, println('(a == b) + " " + (c == d)')]),
        expected: bools(cached(v1), cached(v2)),
        distractors: ALL_BOOLS,
        explanation: `Autoboxing reuses cached Integer objects for -128…127, so two boxes of ${small} are the same object and == is true. ${big} is outside the cache, so each box is a new object and == compares two different references: false. Compare Integer values with equals (or unbox to int).`,
      };
    },
  }),
  T({
    id: 'java-overflow',
    difficulty: 'hard',
    topic: 'types',
    make(r) {
      const x = r.int(46341, 65000); // x * x no longer fits in an int (max 2,147,483,647)
      const decl = r.pick(['int y = x * x;', 'long y = x * x;', 'long y = (long) x * x;', 'long y = x * x;']);
      const exact = BigInt(x) * BigInt(x);
      const wrapped = int32(exact);
      const correct = decl.includes('(long)');
      return {
        code: main([`int x = ${x};`, decl, println('y')]),
        expected: correct ? String(exact) : String(wrapped),
        distractors: [correct ? String(wrapped) : String(exact), '2147483647', String(-wrapped), '-2147483648'],
        explanation: correct
          ? `(long) x makes the multiplication happen in 64-bit long arithmetic, so ${x} × ${x} = ${exact} fits.`
          : `x * x is computed in 32-bit int arithmetic, because both operands are int, and ${exact} overflows: it wraps around to ${wrapped}.${decl.startsWith('long') ? ' Storing the result in a long is too late, as the overflow already happened. Write (long) x * x.' : ''}`,
      };
    },
  }),
];
