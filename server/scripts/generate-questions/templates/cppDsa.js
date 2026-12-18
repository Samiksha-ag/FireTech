// DSA arena: C++ output-prediction templates. Snippets are shown without the
// #include lines and `using namespace std;` (the runner adds them), so a
// question stays short on a phone. Same topics as the Python set, plus C++'s
// own traps: integer division, ++i vs i++, copies vs references, ordered maps.
const T = (o) => ({ arena: 'dsa', language: 'cpp', ...o });

const WORDS = ['binary', 'pointer', 'stack', 'vector', 'kernel', 'socket', 'buffer', 'router', 'compiler', 'iterate', 'recursion', 'matrix', 'pattern', 'integer', 'template'];
const REPEAT_WORDS = ['banana', 'mississippi', 'balloon', 'committee', 'bookkeeper', 'abracadabra', 'letter', 'success', 'engineering', 'programming', 'assessment', 'coffee', 'referee', 'parallel'];
const range = (a, b, s = 1) => {
  const out = [];
  for (let i = a; s > 0 ? i < b : i > b; i += s) out.push(i);
  return out;
};
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const main = (body, before = '') => `${before ? `${before}\n\n` : ''}int main() {\n${body.map((l) => (l ? `    ${l}` : '')).join('\n')}\n}`;

/** How cout prints a double by default: 6 significant digits, trailing zeros dropped. */
export function coutDouble(x) {
  const s = String(Number(x.toPrecision(6)));
  if (s.includes('e')) throw new RangeError(`coutDouble(${x}) would need exponent form`);
  return s;
}

export const cppDsa = [
  // ------------------------------------------------------------------ easy
  T({
    id: 'cpp-int-division',
    difficulty: 'easy',
    topic: 'operators',
    make(r) {
      const b = r.int(2, 7);
      let a;
      do a = r.int(7, 40);
      while (a % b === 0);
      const q = Math.trunc(a / b);
      const exact = coutDouble(a / b);
      if (r.bool(0.6)) {
        return {
          code: main([`int a = ${a}, b = ${b};`, `cout << a / b << " " << a % b;`]),
          expected: `${q} ${a % b}`,
          distractors: [`${exact} ${a % b}`, `${q + 1} ${a % b}`, `${q} ${b - (a % b)}`, `${exact} 0`],
          explanation: `Both operands are int, so a / b is integer division: ${a} / ${b} = ${q}, the fraction is dropped. a % b is the remainder, ${a} − ${b}×${q} = ${a % b}.`,
        };
      }
      const cast = r.pick(['(double)a / b', 'a / (double)b', 'a * 1.0 / b']);
      return {
        code: main([`int a = ${a}, b = ${b};`, `cout << a / b << " " << ${cast};`]),
        expected: `${q} ${exact}`,
        distractors: [`${q} ${q}`, `${exact} ${exact}`, `${q} ${(a / b).toFixed(2)}`, `${q + 1} ${exact}`],
        explanation: `a / b uses int division and prints ${q}. In ${cast} one operand is a double, so the division is done in floating point: ${exact}. cout shows up to 6 significant digits by default.`,
      };
    },
  }),
  T({
    id: 'cpp-loop-sum',
    difficulty: 'easy',
    topic: 'loops',
    make(r) {
      const a = r.int(0, 5);
      const b = a + r.int(3, 7);
      const inclusive = r.bool(0.4);
      const vals = range(a, inclusive ? b + 1 : b);
      const total = sum(vals);
      return {
        code: main(['int total = 0;', `for (int i = ${a}; i ${inclusive ? '<=' : '<'} ${b}; i++) {`, '    total += i;', '}', 'cout << total;']),
        expected: String(total),
        distractors: inclusive ? [total - b, total + b + 1, total - a, total + 1] : [total + b, total - a, total - (b - 1), total + b + 1],
        explanation: `The loop runs for i = ${vals.join(', ')}${inclusive ? `, including ${b} because the test is <=` : `. It stops before ${b} because the test is <`}. Those add up to ${total}.`,
      };
    },
  }),
  T({
    id: 'cpp-copy-ref',
    difficulty: 'easy',
    topic: 'references',
    make(r) {
      const n = r.int(2, 5);
      const a = r.distinctInts(n, 1, 9);
      const decl = r.pick(['vector<int> b = a;', 'vector<int>& b = a;', 'auto b = a;', 'auto& b = a;']);
      const k = r.int(1, 2);
      const pushes = r.distinctInts(k, 10, 99).map((v) => `b.push_back(${v});`);
      const ref = decl.includes('&');
      const answer = ref ? n + k : n;
      return {
        code: main([`vector<int> a = {${a.join(', ')}};`, decl, ...pushes, 'cout << a.size();']),
        expected: String(answer),
        distractors: [ref ? n : n + k, answer + 1, n + k + 1, answer - 1],
        explanation: ref
          ? `The & makes b a reference: another name for the same vector. push_back through b grows a, so a.size() is ${answer}.`
          : `Without &, ${decl.split(' = ')[0]} = a copies the whole vector. b grows, but a keeps its ${n} elements.`,
      };
    },
  }),
  T({
    id: 'cpp-string',
    difficulty: 'easy',
    topic: 'strings',
    make(r) {
      const w = r.pick(WORDS);
      if (r.bool()) {
        const c = r.pick([...w]);
        const idx = w.indexOf(c);
        return {
          code: main([`string s = "${w}";`, `cout << s.find('${c}');`]),
          expected: String(idx),
          distractors: [w.lastIndexOf(c), idx + 1, idx - 1 < 0 ? w.length : idx - 1, '-1'],
          explanation: `find returns the index of the first '${c}', counting from 0. In "${w}" that is index ${idx}.`,
        };
      }
      const pos = r.int(0, Math.min(3, w.length - 3));
      const len = r.int(2, Math.min(4, w.length - pos));
      const res = w.substr(pos, len);
      return {
        code: main([`string s = "${w}";`, `cout << s.substr(${pos}, ${len});`]),
        expected: res,
        distractors: [w.slice(pos, len), w.slice(pos, pos + len + 1), w.slice(pos + 1, pos + 1 + len), w.slice(pos, pos + len - 1)],
        explanation: `substr(pos, count) takes ${len} characters starting at index ${pos}, so it is "${res}". The second argument is a length, not an end index as in Python or JavaScript slices.`,
      };
    },
  }),

  // ---------------------------------------------------------------- medium
  T({
    id: 'cpp-neg-division',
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
        code: main([`int x = ${x}, y = ${y};`, `cout << x / y << " " << x % y;`]),
        expected: `${q} ${m}`,
        distractors: [`${fq} ${fm}`, `${q} ${fm}`, `${fq} ${m}`, `${q} ${-m}`],
        explanation: `Since C++11, integer division truncates towards zero: ${x} / ${y} ≈ ${(x / y).toFixed(2)} becomes ${q}. The remainder then has the sign of x: ${x} − ${y}×(${q}) = ${m}. Python rounds down instead and would print ${fq} ${fm}.`,
      };
    },
  }),
  T({
    id: 'cpp-increment',
    difficulty: 'medium',
    topic: 'operators',
    make(r) {
      let i = r.int(1, 9);
      const start = i;
      const ops = r.sample(['i++', '++i', 'i--', '--i'], 2);
      const vals = ops.map((op) => {
        if (op === 'i++') return i++;
        if (op === '++i') return ++i;
        if (op === 'i--') return i--;
        return --i;
      });
      const [a, b] = vals;
      const swap = (op) => ({ 'i++': '++i', '++i': 'i++', 'i--': '--i', '--i': 'i--' })[op];
      // What it would print if every postfix were prefix and vice versa: the classic mix-up.
      let j = start;
      const flipped = ops.map(swap).map((op) => (op === 'i++' ? j++ : op === '++i' ? ++j : op === 'i--' ? j-- : --j));
      return {
        code: main([`int i = ${start};`, `int a = ${ops[0]};`, `int b = ${ops[1]};`, 'cout << a << " " << b << " " << i;']),
        expected: `${a} ${b} ${i}`,
        distractors: [`${flipped[0]} ${flipped[1]} ${j}`, `${flipped[0]} ${b} ${i}`, `${a} ${flipped[1]} ${i}`, `${a} ${b} ${start}`, `${start} ${start} ${i}`],
        explanation: `Postfix (i++, i--) gives the old value and then changes i. Prefix (++i, --i) changes i first and gives the new value. So a = ${a}, b = ${b}, and i ends at ${i}.`,
      };
    },
  }),
  T({
    id: 'cpp-map',
    difficulty: 'medium',
    topic: 'hashing',
    make(r) {
      const w = r.pick(REPEAT_WORDS);
      const letters = [...new Set(w)];
      const count = (c) => [...w].filter((x) => x === c).length;
      const loop = ['map<char, int> counts;', `for (char ch : string("${w}")) {`, '    counts[ch]++;', '}'];
      const kind = r.pick(['get', 'get', 'size', 'first']);
      if (kind === 'get') {
        const c = r.pick(letters);
        const n = count(c);
        return {
          code: main([...loop, `cout << counts['${c}'];`]),
          expected: String(n),
          distractors: [n + 1, n - 1 || n + 2, letters.length, w.length],
          explanation: `counts[ch] creates a missing key with the value 0, so ++ works from the first occurrence. '${c}' appears ${n} time${n === 1 ? '' : 's'} in "${w}".`,
        };
      }
      if (kind === 'size') {
        return {
          code: main([...loop, 'cout << counts.size();']),
          expected: String(letters.length),
          distractors: [w.length, letters.length + 1, letters.length - 1, w.length - letters.length],
          explanation: `The map holds one key per distinct letter (${letters.join(', ')}), so size() is ${letters.length}.`,
        };
      }
      const sorted = [...letters].sort();
      const first = sorted[0];
      return {
        code: main([...loop, 'cout << counts.begin()->first << " " << counts.begin()->second;']),
        expected: `${first} ${count(first)}`,
        distractors: [`${w[0]} ${count(w[0])}`, `${first} 1`, `${sorted.at(-1)} ${count(sorted.at(-1))}`, `${w[0]} 1`],
        explanation: `std::map keeps its keys sorted, so begin() is the smallest letter, '${first}', not the first one in the word. It appears ${count(first)} time${count(first) === 1 ? '' : 's'}. (unordered_map has no such order.)`,
      };
    },
  }),
  T({
    id: 'cpp-stack-queue',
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
          lines.push(`${name}.pop();`);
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
        code: main([queue ? 'queue<int> q;' : 'stack<int> st;', ...lines, queue ? 'cout << q.front() << " " << q.size();' : 'cout << st.top() << " " << st.size();']),
        expected: `${head} ${n}`,
        distractors: [`${other} ${n}`, `${head} ${n + 1}`, `${other} ${n + 1}`, `${head} ${n - 1}`],
        explanation: queue
          ? `queue::pop() removes the oldest element: first in, first out. Afterwards the queue holds ${items.join(', ')} (front first), so front() is ${head} and size() is ${n}.`
          : `stack::pop() removes the newest element: last in, first out. Afterwards it holds ${items.join(', ')} (bottom first), so top() is ${head} and size() is ${n}.`,
      };
    },
  }),
  T({
    id: 'cpp-recursion',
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
        code: main([`cout << f(${k});`], `int f(int n) {\n    if (n <= ${b}) return ${base};\n    return ${form.expr};\n}`),
        expected: String(f(k)),
        distractors: [f(k - 1), f(k + 1), f(k) + base, f(k) - 1],
        explanation: `Work up from the base case: ${trace.join(', ')}.`,
      };
    },
  }),
  T({
    id: 'cpp-pass-by',
    difficulty: 'medium',
    topic: 'references',
    make(r) {
      const n = r.int(1, 4);
      const a = r.distinctInts(n, 1, 9);
      const ref = r.bool();
      const calls = r.int(1, 3);
      const answer = ref ? n + calls : n;
      return {
        code: main(
          [`vector<int> v = {${a.join(', ')}};`, ...Array.from({ length: calls }, () => 'add(v);'), 'cout << v.size();'],
          `void add(vector<int>${ref ? '&' : ''} v) {\n    v.push_back(0);\n}`,
        ),
        expected: String(answer),
        distractors: [ref ? n : n + calls, answer + 1, n + 1 === answer ? n + 2 : n + 1, answer - 1 || answer + 2],
        explanation: ref
          ? `vector<int>& passes a reference, so add() changes the caller's vector. ${calls} call${calls === 1 ? '' : 's'} add ${calls} element${calls === 1 ? '' : 's'}: size ${answer}.`
          : `vector<int> without & passes a copy. add() grows its own copy, which is thrown away, so v keeps ${n} element${n === 1 ? '' : 's'}.`,
      };
    },
  }),

  // ------------------------------------------------------------------ hard
  T({
    id: 'cpp-fib',
    difficulty: 'hard',
    topic: 'recursion',
    make(r) {
      const classic = r.bool();
      const k = r.int(5, 12);
      const f = (n) => (n < 2 ? (classic ? n : 1) : f(n - 1) + f(n - 2));
      const g = (n) => (n < 2 ? (classic ? 1 : n) : g(n - 1) + g(n - 2));
      const seq = range(0, k + 1).map(f);
      return {
        code: main([`cout << f(${k});`], `int f(int n) {\n    if (n < 2) return ${classic ? 'n' : '1'};\n    return f(n - 1) + f(n - 2);\n}`),
        expected: String(f(k)),
        distractors: [f(k - 1), f(k + 1), g(k), f(k) + 1],
        explanation: `f(0) = ${f(0)} and f(1) = ${f(1)}, and every later value is the sum of the two before it: ${seq.join(', ')}. So f(${k}) = ${f(k)}.`,
      };
    },
  }),
  T({
    id: 'cpp-fib-calls',
    difficulty: 'hard',
    topic: 'recursion',
    make(r) {
      const k = r.int(3, 9);
      const calls = (n) => (n < 2 ? 1 : 1 + calls(n - 1) + calls(n - 2));
      const fib = (n) => (n < 2 ? n : fib(n - 1) + fib(n - 2));
      const seq = range(0, k + 1).map(calls);
      return {
        code: main([`f(${k});`, 'cout << calls;'], `int calls = 0;\n\nint f(int n) {\n    calls++;\n    if (n < 2) return n;\n    return f(n - 1) + f(n - 2);\n}`),
        expected: String(calls(k)),
        distractors: [k + 1, fib(k), 2 ** k, calls(k - 1), 2 * k - 1],
        explanation: `Every f(n) with n ≥ 2 makes two more calls, so calls(n) = 1 + calls(n − 1) + calls(n − 2), with calls(0) = calls(1) = 1. That gives ${seq.join(', ')}, so f(${k}) makes ${calls(k)} calls. Memoisation would cut this to ${k + 1}.`,
      };
    },
  }),
  T({
    id: 'cpp-nested-loops',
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
        code: main([`int n = ${n}, count = 0;`, `for (int i = ${start}; i < n; i++) {`, `    for (${inner.code}) {`, '        count++;', '    }', '}', 'cout << count;']),
        expected: String(total),
        distractors: [n * n, (n * (n - 1)) / 2, (n * (n + 1)) / 2, (n - 1) * (n - 1), total + n],
        explanation: `For i = ${start}…${n - 1} the inner loop runs ${per.join(' + ')} times, ${total} in total.${inner.count(0) === n && inner.count(1) === n ? '' : ' Triangular loops like this are still O(n²): about half of n × n.'}`,
      };
    },
  }),
  T({
    id: 'cpp-binary-search',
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
          `vector<int> a = {${a.join(', ')}};`,
          `int t = ${t}, lo = 0, hi = a.size() - 1, steps = 0;`,
          'while (lo <= hi) {',
          '    int mid = lo + (hi - lo) / 2;',
          '    steps++;',
          '    if (a[mid] == t) break;',
          '    if (a[mid] < t) lo = mid + 1;',
          '    else hi = mid - 1;',
          '}',
          'cout << steps;',
        ]),
        expected: String(steps),
        distractors: [steps + 1, steps - 1 || steps + 2, max, a.indexOf(t) + 1 || n],
        explanation: `It checks index ${mids.map((m) => `${m} (${a[m]})`).join(', then ')}${present ? `, where it finds ${t}` : `, and then lo passes hi because ${t} is not in the vector`}. That is ${steps} step${steps === 1 ? '' : 's'}. lo + (hi − lo) / 2 is the overflow-safe way to write (lo + hi) / 2. For ${n} items, binary search never needs more than ⌊log₂ ${n}⌋ + 1 = ${max}.`,
      };
    },
  }),
];
