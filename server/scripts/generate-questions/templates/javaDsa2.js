// DSA arena, Java path, set 2: everyday Java for data structures (ArrayList,
// arrays, String and StringBuilder, HashSet, TreeMap, ArrayDeque,
// PriorityQueue, Arrays and Collections) and the traps that are Java's own:
// remove(int) vs remove(Object), default array values, compound assignment
// casting silently, Math.round rounding half up, binarySearch's negative
// result, immutable strings, int overflow before widening to long, and
// equals/hashCode in hash sets. Snippets show `main` and any static helpers;
// the runner wraps them in `import java.util.*; public class Main { ... }`.
// Its own `set`, so the earlier generated questions stay byte-identical.
import { pyFloat, pyList } from '../lib.js';

const T = (o) => ({ arena: 'dsa', language: 'java', set: 'b2', ...o });
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const asc = (a) => [...a].sort((x, y) => x - y);
const ints = (r, n, lo, hi) => Array.from({ length: n }, () => r.int(lo, hi));
const main = (body, before = '') =>
  `${before ? `${before}\n\n` : ''}public static void main(String[] args) {\n${body.map((l) => (l ? `    ${l}` : '')).join('\n')}\n}`;
const println = (expr) => `System.out.println(${expr});`;
/** How Java prints a List or array via toString: [1, 2, 3]. */
const jl = pyList;
const int32 = (big) => Number(BigInt.asIntN(32, big));

const WORDS = ['banana', 'parallel', 'committee', 'balloon', 'success', 'referee', 'coffee', 'letter', 'kernel', 'socket'];
const SHORT = ['tree', 'graph', 'heap', 'stack', 'queue', 'array', 'trie', 'node', 'edge', 'loop', 'hash', 'set'];
const MIXED = ['Hello World 42', 'Java 21 Rocks', 'DSA in 30 Days', 'Top 10 Tips', 'Big O Notation', 'Ace The OA 2026'];

export const JAVA_DSA2_QUOTA = Object.freeze({ easy: 120, medium: 68, hard: 35 });

export const javaDsa2 = [
  // ======================================================================= EASY
  T({
    id: 'java2-arraylist-ops',
    difficulty: 'easy',
    topic: 'arrays',
    max: 15,
    make(r) {
      const vals = r.distinctInts(7, 10, 60);
      const start = vals.slice(0, 3);
      let a = [...start];
      let alt = [...start]; // add(i, v) and set(i, v) mixed up
      let prev = null;
      const lines = [];
      let vi = 3;
      for (let s = 0; s < 3; s++) {
        prev = [...a];
        const op = r.pick(['add', 'addAt', 'set', 'removeAt']);
        if (op === 'add') {
          const v = vals[vi++];
          lines.push(`list.add(${v});`);
          a.push(v);
          alt.push(v);
        } else if (op === 'addAt') {
          const v = vals[vi++];
          const i = r.int(0, a.length - 1);
          lines.push(`list.add(${i}, ${v});`);
          a.splice(i, 0, v);
          if (i < alt.length) alt[i] = v;
        } else if (op === 'set') {
          const v = vals[vi++];
          const i = r.int(0, a.length - 1);
          lines.push(`list.set(${i}, ${v});`);
          a[i] = v;
          alt.splice(i, 0, v);
        } else {
          if (a.length < 2) {
            s--;
            continue;
          }
          const i = r.int(0, a.length - 1);
          lines.push(`list.remove(${i});`);
          a.splice(i, 1);
          alt.splice(Math.min(i, alt.length - 1), 1);
        }
      }
      return {
        code: main([`List<Integer> list = new ArrayList<>(List.of(${start.join(', ')}));`, ...lines, println('list')]),
        expected: jl(a),
        distractors: [jl(alt), jl(prev), jl([...a].reverse()), jl(start), jl(asc(a))],
        explanation: `add(v) appends, add(i, v) inserts at index i and shifts the rest right, set(i, v) replaces index i, and remove(i) with an int removes by index. The list ends as ${jl(a)}.`,
      };
    },
  }),
  T({
    id: 'java2-array-defaults',
    difficulty: 'easy',
    topic: 'types',
    max: 12,
    make(r) {
      const n = r.int(2, 5);
      const kind = r.pick(['int', 'String', 'boolean', 'double', 'toString']);
      if (kind === 'toString') {
        const k = r.int(0, n - 1);
        const v = r.int(1, 9);
        const arr = Array(n).fill(0);
        arr[k] = v;
        return {
          code: main([`int[] a = new int[${n}];`, `a[${k}] = ${v};`, println('Arrays.toString(a)')]),
          expected: jl(arr),
          distractors: [jl(arr.map((x) => (x ? x : 'null'))), `[${v}]`, jl(Array(n).fill(v)), jl(Array(n + 1).fill(0).map((x, i) => (i === k ? v : x)))],
          explanation: `new int[${n}] fills every slot with 0, and Arrays.toString prints the contents. (Printing the array directly would show something like [I@1b6d3586.)`,
        };
      }
      const [decl, out, wrong] = {
        int: [`int[] a = new int[${n}];`, '0', ['null', 'undefined', '-1']],
        String: [`String[] a = new String[${n}];`, 'null', ['', '0', '""']],
        boolean: [`boolean[] a = new boolean[${n}];`, 'false', ['true', 'null', '0']],
        double: [`double[] a = new double[${n}];`, '0.0', ['0', 'null', 'NaN']],
      }[kind];
      const k = r.int(0, n - 1);
      return {
        code: main([decl, println(`a[${k}]`)]),
        expected: out,
        distractors: wrong,
        explanation: `Java fills new arrays with default values: 0 for int, 0.0 for double, false for boolean and null for objects like String. So a[${k}] is ${out}.`,
      };
    },
  }),
  T({
    id: 'java2-string-methods',
    difficulty: 'easy',
    topic: 'strings',
    max: 15,
    make(r) {
      const w = r.pick(WORDS);
      const kind = r.pick(['substring', 'charAt', 'indexOf', 'replace']);
      if (kind === 'substring') {
        const i = r.int(0, 3);
        const j = r.int(i + 2, Math.min(w.length, i + 5));
        const v = w.slice(i, j);
        return {
          code: main([`String s = "${w}";`, println(`s.substring(${i}, ${j})`)]),
          expected: v,
          distractors: [w.slice(i, j + 1), w.substr(i, j), w.slice(i + 1, j + 1), w.slice(i, i + j - i - 1)],
          explanation: `substring(begin, end) includes begin and stops before end, so it takes indices ${i} to ${j - 1}: "${v}". Unlike C++'s substr, the second number is an end index, not a length.`,
        };
      }
      if (kind === 'charAt') {
        const i = r.int(0, w.length - 1);
        return {
          code: main([`String s = "${w}";`, println(`s.length() + " " + s.charAt(${i})`)]),
          expected: `${w.length} ${w[i]}`,
          distractors: [`${w.length - 1} ${w[i]}`, `${w.length} ${w[i + 1] ?? w[0]}`, `${w.length} ${w.charCodeAt(i)}`, `${w.length + 1} ${w[i]}`],
          explanation: `length() is a method on String (arrays use the field .length). charAt(${i}) is the character at index ${i}, counting from 0: '${w[i]}'.`,
        };
      }
      if (kind === 'indexOf') {
        const reps = [...new Set(w)].filter((c) => w.split(c).length > 2);
        if (!reps.length) return this.make(r);
        const c = r.pick(reps);
        const absent = r.pick('qxzjv'.split('').filter((x) => !w.includes(x)));
        return {
          code: main([`String s = "${w}";`, println(`s.indexOf('${c}') + " " + s.lastIndexOf('${c}') + " " + s.indexOf('${absent}')`)]),
          expected: `${w.indexOf(c)} ${w.lastIndexOf(c)} -1`,
          distractors: [`${w.lastIndexOf(c)} ${w.indexOf(c)} -1`, `${w.indexOf(c)} ${w.lastIndexOf(c)} ${w.length}`, `${w.indexOf(c) + 1} ${w.lastIndexOf(c) + 1} 0`, `${w.indexOf(c)} ${w.lastIndexOf(c)} null`],
          explanation: `indexOf finds the first '${c}' (${w.indexOf(c)}), lastIndexOf the last (${w.lastIndexOf(c)}), and a missing character gives -1.`,
        };
      }
      const reps = [...new Set(w)].filter((c) => w.split(c).length > 2);
      if (!reps.length) return this.make(r);
      const c = r.pick(reps);
      const d = r.pick(['x', 'z', '_']);
      return {
        code: main([`String s = "${w}";`, `String t = s.replace('${c}', '${d}');`, println('s + " " + t')]),
        expected: `${w} ${w.split(c).join(d)}`,
        distractors: [`${w.split(c).join(d)} ${w.split(c).join(d)}`, `${w} ${w.replace(c, d)}`, `${w.split(c).join(d)} ${w}`, `${w} ${w.split(c).join('')}`],
        explanation: `replace swaps every '${c}' for '${d}' and returns a new string. Strings are immutable, so s itself still reads "${w}".`,
      };
    },
  }),
  T({
    id: 'java2-stringbuilder',
    difficulty: 'easy',
    topic: 'strings',
    max: 15,
    make(r) {
      const w = r.pick(SHORT);
      let s = w;
      const lines = [];
      const ops = r.sample(['append', 'insert', 'reverse', 'delete'], r.int(2, 3));
      for (const op of ops) {
        if (op === 'append') {
          const x = r.pick(['s', 'ed', '!', '42']);
          lines.push(`sb.append("${x}");`);
          s += x;
        } else if (op === 'insert') {
          const i = r.int(0, s.length);
          const x = r.pick(['#', '-', 'X']);
          lines.push(`sb.insert(${i}, "${x}");`);
          s = s.slice(0, i) + x + s.slice(i);
        } else if (op === 'reverse') {
          lines.push('sb.reverse();');
          s = [...s].reverse().join('');
        } else {
          const i = r.int(0, s.length - 1);
          lines.push(`sb.deleteCharAt(${i});`);
          s = s.slice(0, i) + s.slice(i + 1);
        }
      }
      return {
        code: main([`StringBuilder sb = new StringBuilder("${w}");`, ...lines, println('sb + " " + sb.length()')]),
        expected: `${s} ${s.length}`,
        distractors: [`${w} ${w.length}`, `${[...s].reverse().join('')} ${s.length}`, `${s} ${s.length + 1}`, `${s} ${w.length}`],
        explanation: `Unlike String, a StringBuilder changes in place: ${lines.map((l) => l.replace(/^sb\./, '').replace(/;$/, '')).join(', then ')} gives "${s}" (${s.length} characters). Building strings in a loop with StringBuilder is O(n) instead of O(n²).`,
      };
    },
  }),
  T({
    id: 'java2-math',
    difficulty: 'easy',
    topic: 'arithmetic',
    max: 15,
    make(r) {
      const kind = r.pick(['pow', 'sqrt', 'round', 'round', 'abs']);
      if (kind === 'pow') {
        const a = r.int(2, 5);
        const b = r.int(2, 4);
        return {
          code: main([println(`Math.pow(${a}, ${b})`)]),
          expected: pyFloat(a ** b),
          distractors: [String(a ** b), String(a * b), pyFloat(a * b), String(a ^ b)],
          explanation: `Math.pow always returns a double, so it prints ${pyFloat(a ** b)}, with a decimal point. Cast with (int) or (long) for a whole number.`,
        };
      }
      if (kind === 'sqrt') {
        const n = r.int(2, 12);
        return {
          code: main([println(`Math.sqrt(${n * n}) + Math.abs(-${n})`)]),
          expected: pyFloat(2 * n),
          distractors: [String(2 * n), pyFloat(n), `${pyFloat(n)}${n}`, String(n * n + n)],
          explanation: `Math.sqrt(${n * n}) is the double ${pyFloat(n)}; adding the int ${n} promotes it to double too, so the result prints as ${pyFloat(2 * n)}.`,
        };
      }
      if (kind === 'round') {
        const x = r.int(1, 9) + r.pick([0.5, 0.5, 0.4, 0.6]);
        const neg = r.bool();
        const v = neg ? -x : x;
        const res = Math.round(v);
        const away = Math.sign(v) * Math.round(Math.abs(v));
        return {
          code: main([println(`Math.round(${v})`)]),
          expected: String(res),
          distractors: [String(away === res ? res - 1 : away), String(Math.trunc(v)), pyFloat(res), String(res + 1)],
          explanation: `Math.round(x) is the floor of x + 0.5: it rounds to the nearest whole number, and a half always goes up (towards +∞). Math.round(${v}) = ${res}.${neg && x % 1 === 0.5 ? ` That is why −${x} becomes ${res}, not ${res - 1}.` : ''} It returns a long, so there is no ".0".`,
        };
      }
      const a = r.int(-20, -1);
      const b = r.int(1, 20);
      return {
        code: main([`int a = ${a}, b = ${b};`, println('Math.max(Math.abs(a), b) + " " + Math.min(a, b)')]),
        expected: `${Math.max(-a, b)} ${Math.min(a, b)}`,
        distractors: [`${Math.max(a, b)} ${Math.min(a, b)}`, `${Math.max(-a, b)} ${Math.min(-a, b)}`, `${Math.min(-a, b)} ${Math.min(a, b)}`, `${Math.max(-a, b)} ${Math.max(a, b)}`],
        explanation: `Math.abs(${a}) is ${-a}, so the max is ${Math.max(-a, b)}; the smaller of ${a} and ${b} is ${Math.min(a, b)}.`,
      };
    },
  }),
  T({
    id: 'java2-while-loop',
    difficulty: 'easy',
    topic: 'loops',
    max: 12,
    make(r) {
      const kind = r.pick(['halve', 'digits', 'reverse']);
      if (kind === 'halve') {
        const n = r.int(5, 300);
        let c = 0;
        for (let x = n; x > 0; x = Math.floor(x / 2)) c++;
        return {
          code: main([`int n = ${n}, count = 0;`, 'while (n > 0) {', '    n /= 2;', '    count++;', '}', println('count')]),
          expected: String(c),
          distractors: [c + 1, c - 1, Math.floor(n / 2), Math.ceil(Math.log2(n)) === c ? c + 2 : Math.ceil(Math.log2(n))],
          explanation: `int division drops the fraction, so ${n} halves down to 0 in ${c} steps, one per bit of ${n} (${n.toString(2)}).`,
        };
      }
      const n = r.int(100, 99999);
      const ds = String(n).split('').map(Number);
      if (kind === 'digits') {
        const s = sum(ds);
        return {
          code: main([`int n = ${n}, total = 0;`, 'while (n > 0) {', '    total += n % 10;', '    n /= 10;', '}', println('total')]),
          expected: String(s),
          distractors: [ds.length, s - ds[ds.length - 1], s + ds[0], n % 10],
          explanation: `n % 10 is the last digit and n /= 10 drops it: ${ds.join(' + ')} = ${s}.`,
        };
      }
      const rev = Number([...String(n)].reverse().join(''));
      if (String(n).endsWith('0')) return this.make(r);
      return {
        code: main([`int n = ${n}, rev = 0;`, 'while (n > 0) {', '    rev = rev * 10 + n % 10;', '    n /= 10;', '}', println('rev')]),
        expected: String(rev),
        distractors: [String(n), String(sum(ds)), [...String(n)].reverse().join('') + '0', String(Math.floor(rev / 10))],
        explanation: `Each step moves the last digit of n onto the end of rev: ${n} reversed is ${rev}.`,
      };
    },
  }),
  T({
    id: 'java2-arrays-sort',
    difficulty: 'easy',
    topic: 'sorting',
    max: 15,
    make(r) {
      const a = r.distinctInts(r.int(5, 6), 1, 50);
      const kind = r.pick(['full', 'range', 'reverse']);
      if (kind === 'full') {
        return {
          code: main([`int[] a = {${a.join(', ')}};`, 'Arrays.sort(a);', println('Arrays.toString(a)')]),
          expected: jl(asc(a)),
          distractors: [jl(a), jl(asc(a).reverse()), jl([...a].sort()), jl([...a].reverse())],
          explanation: `Arrays.sort sorts an int[] in place, ascending: ${jl(asc(a))}. For primitives it uses a dual-pivot quicksort, O(n log n) on average.`,
        };
      }
      if (kind === 'range') {
        const from = r.int(0, 2);
        const to = r.int(from + 2, a.length);
        const res = [...a.slice(0, from), ...asc(a.slice(from, to)), ...a.slice(to)];
        if (jl(res) === jl(a) || jl(res) === jl(asc(a))) return this.make(r);
        return {
          code: main([`int[] a = {${a.join(', ')}};`, `Arrays.sort(a, ${from}, ${to});`, println('Arrays.toString(a)')]),
          expected: jl(res),
          distractors: [jl(asc(a)), jl([...a.slice(0, from), ...asc(a.slice(from, to + 1)), ...a.slice(to + 1)]), jl(a), jl([...a.slice(0, from + 1), ...asc(a.slice(from + 1, to)), ...a.slice(to)])],
          explanation: `Arrays.sort(a, ${from}, ${to}) sorts only indices ${from} to ${to - 1} (the end is exclusive); the rest stay put: ${jl(res)}.`,
        };
      }
      return {
        code: main([`Integer[] a = {${a.join(', ')}};`, 'Arrays.sort(a, Collections.reverseOrder());', println('Arrays.toString(a)')]),
        expected: jl(asc(a).reverse()),
        distractors: [jl(asc(a)), jl([...a].reverse()), jl(a), jl([...a].sort().reverse())],
        explanation: `Collections.reverseOrder() is a comparator for descending order. It needs Integer[] (objects); a plain int[] can't take a comparator. Result: ${jl(asc(a).reverse())}.`,
      };
    },
  }),
  T({
    id: 'java2-compound-cast',
    difficulty: 'easy',
    topic: 'operators',
    max: 12,
    make(r) {
      const kind = r.pick(['plusDouble', 'timesDouble', 'charPlus', 'shortCircuit']);
      if (kind === 'plusDouble') {
        const x = r.int(2, 20);
        const d = r.pick([0.5, 1.5, 2.7, 3.9, 0.9]);
        const v = Math.trunc(x + d);
        return {
          code: main([`int x = ${x};`, `x += ${d};`, println('x')]),
          expected: String(v),
          distractors: [pyFloat(x + d), String(Math.round(x + d) === v ? v + 1 : Math.round(x + d)), 'compile error', String(x)],
          explanation: `x += ${d} compiles because compound assignment includes a hidden cast: it means x = (int) (x + ${d}). The double ${pyFloat(x + d)} is truncated to ${v}. (x = x + ${d} without a cast would not compile.)`,
        };
      }
      if (kind === 'timesDouble') {
        const x = r.int(3, 21);
        const m = r.pick([1.5, 2.5, 0.5]);
        const v = Math.trunc(x * m);
        if (x * m === v) return this.make(r);
        return {
          code: main([`int x = ${x};`, `x *= ${m};`, println('x')]),
          expected: String(v),
          distractors: [pyFloat(x * m), String(v + 1), 'compile error', String(x)],
          explanation: `x *= ${m} is x = (int) (x * ${m}): ${pyFloat(x * m)} is cut down to ${v}. Compound operators narrow silently.`,
        };
      }
      if (kind === 'charPlus') {
        const k = r.int(1, 10);
        const c = String.fromCharCode(97 + k);
        return {
          code: main(["char c = 'a';", `c += ${k};`, println('c')]),
          expected: c,
          distractors: [String(97 + k), 'compile error', String.fromCharCode(98 + k), `a${k}`],
          explanation: `c += ${k} adds to the character code and casts back to char, so 'a' (97) becomes ${97 + k}, printed as '${c}'. Writing c = c + ${k} would not compile, because c + ${k} is an int.`,
        };
      }
      const a = r.int(0, 3);
      const b = r.int(1, 5);
      return {
        code: main([`int a = ${a}, b = ${b};`, 'if (a != 0 && b / a > 1) b++;', 'if (a == 0 || b++ > 0) b += 10;', println('a + " " + b')]),
        expected: (() => {
          let bb = b;
          if (a !== 0 && Math.trunc(bb / a) > 1) bb++;
          if (a === 0 || bb++ > 0) bb += 10;
          return `${a} ${bb}`;
        })(),
        distractors: (() => {
          let bb = b;
          if (a !== 0 && Math.trunc(bb / a) > 1) bb++;
          const base = bb;
          return [`${a} ${base + 11}`, `${a} ${base + 10 - (a === 0 ? -1 : 1)}`, a === 0 ? 'ArithmeticException' : `${a} ${base}`, `${a} ${b + 10}`];
        })(),
        explanation: `&& and || short-circuit: the right side runs only when it can still change the answer. ${a === 0 ? 'With a = 0, a != 0 is false, so b / a (which would throw ArithmeticException) never runs; and a == 0 is true, so b++ is skipped too.' : 'Here a is not 0, so b / a runs, and in the second test a == 0 is false, so b++ runs before b += 10.'}`,
      };
    },
  }),
  T({
    id: 'java2-foreach-copy',
    difficulty: 'easy',
    topic: 'references',
    max: 12,
    make(r) {
      const a = r.distinctInts(r.int(3, 5), 1, 9);
      const op = r.pick([
        ['x *= 2', '*= 2', (x) => x * 2],
        ['x += 10', '+= 10', (x) => x + 10],
        ['x = 0', '= 0', () => 0],
      ]);
      const indexed = r.bool(0.4);
      const after = indexed ? a.map(op[2]) : a;
      return {
        code: main([`int[] a = {${a.join(', ')}};`, indexed ? `for (int i = 0; i < a.length; i++) a[i] ${op[1]};` : `for (int x : a) ${op[0]};`, println('Arrays.toString(a)')]),
        expected: jl(after),
        distractors: [jl(indexed ? a : a.map(op[2])), jl(after.slice(0, -1)), jl([...after].reverse()), jl(a.map((x, i) => (i === 0 ? op[2](x) : x)))],
        explanation: indexed
          ? `Writing through a[i] changes the array itself: ${jl(after)}.`
          : `In for (int x : a), x is a copy of each element, so changing x leaves the array as it was: ${jl(a)}. Use an index loop to modify the array.`,
      };
    },
  }),
  T({
    id: 'java2-hashset',
    difficulty: 'easy',
    topic: 'hashing',
    max: 12,
    make(r) {
      const a = ints(r, 6, 1, 9);
      const u = new Set(a);
      if (u.size === 6) return this.make(r);
      const kind = r.pick(['addReturn', 'size', 'contains']);
      if (kind === 'addReturn') {
        const x = r.pick(a);
        const y = r.pick([10, 11, 12]);
        return {
          code: main([`Set<Integer> set = new HashSet<>(List.of(${[...u].join(', ')}));`, println(`set.add(${x}) + " " + set.add(${y}) + " " + set.size()`)]),
          expected: `false true ${u.size + 1}`,
          distractors: [`true true ${u.size + 2}`, `false true ${u.size + 2}`, `true false ${u.size + 1}`, `false false ${u.size}`],
          explanation: `add returns false when the value is already there (${x}) and true when it is new (${y}), so only one element is added: size ${u.size + 1}.`,
        };
      }
      if (kind === 'size') {
        return {
          code: main([`int[] a = {${a.join(', ')}};`, 'Set<Integer> set = new HashSet<>();', 'for (int x : a) set.add(x);', println('a.length + " " + set.size()')]),
          expected: `6 ${u.size}`,
          distractors: [`${u.size} 6`, '6 6', `6 ${u.size + 1}`, `6 ${6 - u.size}`],
          explanation: `A set keeps each value once, so the ${6 - u.size} repeat(s) are ignored: ${u.size} distinct values out of 6.`,
        };
      }
      const x = r.pick(a);
      let y;
      do y = r.int(1, 9);
      while (u.has(y));
      return {
        code: main([`Set<Integer> set = new HashSet<>(List.of(${[...u].join(', ')}));`, `set.remove(${x});`, println(`set.contains(${x}) + " " + set.contains(${y}) + " " + set.size()`)]),
        expected: `false false ${u.size - 1}`,
        distractors: [`true false ${u.size - 1}`, `false false ${u.size}`, `true true ${u.size}`, `false true ${u.size - 1}`],
        explanation: `${x} was removed and ${y} was never added, so both contains checks are false; the set has ${u.size - 1} elements left. contains is O(1) on average in a HashSet.`,
      };
    },
  }),
  T({
    id: 'java2-treemap',
    difficulty: 'easy',
    topic: 'hashing',
    max: 15,
    make(r) {
      const w = r.pick(WORDS);
      const counts = new Map();
      for (const c of w) counts.set(c, (counts.get(c) ?? 0) + 1);
      const keys = [...counts.keys()].sort();
      const head = [`String s = "${w}";`, 'TreeMap<Character, Integer> m = new TreeMap<>();', 'for (char c : s.toCharArray()) m.put(c, m.getOrDefault(c, 0) + 1);'];
      if (keys.length <= 6 && r.bool()) {
        const show = (ks) => `{${ks.map((k) => `${k}=${counts.get(k)}`).join(', ')}}`;
        return {
          code: main([...head, println('m')]),
          expected: show(keys),
          distractors: [show([...counts.keys()]), `{${keys.map((k) => `${k}=1`).join(', ')}}`, show([...keys].reverse()), `{${keys.map((k) => `${k}:${counts.get(k)}`).join(', ')}}`],
          explanation: `getOrDefault(c, 0) + 1 counts each character. A TreeMap keeps keys sorted, so it prints in alphabetical order as {key=value, …}: ${show(keys)}.`,
        };
      }
      const absent = r.pick('qxzjv'.split('').filter((x) => !w.includes(x)));
      return {
        code: main([...head, println(`m.firstKey() + " " + m.lastKey() + " " + m.getOrDefault('${absent}', 0)`)]),
        expected: `${keys[0]} ${keys.at(-1)} 0`,
        distractors: [`${w[0]} ${w.at(-1)} 0`, `${keys[0]} ${keys.at(-1)} null`, `${keys.at(-1)} ${keys[0]} 0`, `${keys[0]} ${keys.at(-1)} 1`],
        explanation: `firstKey and lastKey are the smallest and largest keys of the sorted map ('${keys[0]}' and '${keys.at(-1)}'). getOrDefault returns 0 for the missing '${absent}' (get would return null).`,
      };
    },
  }),
  T({
    id: 'java2-char-count',
    difficulty: 'easy',
    topic: 'strings',
    max: 12,
    make(r) {
      const s = r.pick(MIXED);
      const kind = r.pick(['upper', 'digit', 'letter']);
      const fn = { upper: 'isUpperCase', digit: 'isDigit', letter: 'isLetter' }[kind];
      const test = { upper: (c) => /[A-Z]/.test(c), digit: (c) => /[0-9]/.test(c), letter: (c) => /[A-Za-z]/.test(c) }[kind];
      const c = [...s].filter(test).length;
      const spaces = [...s].filter((x) => x === ' ').length;
      return {
        code: main([`String s = "${s}";`, 'int count = 0;', `for (char c : s.toCharArray()) if (Character.${fn}(c)) count++;`, println('count + " " + s.length()')]),
        expected: `${c} ${s.length}`,
        distractors: [`${c + 1} ${s.length}`, `${c} ${s.length - spaces}`, `${s.length - c} ${s.length}`, `${c - 1 || c + 2} ${s.length}`],
        explanation: `Character.${fn} is true for ${c} character(s) of "${s}". length() counts every character, spaces included: ${s.length}.`,
      };
    },
  }),

  // ===================================================================== MEDIUM
  T({
    id: 'java2-list-remove',
    difficulty: 'medium',
    topic: 'arrays',
    max: 10,
    make(r) {
      const a = r.distinctInts(5, 0, 6);
      const x = r.pick(a.filter((v) => v < 5 && a.indexOf(v) !== v));
      if (x === undefined) return this.make(r);
      const byIndex = r.bool();
      const res = byIndex ? a.filter((_, i) => i !== x) : a.filter((v) => v !== x);
      const other = byIndex ? a.filter((v) => v !== x) : a.filter((_, i) => i !== x);
      return {
        code: main([`List<Integer> list = new ArrayList<>(List.of(${a.join(', ')}));`, byIndex ? `list.remove(${x});` : `list.remove(Integer.valueOf(${x}));`, println('list')]),
        expected: jl(res),
        distractors: [jl(other), jl(a), jl(a.slice(0, -1)), jl(a.filter((_, i) => i !== x + 1))],
        explanation: byIndex
          ? `remove(${x}) with an int literal calls remove(int index), so it removes the element at index ${x} (the value ${a[x]}), not the value ${x}.`
          : `remove(Integer.valueOf(${x})) passes an object, so it calls remove(Object) and removes the value ${x}. With a plain int it would remove index ${x} instead.`,
      };
    },
  }),
  T({
    id: 'java2-priorityqueue',
    difficulty: 'medium',
    topic: 'heaps',
    max: 12,
    make(r) {
      const a = r.distinctInts(r.int(5, 6), 1, 50);
      const max = r.bool(0.4);
      const order = max ? asc(a).reverse() : asc(a);
      return {
        code: main([max ? 'PriorityQueue<Integer> pq = new PriorityQueue<>(Collections.reverseOrder());' : 'PriorityQueue<Integer> pq = new PriorityQueue<>();', `for (int x : new int[] {${a.join(', ')}}) pq.offer(x);`, 'int first = pq.poll();', 'int second = pq.poll();', println('first + " " + second + " " + pq.peek() + " " + pq.size()')]),
        expected: `${order[0]} ${order[1]} ${order[2]} ${a.length - 2}`,
        distractors: [`${order.at(-1)} ${order.at(-2)} ${order.at(-3)} ${a.length - 2}`, `${a[0]} ${a[1]} ${a[2]} ${a.length - 2}`, `${order[0]} ${order[1]} ${order[2]} ${a.length - 3}`, `${order[0]} ${order[1]} ${order[1]} ${a.length - 2}`],
        explanation: max
          ? `Collections.reverseOrder() turns the PriorityQueue into a max-heap, so poll() returns ${order[0]}, then ${order[1]}; peek() shows ${order[2]} without removing it.`
          : `Java's PriorityQueue is a min-heap by default (the opposite of C++'s priority_queue): poll() returns ${order[0]}, then ${order[1]}; peek() shows ${order[2]} without removing it.`,
      };
    },
  }),
  T({
    id: 'java2-deque',
    difficulty: 'medium',
    topic: 'deque',
    max: 12,
    make(r) {
      const vals = r.distinctInts(8, 1, 40);
      const d = [];
      const lines = [];
      let vi = 0;
      for (let s = 0; s < 6; s++) {
        const op = d.length >= 2 ? r.pick(['push', 'offerLast', 'pop', 'pollLast', 'offerFirst']) : r.pick(['push', 'offerLast', 'offerFirst']);
        if (op === 'push' || op === 'offerFirst') {
          const x = vals[vi++];
          lines.push(`d.${op}(${x});`);
          d.unshift(x);
        } else if (op === 'offerLast') {
          const x = vals[vi++];
          lines.push(`d.offerLast(${x});`);
          d.push(x);
        } else if (op === 'pop') {
          lines.push('d.pop();');
          d.shift();
        } else {
          lines.push('d.pollLast();');
          d.pop();
        }
      }
      if (d.length < 2) return this.make(r);
      return {
        code: main(['Deque<Integer> d = new ArrayDeque<>();', ...lines, println('d')]),
        expected: jl(d),
        distractors: [jl([...d].reverse()), jl(d.slice(1)), jl([vals[0], ...d.slice(1)]), jl(asc(d))],
        explanation: `ArrayDeque's push and pop work at the front (the head), like a stack; offerLast and pollLast work at the back. Printing goes from head to tail: ${jl(d)}. Prefer ArrayDeque over the old Stack class.`,
      };
    },
  }),
  T({
    id: 'java2-binarysearch',
    difficulty: 'medium',
    topic: 'searching',
    max: 12,
    make(r) {
      const a = asc(r.distinctInts(r.int(6, 8), 1, 40));
      const present = r.bool(0.5);
      let x;
      if (present) x = r.pick(a);
      else do x = r.int(0, 41);
      while (a.includes(x));
      const ins = a.filter((v) => v < x).length;
      const v = present ? a.indexOf(x) : -ins - 1;
      return {
        code: main([`int[] a = {${a.join(', ')}};`, println(`Arrays.binarySearch(a, ${x})`)]),
        expected: String(v),
        distractors: present ? [String(v + 1), '-1', String(-v - 1), String(a.length - 1 - v)] : ['-1', String(ins), String(-ins), String(-ins - 2)],
        explanation: present
          ? `${x} is in the sorted array, so binarySearch returns its index, ${v}.`
          : `${x} is missing. binarySearch returns −(insertion point) − 1, where the insertion point (${ins}) is where ${x} would go. So −${ins} − 1 = ${v}; the −1 keeps "missing at index 0" negative.`,
      };
    },
  }),
  T({
    id: 'java2-immutable',
    difficulty: 'medium',
    topic: 'strings',
    max: 10,
    make(r) {
      const w = r.pick(SHORT);
      const kind = r.pick(['upper', 'concat', 'assign']);
      const add = r.pick(['s', 'ed', '!']);
      if (kind === 'upper') {
        return {
          code: main([`String s = "${w}";`, 's.toUpperCase();', `s.concat("${add}");`, println('s')]),
          expected: w,
          distractors: [w.toUpperCase() + add, w.toUpperCase(), w + add, 'null'],
          explanation: `Strings are immutable. toUpperCase and concat return new strings, and here the results are thrown away, so s is still "${w}".`,
        };
      }
      if (kind === 'concat') {
        return {
          code: main([`String s = "${w}";`, `String t = s.concat("${add}").toUpperCase();`, println('s + " " + t')]),
          expected: `${w} ${(w + add).toUpperCase()}`,
          distractors: [`${(w + add).toUpperCase()} ${(w + add).toUpperCase()}`, `${w} ${w.toUpperCase() + add}`, `${w + add} ${(w + add).toUpperCase()}`, `${w} ${w + add}`],
          explanation: `Each call returns a new string: concat makes "${w + add}" and toUpperCase makes "${(w + add).toUpperCase()}", which is stored in t. s is unchanged.`,
        };
      }
      return {
        code: main([`String s = "${w}";`, 'String t = s;', `s = s + "${add}";`, println('s + " " + t + " " + (s == t)')]),
        expected: `${w + add} ${w} false`,
        distractors: [`${w + add} ${w + add} true`, `${w + add} ${w} true`, `${w} ${w} true`, `${w + add} ${w + add} false`],
        explanation: `s + "${add}" builds a new String object and points s at it; t still refers to the old "${w}". They are different objects, so s == t is false.`,
      };
    },
  }),
  T({
    id: 'java2-comparator',
    difficulty: 'medium',
    topic: 'sorting',
    max: 12,
    make(r) {
      const w = r.sample(SHORT, 5);
      const kind = r.pick(['len', 'lenThen', 'rev']);
      let res;
      let call;
      if (kind === 'len') {
        res = [...w].sort((a, b) => a.length - b.length);
        call = 'words.sort(Comparator.comparingInt(String::length));';
      } else if (kind === 'lenThen') {
        res = [...w].sort((a, b) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0));
        call = 'words.sort(Comparator.comparingInt(String::length).thenComparing(Comparator.naturalOrder()));';
      } else {
        res = [...w].sort((a, b) => b.length - a.length);
        call = 'words.sort(Comparator.comparingInt(String::length).reversed());';
      }
      const plain = [...w].sort();
      return {
        code: main([`List<String> words = new ArrayList<>(List.of(${w.map((x) => `"${x}"`).join(', ')}));`, call, println('words')]),
        expected: `[${res.join(', ')}]`,
        distractors: [`[${plain.join(', ')}]`, `[${w.join(', ')}]`, `[${[...res].reverse().join(', ')}]`, `[${[...w].sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).join(', ')}]`, `[${[...w].sort((a, b) => b.length - a.length || (a < b ? -1 : 1)).join(', ')}]`],
        explanation:
          kind === 'lenThen'
            ? `comparingInt(String::length) sorts by length, and thenComparing breaks ties alphabetically: [${res.join(', ')}].`
            : `List.sort is a stable merge sort (TimSort), so words of equal length keep their original order. ${kind === 'rev' ? 'reversed() flips the comparator to longest first, and ties still stay in their original order' : 'Sorted by length'}: [${res.join(', ')}].`,
      };
    },
  }),
  T({
    id: 'java2-2d-array',
    difficulty: 'medium',
    topic: 'arrays',
    max: 10,
    make(r) {
      const kind = r.pick(['diag', 'jagged']);
      if (kind === 'diag') {
        const n = r.int(3, 4);
        const g = Array.from({ length: n }, () => ints(r, n, 1, 9));
        const d1 = sum(g.map((row, i) => row[i]));
        const d2 = sum(g.map((row, i) => row[n - 1 - i]));
        return {
          code: main([`int[][] g = {${g.map((row) => `{${row.join(', ')}}`).join(', ')}};`, 'int d1 = 0, d2 = 0;', 'for (int i = 0; i < g.length; i++) {', '    d1 += g[i][i];', '    d2 += g[i][g.length - 1 - i];', '}', println('d1 + " " + d2')]),
          expected: `${d1} ${d2}`,
          distractors: [`${d2} ${d1}`, `${d1} ${d1}`, `${sum(g[0])} ${d2}`, `${d1 + d2} 0`],
          explanation: `g[i][i] walks the main diagonal (${g.map((row, i) => row[i]).join(' + ')} = ${d1}); g[i][n − 1 − i] walks the other one (${g.map((row, i) => row[n - 1 - i]).join(' + ')} = ${d2}).`,
        };
      }
      const lens = ints(r, 3, 1, 4);
      return {
        code: main([`int[][] g = new int[3][];`, ...lens.map((l, i) => `g[${i}] = new int[${l}];`), println('g.length + " " + g[0].length + " " + g[2].length')]),
        expected: `3 ${lens[0]} ${lens[2]}`,
        distractors: [`${sum(lens)} ${lens[0]} ${lens[2]}`, `3 ${lens[2]} ${lens[0]}`, `3 3 3`, `3 ${Math.max(...lens)} ${Math.max(...lens)}`],
        explanation: `A 2D array in Java is an array of arrays, so rows can have different lengths (a jagged array). g.length counts rows (3); each g[i].length is that row's own length.`,
      };
    },
  }),
  T({
    id: 'java2-window',
    difficulty: 'medium',
    topic: 'sliding-window',
    max: 10,
    make(r) {
      const w = r.pick(['abcabcbb', 'pwwkew', 'bbbbb', 'dvdf', 'abba', 'tmmzuxt', 'aab', 'abcdeafg', 'geeksforgeeks', 'anviaj', 'ohvhjdml', 'cdd']);
      let best = 0;
      let l = 0;
      const last = new Map();
      for (let i = 0; i < w.length; i++) {
        if (last.has(w[i]) && last.get(w[i]) >= l) l = last.get(w[i]) + 1;
        last.set(w[i], i);
        best = Math.max(best, i - l + 1);
      }
      const distinct = new Set(w).size;
      return {
        code: main([`String s = "${w}";`, 'Map<Character, Integer> last = new HashMap<>();', 'int best = 0, left = 0;', 'for (int i = 0; i < s.length(); i++) {', '    char c = s.charAt(i);', '    if (last.containsKey(c) && last.get(c) >= left) left = last.get(c) + 1;', '    last.put(c, i);', '    best = Math.max(best, i - left + 1);', '}', println('best')]),
        expected: String(best),
        distractors: [String(distinct === best ? best + 1 : distinct), String(best + 1), String(best - 1 || best + 2), String(w.length)],
        explanation: `The window [left, i] never holds a repeated character: when c was last seen inside it, left jumps just past that spot. The longest such window in "${w}" has length ${best}. Each index is visited once, so this is O(n).`,
      };
    },
  }),

  // ======================================================================= HARD
  T({
    id: 'java2-memo',
    difficulty: 'hard',
    topic: 'dynamic-programming',
    max: 8,
    make(r) {
      const k = r.int(10, 80);
      const memo = new Map();
      let calls = 0;
      const f = (n) => {
        calls++;
        if (n < 2) return BigInt(n);
        if (memo.has(n)) return memo.get(n);
        const v = f(n - 1) + f(n - 2);
        memo.set(n, v);
        return v;
      };
      const v = f(k);
      const overflow = v > 2147483647n;
      return {
        code: main([println(`f(${k}) + " " + calls`)], 'static long[] memo = new long[100];\nstatic int calls = 0;\n\nstatic long f(int n) {\n    calls++;\n    if (n < 2) return n;\n    if (memo[n] != 0) return memo[n];\n    return memo[n] = f(n - 1) + f(n - 2);\n}'),
        expected: `${v} ${calls}`,
        distractors: [`${v} 0`, `${v} ${k + 1}`, overflow ? `${int32(v)} ${calls}` : `${v} ${calls + 1}`, `${v} ${calls - 1}`],
        explanation: `Java evaluates the operands of + from left to right, so f(${k}) finishes before calls is read (C++14 makes no such promise). Counting cache hits too, that is ${calls} calls. long holds f(${k}) = ${v}${overflow ? '; an int would overflow' : ''}.`,
      };
    },
  }),
  T({
    id: 'java2-long-overflow',
    difficulty: 'hard',
    topic: 'arithmetic',
    max: 8,
    make(r) {
      const kind = r.pick(['assign', 'assign', 'absMin']);
      if (kind === 'absMin') {
        return {
          code: main(['int m = Integer.MIN_VALUE;', println('Math.abs(m) + " " + Math.abs((long) m)')]),
          expected: '-2147483648 2147483648',
          distractors: ['2147483648 2147483648', '2147483647 2147483648', '-2147483648 -2147483648', 'ArithmeticException'],
          explanation: 'int runs from −2147483648 to 2147483647, so +2147483648 does not fit: Math.abs(Integer.MIN_VALUE) overflows back to itself. As a long it works. (Math.absExact would throw instead.)',
        };
      }
      const a = r.int(50000, 99999);
      const b = r.int(50000, 99999);
      const exact = BigInt(a) * BigInt(b);
      const wrapped = int32(exact);
      return {
        code: main([`long x = ${a} * ${b};`, `long y = ${a}L * ${b};`, println('x + " " + y')]),
        expected: `${wrapped} ${exact}`,
        distractors: [`${exact} ${exact}`, `${wrapped} ${wrapped}`, `${exact} ${wrapped}`, `${2 ** 31 - 1} ${exact}`],
        explanation: `${a} * ${b} multiplies two ints, so it overflows to ${wrapped} before being widened to long. Making one operand a long (${a}L) does the multiplication in 64 bits: ${exact}.`,
      };
    },
  }),
  T({
    id: 'java2-bfs',
    difficulty: 'hard',
    topic: 'graphs',
    max: 8,
    make(r) {
      const n = 6;
      const edges = [];
      const has = (u, v) => edges.some(([a, b]) => (a === u && b === v) || (a === v && b === u));
      const order = [0, ...r.shuffle([1, 2, 3, 4, 5])];
      for (let i = 1; i < n; i++) edges.push([order[r.int(0, i - 1)], order[i]]);
      for (let g = 0; edges.length < 7 && g < 100; g++) {
        const u = r.int(0, n - 1);
        const v = r.int(0, n - 1);
        if (u !== v && !has(u, v)) edges.push([u, v]);
      }
      const E = r.shuffle(edges);
      const adj = Array.from({ length: n }, () => []);
      for (const [u, v] of E) {
        adj[u].push(v);
        adj[v].push(u);
      }
      const dist = Array(n).fill(-1);
      dist[0] = 0;
      const q = [0];
      while (q.length) {
        const u = q.shift();
        for (const v of adj[u]) if (dist[v] === -1) {
          dist[v] = dist[u] + 1;
          q.push(v);
        }
      }
      const t = r.pick(dist.map((d, i) => (d >= 2 ? i : null)).filter((x) => x !== null));
      if (t === undefined) return this.make(r);
      return {
        code: main([`int[][] edges = {${E.map(([u, v]) => `{${u}, ${v}}`).join(', ')}};`, 'List<List<Integer>> adj = new ArrayList<>();', 'for (int i = 0; i < 6; i++) adj.add(new ArrayList<>());', 'for (int[] e : edges) {', '    adj.get(e[0]).add(e[1]);', '    adj.get(e[1]).add(e[0]);', '}', 'int[] dist = new int[6];', 'Arrays.fill(dist, -1);', 'dist[0] = 0;', 'Deque<Integer> q = new ArrayDeque<>(List.of(0));', 'while (!q.isEmpty()) {', '    int u = q.poll();', '    for (int v : adj.get(u))', '        if (dist[v] == -1) { dist[v] = dist[u] + 1; q.offer(v); }', '}', println('Arrays.toString(dist)')]),
        expected: jl(dist),
        distractors: [jl(dist.map((d) => (d > 0 ? d + 1 : d))), jl(dist.map((d, i) => (i === t ? d + 1 : d))), jl(dist.map((d) => Math.min(d, 1))), jl([0, 1, 2, 3, 4, 5])],
        explanation: `BFS reaches nodes in order of distance, so the first time a node is seen gives its shortest distance in edges from 0: ${jl(dist)}. The queue is an ArrayDeque used with offer (back) and poll (front).`,
      };
    },
  }),
  T({
    id: 'java2-lcs',
    difficulty: 'hard',
    topic: 'dynamic-programming',
    max: 8,
    make(r) {
      const gen = () => Array.from({ length: r.int(5, 7) }, () => r.pick(['A', 'B', 'C', 'D'])).join('');
      const a = gen();
      const b = gen();
      const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
      for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
      const v = dp[a.length][b.length];
      const common = (() => {
        const c = {};
        for (const ch of a) c[ch] = (c[ch] ?? 0) + 1;
        let n = 0;
        for (const ch of b) if (c[ch] > 0) {
          c[ch]--;
          n++;
        }
        return n;
      })();
      return {
        code: main([`String a = "${a}", b = "${b}";`, 'int[][] dp = new int[a.length() + 1][b.length() + 1];', 'for (int i = 1; i <= a.length(); i++)', '    for (int j = 1; j <= b.length(); j++)', '        dp[i][j] = a.charAt(i - 1) == b.charAt(j - 1)', '            ? dp[i - 1][j - 1] + 1', '            : Math.max(dp[i - 1][j], dp[i][j - 1]);', println('dp[a.length()][b.length()]')]),
        expected: String(v),
        distractors: [String(common === v ? v + 1 : common), String(v - 1), String(Math.min(a.length, b.length)), String(v + 2)],
        explanation: `This is the longest common subsequence table: a match extends the diagonal, otherwise take the better of dropping a letter from either string. "${a}" and "${b}" share a subsequence of length ${v}.`,
      };
    },
  }),
  T({
    id: 'java2-subsets',
    difficulty: 'hard',
    topic: 'backtracking',
    max: 8,
    make(r) {
      const s = r.sample(['a', 'b', 'c', 'd'], 3).join('');
      const out = [];
      const go = (i, cur) => {
        if (i === s.length) {
          out.push(cur);
          return;
        }
        go(i + 1, cur + s[i]);
        go(i + 1, cur);
      };
      go(0, '');
      const skipFirst = [];
      const go2 = (i, cur) => {
        if (i === s.length) {
          skipFirst.push(cur);
          return;
        }
        go2(i + 1, cur);
        go2(i + 1, cur + s[i]);
      };
      go2(0, '');
      return {
        code: main([`go("${s}", 0, "");`, println('out')], 'static List<String> out = new ArrayList<>();\n\nstatic void go(String s, int i, String cur) {\n    if (i == s.length()) {\n        out.add(cur);\n        return;\n    }\n    go(s, i + 1, cur + s.charAt(i));\n    go(s, i + 1, cur);\n}'),
        expected: `[${out.join(', ')}]`,
        distractors: [`[${skipFirst.join(', ')}]`, `[${out.filter(Boolean).join(', ')}]`, `[${[...out].reverse().join(', ')}]`, `[${[...out].sort().join(', ')}]`],
        explanation: `Each level decides one character: take it first, then skip it. That lists all 2³ = 8 subsets, starting with "${out[0]}" and ending with the empty string, which prints as nothing after the last comma.`,
      };
    },
  }),
  T({
    id: 'java2-equals-hash',
    difficulty: 'hard',
    topic: 'hashing',
    max: 8,
    make(r) {
      const x = r.int(1, 9);
      const y = r.int(1, 9);
      const kind = r.pick(['class', 'record', 'equalsOnly']);
      const extra = r.int(0, 2);
      const adds = [`set.add(new P(${x}, ${y}));`, `set.add(new P(${x}, ${y}));`, ...Array.from({ length: extra }, (_, i) => `set.add(new P(${x + i + 1}, ${y}));`)];
      const before = {
        class: `static class P {\n    int x, y;\n    P(int x, int y) { this.x = x; this.y = y; }\n}`,
        record: 'record P(int x, int y) {}',
        equalsOnly: `static class P {\n    int x, y;\n    P(int x, int y) { this.x = x; this.y = y; }\n    @Override public boolean equals(Object o) {\n        return o instanceof P p && p.x == x && p.y == y;\n    }\n}`,
      }[kind];
      const size = kind === 'record' ? 1 + extra : 2 + extra;
      const eq = kind === 'class' ? 'false' : 'true';
      return {
        code: main(['Set<P> set = new HashSet<>();', ...adds, println(`set.size() + " " + new P(${x}, ${y}).equals(new P(${x}, ${y}))`)], before),
        expected: `${size} ${eq}`,
        distractors: [`${kind === 'record' ? 2 + extra : 1 + extra} ${eq}`, `${size} ${eq === 'true' ? 'false' : 'true'}`, `${kind === 'record' ? 2 + extra : 1 + extra} ${eq === 'true' ? 'false' : 'true'}`, `${adds.length} true`],
        explanation:
          kind === 'record'
            ? `A record gets equals and hashCode generated from its fields, so the two P(${x}, ${y}) objects are equal with equal hashes, and the HashSet keeps one: size ${size}.`
            : kind === 'class'
              ? `A plain class inherits Object's equals (same object?) and hashCode (identity), so two separate P(${x}, ${y}) objects are different keys: size ${size}, and equals is false.`
              : `equals says the two P(${x}, ${y}) are equal, but hashCode was not overridden, so they usually land in different buckets and the HashSet never compares them: size ${size}. Always override equals and hashCode together.`,
      };
    },
  }),
];
