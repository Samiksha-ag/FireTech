// DSA arena, Python path, set 2: everyday Python for data structures (list,
// dict and set methods, slicing, comprehensions, sorting keys) and the
// standard-library tools interviews expect (heapq, bisect, deque, Counter,
// lru_cache), plus the classic gotchas: mutable defaults, [[0] * n] * m,
// late-binding lambdas and exhausted iterators. Its own `set`, so the earlier
// generated questions stay byte-identical. The shown code is what gets run.
import { pyFloat, pyList } from '../lib.js';

const T = (o) => ({ arena: 'dsa', language: 'python', set: 'b2', ...o });
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const pyStr = (s) => `'${s}'`;
const pyStrs = (xs) => `[${xs.map(pyStr).join(', ')}]`;
const asc = (a) => [...a].sort((x, y) => x - y);
const range = (a, b, s = 1) => {
  const out = [];
  for (let i = a; s > 0 ? i < b : i > b; i += s) out.push(i);
  return out;
};
const ints = (r, n, lo, hi) => Array.from({ length: n }, () => r.int(lo, hi));

const WORDS = ['tree', 'graph', 'heap', 'stack', 'queue', 'array', 'trie', 'node', 'edge', 'loop', 'hash', 'sort', 'list', 'set'];
const LONG_WORDS = ['banana', 'parallel', 'committee', 'mississippi', 'bookkeeper', 'balloon', 'success', 'referee', 'coffee', 'letter', 'assessment', 'engineering'];
const NAMES = ['asha', 'ben', 'chen', 'dev', 'eva', 'farah', 'gita', 'hari'];
const LETTERS = 'ABCDEF';

export const PY_DSA2_QUOTA = Object.freeze({ easy: 120, medium: 68, hard: 35 });

export const pythonDsa2 = [
  // ======================================================================= EASY
  T({
    id: 'py2-list-methods',
    difficulty: 'easy',
    topic: 'arrays',
    max: 15,
    make(r) {
      const vals = r.distinctInts(10, 1, 30);
      const start = vals.slice(0, 4);
      let a = [...start];
      let alt = [...start]; // pop() read as "remove the first", insert(i, v) read as "after index i"
      let prev = null;
      const lines = [];
      let vi = 4;
      for (let s = 0; s < 3; s++) {
        prev = [...a];
        const op = r.pick(['append', 'insert', 'pop', 'pop0', 'remove', 'extend']);
        if (op === 'append') {
          const v = vals[vi++];
          lines.push(`a.append(${v})`);
          a.push(v);
          alt.push(v);
        } else if (op === 'insert') {
          const v = vals[vi++];
          const i = r.int(0, a.length - 1);
          lines.push(`a.insert(${i}, ${v})`);
          a.splice(i, 0, v);
          alt.splice(Math.min(i + 1, alt.length), 0, v);
        } else if (op === 'pop') {
          lines.push('a.pop()');
          a.pop();
          alt.shift();
        } else if (op === 'pop0') {
          lines.push('a.pop(0)');
          a.shift();
          alt.pop();
        } else if (op === 'remove') {
          const x = r.pick(a);
          lines.push(`a.remove(${x})`);
          a = a.filter((v) => v !== x);
          alt = alt.filter((v) => v !== x);
        } else {
          const v = vals[vi++];
          const w = vals[vi++];
          lines.push(`a.extend([${v}, ${w}])`);
          a.push(v, w);
          alt.push(v, w);
        }
      }
      return {
        code: `a = ${pyList(start)}\n${lines.join('\n')}\nprint(a)`,
        expected: pyList(a),
        distractors: [pyList(alt), pyList(prev), pyList([...a].reverse()), pyList(start), pyList(a.slice(0, -1))],
        explanation: `append and extend add at the end, insert(i, v) puts v at index i (before the old a[i]), pop() removes the last item, pop(0) the first, and remove(x) the first x. Step by step that leaves ${pyList(a)}.`,
      };
    },
  }),
  T({
    id: 'py2-negative-index',
    difficulty: 'easy',
    topic: 'slicing',
    max: 15,
    make(r) {
      const n = r.int(6, 8);
      const a = r.distinctInts(n, 1, 50);
      const k = r.int(1, 3);
      const kind = r.pick(['index', 'tail', 'head']);
      if (kind === 'index') {
        const v = a[n - k];
        return {
          code: `a = ${pyList(a)}\nprint(a[-${k}])`,
          expected: String(v),
          distractors: [a[k], a[n - k - 1], k > 1 ? a[n - k + 1] : a[0], a[k - 1]],
          explanation: `Negative indices count from the end: a[-1] is the last item, so a[-${k}] is a[len(a) − ${k}] = a[${n - k}] = ${v}.`,
        };
      }
      if (kind === 'tail') {
        const v = a.slice(n - k);
        return {
          code: `a = ${pyList(a)}\nprint(a[-${k}:])`,
          expected: pyList(v),
          distractors: [pyList(a.slice(0, n - k)), pyList(a.slice(n - k - 1)), pyList(a.slice(k)), pyList(a.slice(0, k))],
          explanation: `a[-${k}:] starts ${k} from the end and runs to the end: the last ${k} item(s), ${pyList(v)}.`,
        };
      }
      const v = a.slice(0, n - k);
      return {
        code: `a = ${pyList(a)}\nprint(a[:-${k}])`,
        expected: pyList(v),
        distractors: [pyList(a.slice(n - k)), pyList(a.slice(0, n - k - 1)), pyList(a.slice(0, k)), pyList(a.slice(k))],
        explanation: `a[:-${k}] stops just before the item ${k} from the end, so it drops the last ${k}: ${pyList(v)}.`,
      };
    },
  }),
  T({
    id: 'py2-string-methods',
    difficulty: 'easy',
    topic: 'strings',
    max: 15,
    make(r) {
      const w = r.pick(LONG_WORDS);
      const kind = r.pick(['count', 'replace', 'split', 'sorted']);
      if (kind === 'count') {
        const c = r.pick([...new Set(w)]);
        const n = w.split(c).length - 1;
        return {
          code: `s = "${w}"\nprint(s.count("${c}"))`,
          expected: String(n),
          distractors: [n + 1, n - 1 || n + 2, w.indexOf(c), w.length, new Set(w).size],
          explanation: `count returns how many times "${c}" appears in "${w}": ${n}.`,
        };
      }
      if (kind === 'replace') {
        const reps = [...new Set(w)].filter((c) => w.split(c).length > 2);
        if (!reps.length) return this.make(r);
        const c = r.pick(reps);
        const d = r.pick(['x', 'z', '*', '_']);
        const all = w.split(c).join(d);
        const first = w.replace(c, d);
        return {
          code: `s = "${w}"\nt = s.replace("${c}", "${d}")\nprint(t)`,
          expected: all,
          distractors: [first, w, w.split(d).join(c) === w ? all.split('').reverse().join('') : w.split(d).join(c), all.toUpperCase()],
          explanation: `str.replace swaps every "${c}", not just the first, and returns a new string (s itself is unchanged): ${all}.`,
        };
      }
      if (kind === 'split') {
        const parts = r.sample(['a', 'b', 'c', 'd', 'e', '', ''], r.int(4, 6));
        const s = parts.join(',');
        if (!parts.some((p) => p === '') || s.startsWith(',,')) return this.make(r);
        const n = parts.length;
        const nonEmpty = parts.filter(Boolean).length;
        return {
          code: `s = "${s}"\nprint(len(s.split(",")))`,
          expected: String(n),
          distractors: [nonEmpty, n - 1, n + 1, s.length],
          explanation: `split(",") cuts at every comma and keeps empty pieces between neighbouring commas or at the ends. ${n - 1} comma(s) give ${n} pieces. (split() with no argument would drop empty pieces.)`,
        };
      }
      const sorted = [...w].sort().join('');
      return {
        code: `s = "${w}"\nprint("".join(sorted(s)))`,
        expected: sorted,
        distractors: [[...sorted].reverse().join(''), [...w].reverse().join(''), w, [...new Set(sorted)].join('')],
        explanation: `sorted() on a string returns a list of its characters in order; "".join puts them back together: ${sorted}. Anagrams give the same sorted string.`,
      };
    },
  }),
  T({
    id: 'py2-dict-ops',
    difficulty: 'easy',
    topic: 'hashing',
    max: 15,
    make(r) {
      const keys = r.sample(['a', 'b', 'c', 'd', 'e', 'f'], 3);
      const d = new Map(keys.map((k) => [k, r.int(1, 9)]));
      const init = `{${[...d].map(([k, v]) => `'${k}': ${v}`).join(', ')}}`;
      const lines = [];
      for (let s = 0; s < 2; s++) {
        const op = r.pick(['set', 'set', 'pop']);
        if (op === 'set') {
          const k = r.pick(['a', 'b', 'c', 'd', 'e', 'f']);
          const v = r.int(1, 9);
          lines.push(`d['${k}'] = ${v}`);
          d.set(k, v);
        } else {
          const k = r.pick([...d.keys()]);
          lines.push(`d.pop('${k}')`);
          d.delete(k);
        }
      }
      const q = r.pick(['a', 'b', 'c', 'd', 'e', 'f']);
      const got = d.has(q) ? d.get(q) : 0;
      const n = d.size;
      return {
        code: `d = ${init}\n${lines.join('\n')}\nprint(len(d), d.get('${q}', 0))`,
        expected: `${n} ${got}`,
        distractors: [`${n + 1} ${got}`, d.has(q) ? `${n} 0` : `${n} None`, `${n - 1} ${got}`, d.has(q) ? `${n} ${got + 1}` : 'KeyError', `${keys.length} ${got}`],
        explanation: `Assigning to an existing key overwrites its value instead of adding a new key, and pop removes one. That leaves ${n} key(s). get('${q}', 0) ${d.has(q) ? `finds ${got}` : 'returns the default 0, because the key is missing (d[key] would raise KeyError)'}.`,
      };
    },
  }),
  T({
    id: 'py2-set-ops',
    difficulty: 'easy',
    topic: 'hashing',
    max: 15,
    make(r) {
      const a = ints(r, 6, 1, 9);
      const b = ints(r, 5, 1, 9);
      const A = new Set(a);
      const B = new Set(b);
      const kind = r.pick(['len', 'and', 'or', 'minus']);
      const inter = asc([...A].filter((x) => B.has(x)));
      const uni = asc([...new Set([...A, ...B])]);
      const diff = asc([...A].filter((x) => !B.has(x)));
      if (kind === 'len') {
        return {
          code: `a = ${pyList(a)}\nprint(len(set(a)))`,
          expected: String(A.size),
          distractors: [a.length, A.size - 1, A.size + 1, a.length - A.size],
          explanation: `A set keeps one copy of each value: {${asc([...A]).join(', ')}} has ${A.size} element(s). Turning a list into a set is the quickest way to drop duplicates.`,
        };
      }
      const [op, res, name] = kind === 'and' ? ['&', inter, 'intersection: values in both'] : kind === 'or' ? ['|', uni, 'union: values in either'] : ['-', diff, 'difference: values in a but not in b'];
      return {
        code: `a = ${pyList(a)}\nb = ${pyList(b)}\nprint(sorted(set(a) ${op} set(b)))`,
        expected: pyList(res),
        distractors: [pyList(inter), pyList(uni), pyList(diff), pyList(asc([...B].filter((x) => !A.has(x)))), pyList(asc([...A]))],
        explanation: `${op} is the ${name}. set(a) = {${asc([...A]).join(', ')}} and set(b) = {${asc([...B]).join(', ')}}, so the result sorted is ${pyList(res)}.`,
      };
    },
  }),
  T({
    id: 'py2-while-loop',
    difficulty: 'easy',
    topic: 'loops',
    max: 12,
    make(r) {
      const kind = r.pick(['halve', 'digits', 'odd']);
      if (kind === 'halve') {
        const n = r.int(5, 300);
        let c = 0;
        for (let x = n; x > 0; x = Math.floor(x / 2)) c++;
        return {
          code: `n = ${n}\ncount = 0\nwhile n > 0:\n    n //= 2\n    count += 1\nprint(count)`,
          expected: String(c),
          distractors: [c + 1, c - 1, Math.floor(n / 2), Math.ceil(n / 2)],
          explanation: `Halving ${n} until it reaches 0 takes ${c} steps; that is the number of bits in ${n} (${n.toString(2)}). Halving loops are O(log n).`,
        };
      }
      if (kind === 'digits') {
        const n = r.int(100, 99999);
        const ds = String(n).split('').map(Number);
        const s = sum(ds);
        return {
          code: `n = ${n}\ntotal = 0\nwhile n:\n    total += n % 10\n    n //= 10\nprint(total)`,
          expected: String(s),
          distractors: [ds.length, s - ds[ds.length - 1], s + ds[0], n % 10],
          explanation: `n % 10 takes the last digit and n //= 10 drops it; the loop stops when n is 0 (falsy). The digits ${ds.join(' + ')} add up to ${s}.`,
        };
      }
      const odd = r.pick([1, 3, 5, 7, 9, 11, 13, 15]);
      const k = r.int(1, 5);
      const n = odd * 2 ** k;
      return {
        code: `n = ${n}\nwhile n % 2 == 0:\n    n //= 2\nprint(n)`,
        expected: String(odd),
        distractors: [k, n / 2, 1, odd * 2],
        explanation: `${n} = ${odd} × 2^${k}. The loop divides by 2 while n is even, ${k} times, leaving the odd part ${odd}.`,
      };
    },
  }),
  T({
    id: 'py2-int-ops',
    difficulty: 'easy',
    topic: 'arithmetic',
    max: 15,
    make(r) {
      const kind = r.pick(['truediv', 'divmod', 'pow', 'intstr']);
      if (kind === 'truediv') {
        const b = r.pick([2, 4, 5, 8]);
        const a = r.int(3, 40);
        const v = a / b;
        return {
          code: `print(${a} / ${b})`,
          expected: pyFloat(v),
          distractors: [String(Math.floor(a / b)), pyFloat(Math.floor(a / b)), String(a % b), pyFloat(v + 1)],
          explanation: `In Python 3, / is true division and always gives a float: ${a} / ${b} = ${pyFloat(v)}. Use // for whole-number (floor) division.`,
        };
      }
      if (kind === 'divmod') {
        const b = r.int(3, 9);
        const a = r.int(10, 80);
        const q = Math.floor(a / b);
        const m = a % b;
        if (m === q) return this.make(r);
        return {
          code: `print(divmod(${a}, ${b}))`,
          expected: `(${q}, ${m})`,
          distractors: [`(${m}, ${q})`, `[${q}, ${m}]`, `${q} ${m}`, `(${q + 1}, ${m})`],
          explanation: `divmod(a, b) returns the tuple (a // b, a % b): ${a} = ${b} × ${q} + ${m}, so (${q}, ${m}).`,
        };
      }
      if (kind === 'pow') {
        const a = r.int(2, 6);
        const b = r.int(2, 4);
        return {
          code: `print(${a} ** ${b})`,
          expected: String(a ** b),
          distractors: [a * b, a ^ b, b ** a, a ** (b + 1)],
          explanation: `** is exponentiation: ${a} ** ${b} = ${Array(b).fill(a).join(' × ')} = ${a ** b}. (^ is bitwise XOR in Python, not a power.)`,
        };
      }
      const x = r.int(10, 99);
      const y = r.int(1, 9);
      if (r.bool()) {
        return {
          code: `print(int("${x}") + ${y})`,
          expected: String(x + y),
          distractors: [`${x}${y}`, 'TypeError', String(x + y + 1), String(x)],
          explanation: `int("${x}") converts the text to the number ${x}, so the sum is ${x + y}.`,
        };
      }
      return {
        code: `print("${x}" + str(${y}))`,
        expected: `${x}${y}`,
        distractors: [String(x + y), 'TypeError', `${x} ${y}`, `${y}${x}`],
        explanation: `str(${y}) makes "${y}", and + on two strings joins them: "${x}${y}". (Without str() it would be a TypeError.)`,
      };
    },
  }),
  T({
    id: 'py2-enumerate',
    difficulty: 'easy',
    topic: 'loops',
    max: 12,
    make(r) {
      const a = ints(r, r.int(5, 6), 1, 9);
      if (r.bool()) {
        const s = sum(a.map((v, i) => v * i));
        const s1 = sum(a.map((v, i) => v * (i + 1)));
        return {
          code: `a = ${pyList(a)}\nprint(sum(i * v for i, v in enumerate(a)))`,
          expected: String(s),
          distractors: [s1, sum(a), s + a[0], s - a[a.length - 1]],
          explanation: `enumerate yields (index, value) pairs starting at index 0: ${a.map((v, i) => `${i}×${v}`).join(' + ')} = ${s}.`,
        };
      }
      const t = r.int(3, 7);
      const idx = a.map((v, i) => (v > t ? i + 1 : null)).filter((x) => x !== null);
      if (!idx.length) return this.make(r);
      return {
        code: `a = ${pyList(a)}\nprint([i for i, v in enumerate(a, 1) if v > ${t}])`,
        expected: pyList(idx),
        distractors: [pyList(idx.map((i) => i - 1)), pyList(a.filter((v) => v > t)), pyList(idx.map((i) => i + 1)), pyList(a.map((v, i) => (v >= t ? i + 1 : null)).filter((x) => x !== null))],
        explanation: `enumerate(a, 1) numbers the items from 1 instead of 0, so the positions whose value is greater than ${t} are ${pyList(idx)}.`,
      };
    },
  }),
  T({
    id: 'py2-list-comp',
    difficulty: 'easy',
    topic: 'arrays',
    max: 15,
    make(r) {
      const a = r.distinctInts(r.int(5, 6), 1, 12);
      const kind = r.pick(['oddSquares', 'filter', 'stride']);
      if (kind === 'oddSquares') {
        const v = a.filter((x) => x % 2 === 1).map((x) => x * x);
        if (!v.length) return this.make(r);
        return {
          code: `a = ${pyList(a)}\nprint([x * x for x in a if x % 2 == 1])`,
          expected: pyList(v),
          distractors: [pyList(a.map((x) => x * x)), pyList(a.filter((x) => x % 2 === 0).map((x) => x * x)), pyList(a.filter((x) => x % 2 === 1)), pyList(a.filter((x) => x % 2 === 1).map((x) => 2 * x))],
          explanation: `The if clause keeps only odd x, then x * x squares each one, in the original order: ${pyList(v)}.`,
        };
      }
      if (kind === 'filter') {
        const t = r.pick(a);
        const v = a.filter((x) => x > t);
        return {
          code: `a = ${pyList(a)}\nprint([x for x in a if x > ${t}])`,
          expected: pyList(v),
          distractors: [pyList(a.filter((x) => x >= t)), pyList(a.filter((x) => x < t)), pyList(asc(v)), pyList(a.filter((x) => x <= t))],
          explanation: `A comprehension with an if keeps the items that pass, in their original order: values greater than ${t} give ${pyList(v)}.`,
        };
      }
      const v = range(1, a.length, 2).map((i) => a[i]);
      return {
        code: `a = ${pyList(a)}\nprint([a[i] for i in range(1, len(a), 2)])`,
        expected: pyList(v),
        distractors: [pyList(range(0, a.length, 2).map((i) => a[i])), pyList(range(1, a.length, 2)), pyList(range(2, a.length, 2).map((i) => a[i])), pyList(a.slice(1))],
        explanation: `range(1, len(a), 2) gives the odd indices ${range(1, a.length, 2).join(', ')}, so it collects ${pyList(v)}. a[1::2] does the same.`,
      };
    },
  }),
  T({
    id: 'py2-tuple-swap',
    difficulty: 'easy',
    topic: 'types',
    max: 12,
    make(r) {
      const A = r.int(0, 3);
      const B = r.int(1, 4);
      const k = r.int(2, 5);
      let a = A;
      let b = B;
      for (let i = 0; i < k; i++) [a, b] = [b, a + b];
      let x = A;
      let y = B;
      for (let i = 0; i < k; i++) {
        x = y;
        y = x + y;
      }
      let p = A;
      let q = B;
      for (let i = 0; i < k - 1; i++) [p, q] = [q, p + q];
      return {
        code: `a, b = ${A}, ${B}\nfor _ in range(${k}):\n    a, b = b, a + b\nprint(a, b)`,
        expected: `${a} ${b}`,
        distractors: [`${x} ${y}`, `${p} ${q}`, `${b} ${a + b}`, `${b} ${a}`],
        explanation: `a, b = b, a + b evaluates the whole right side first, using the old a and b, then assigns both. After ${k} steps a, b = ${a}, ${b}. Writing it as two separate lines (a = b, then b = a + b) would use the new a and give ${x} ${y}.`,
      };
    },
  }),
  T({
    id: 'py2-sorted-key',
    difficulty: 'easy',
    topic: 'sorting',
    max: 15,
    make(r) {
      const w = r.sample(WORDS, 4);
      const kind = r.pick(['len', 'rev', 'last']);
      const plain = [...w].sort();
      let v;
      let code;
      let why;
      if (kind === 'len') {
        v = [...w].sort((x, y) => x.length - y.length);
        code = 'sorted(words, key=len)';
        why = 'key=len sorts by length. Python sorts are stable, so words of equal length keep their original order';
      } else if (kind === 'rev') {
        v = [...plain].reverse();
        code = 'sorted(words, reverse=True)';
        why = 'reverse=True sorts alphabetically from z to a';
      } else {
        v = [...w].sort((x, y) => (x.at(-1) < y.at(-1) ? -1 : x.at(-1) > y.at(-1) ? 1 : 0));
        code = 'sorted(words, key=lambda s: s[-1])';
        why = 'The key is each word\'s last letter; ties keep their original order because the sort is stable';
      }
      return {
        code: `words = ${pyStrs(w)}\nprint(${code})`,
        expected: pyStrs(v),
        distractors: [pyStrs(plain), pyStrs(w), pyStrs([...v].reverse()), pyStrs([...w].sort((x, y) => y.length - x.length)), pyStrs([...w].reverse())],
        explanation: `${why}: ${pyStrs(v)}. sorted() returns a new list and leaves words unchanged.`,
      };
    },
  }),
  T({
    id: 'py2-min-max',
    difficulty: 'easy',
    topic: 'arrays',
    max: 12,
    make(r) {
      const kind = r.pick(['abs', 'len', 'lex']);
      if (kind === 'abs') {
        const a = r.distinctInts(5, -15, 15).filter((x) => x !== 0);
        const absMax = Math.max(...a.map(Math.abs));
        if (a.length < 4 || a.filter((x) => Math.abs(x) === absMax).length > 1 || a.includes(-absMax) === false) return this.make(r);
        const v = -absMax;
        return {
          code: `a = ${pyList(a)}\nprint(max(a, key=abs))`,
          expected: String(v),
          distractors: [absMax, Math.max(...a), Math.min(...a) === v ? a.find((x) => x !== v) : Math.min(...a), Math.min(...a.map(Math.abs))],
          explanation: `key=abs compares by absolute value, but max returns the original item: ${v} has the largest size (${absMax}).`,
        };
      }
      const w = r.sample(WORDS, 4);
      if (kind === 'len') {
        const m = Math.min(...w.map((x) => x.length));
        const v = w.find((x) => x.length === m);
        return {
          code: `words = ${pyStrs(w)}\nprint(min(words, key=len))`,
          expected: v,
          distractors: [[...w].sort()[0], w.findLast((x) => x.length === m) === v ? w.find((x) => x.length === Math.max(...w.map((y) => y.length))) : w.findLast((x) => x.length === m), String(m), ...w],
          explanation: `min with key=len finds the shortest word; on a tie it returns the first one it saw: "${v}".`,
        };
      }
      const v = [...w].sort().at(-1);
      return {
        code: `words = ${pyStrs(w)}\nprint(max(words))`,
        expected: v,
        distractors: [[...w].sort()[0], w.reduce((a, b) => (b.length > a.length ? b : a)), w[w.length - 1], ...w],
        explanation: `Strings compare letter by letter, alphabetically, so max gives the word that comes last in the dictionary: "${v}". Length does not matter.`,
      };
    },
  }),

  // ===================================================================== MEDIUM
  T({
    id: 'py2-counter',
    difficulty: 'medium',
    topic: 'hashing',
    max: 12,
    make(r) {
      const w = r.pick(LONG_WORDS);
      const counts = new Map();
      for (const c of w) counts.set(c, (counts.get(c) ?? 0) + 1);
      const top = Math.max(...counts.values());
      const tops = [...counts].filter(([, n]) => n === top);
      const kind = r.pick(['most', 'missing', 'len']);
      if (kind === 'most') {
        if (tops.length > 1) return this.make(r);
        const [c] = tops[0];
        const second = [...counts].filter(([k]) => k !== c).sort((a, b) => b[1] - a[1])[0];
        return {
          code: `from collections import Counter\nc = Counter("${w}")\nprint(c.most_common(1)[0])`,
          expected: `('${c}', ${top})`,
          distractors: [`('${second[0]}', ${second[1]})`, `('${c}', ${top + 1})`, `[('${c}', ${top})]`, `${c} ${top}`, `('${w[0]}', ${counts.get(w[0])})`],
          explanation: `Counter counts each character; most_common(1) returns a list with the single most frequent (item, count) pair, and [0] takes that tuple: ('${c}', ${top}).`,
        };
      }
      if (kind === 'missing') {
        const absent = r.pick('qxzjv'.split('').filter((ch) => !w.includes(ch)));
        const present = r.pick([...counts.keys()]);
        return {
          code: `from collections import Counter\nc = Counter("${w}")\nprint(c["${present}"], c["${absent}"])`,
          expected: `${counts.get(present)} 0`,
          distractors: ['KeyError', `${counts.get(present)} None`, `${counts.get(present) + 1} 0`, `${counts.get(present)} -1`],
          explanation: `"${present}" appears ${counts.get(present)} time(s). A Counter returns 0 for a missing key instead of raising KeyError, which makes counting code simpler.`,
        };
      }
      return {
        code: `from collections import Counter\nc = Counter("${w}")\nprint(len(c), sum(c.values()))`,
        expected: `${counts.size} ${w.length}`,
        distractors: [`${w.length} ${counts.size}`, `${counts.size} ${counts.size}`, `${w.length} ${w.length}`, `${counts.size} ${top}`],
        explanation: `len(c) counts distinct characters (${counts.size}); the counts add up to the length of the string (${w.length}).`,
      };
    },
  }),
  T({
    id: 'py2-mutable-default',
    difficulty: 'medium',
    topic: 'python-gotchas',
    max: 10,
    make(r) {
      const vals = r.distinctInts(4, 1, 9);
      const k = r.int(2, 3);
      const fixed = r.bool(0.3);
      const calls = [];
      const shared = [];
      for (let i = 0; i < k; i++) {
        if (r.bool(0.3)) calls.push(`add(${vals[i]}, [])`);
        else {
          calls.push(`add(${vals[i]})`);
          shared.push(vals[i]);
        }
      }
      const last = vals[k];
      const res = fixed ? [last] : [...shared, last];
      const head = fixed
        ? `def add(x, items=None):\n    if items is None:\n        items = []\n    items.append(x)\n    return items`
        : `def add(x, items=[]):\n    items.append(x)\n    return items`;
      if (!fixed && !shared.length) return this.make(r);
      return {
        code: `${head}\n\n${calls.join('\n')}\nprint(add(${last}))`,
        expected: pyList(res),
        distractors: [pyList(fixed ? [...shared, last] : [last]), pyList([...vals.slice(0, k), last]), pyList(fixed ? [...vals.slice(0, k), last] : shared), pyList([...res].reverse())],
        explanation: fixed
          ? `items=None with a fresh [] inside the function is the safe pattern: every call without a list gets a new one, so the last call returns ${pyList(res)}.`
          : `A default value is created once, when def runs, so every call that omits items shares one list. Calls that pass their own [] don't touch it. The shared list ends as ${pyList(res)}. Use items=None and create the list inside instead.`,
      };
    },
  }),
  T({
    id: 'py2-grid-alias',
    difficulty: 'medium',
    topic: 'references',
    max: 10,
    make(r) {
      const rows = r.int(2, 4);
      const cols = r.int(2, 4);
      const i = r.int(0, rows - 1);
      const j = r.int(0, cols - 1);
      const v = r.int(1, 9);
      const comp = r.bool(0.4);
      const k = comp ? (i + 1) % rows : r.int(0, rows - 1);
      const row = Array(cols).fill(0);
      const changed = [...row];
      changed[j] = v;
      const ans = comp && k !== i ? row : changed;
      const build = comp ? `[[0] * ${cols} for _ in range(${rows})]` : `[[0] * ${cols}] * ${rows}`;
      const total = comp ? v : v * rows;
      if (r.bool()) {
        return {
          code: `grid = ${build}\ngrid[${i}][${j}] = ${v}\nprint(grid[${k}])`,
          expected: pyList(ans),
          distractors: [pyList(comp ? changed : row), pyList(Array(cols).fill(v)), pyList(changed.map((x, c) => (c === k ? v : 0))), pyList(Array(rows).fill(0))],
          explanation: comp
            ? `The comprehension builds a separate list for each row, so writing to row ${i} leaves row ${k} as ${pyList(ans)}.`
            : `[[0] * ${cols}] * ${rows} repeats a reference to one inner list ${rows} times, so every row is the same list. Changing grid[${i}][${j}] shows up in grid[${k}] too: ${pyList(ans)}.`,
        };
      }
      return {
        code: `grid = ${build}\ngrid[${i}][${j}] = ${v}\nprint(sum(map(sum, grid)))`,
        expected: String(total),
        distractors: [comp ? v * rows : v, v * cols, v * rows * cols, 0],
        explanation: comp
          ? `Each row is its own list, so only one cell changed and the total is ${v}.`
          : `All ${rows} rows are the same inner list, so the one write appears in every row: ${rows} × ${v} = ${total}. Build grids with a comprehension instead.`,
      };
    },
  }),
  T({
    id: 'py2-heapq',
    difficulty: 'medium',
    topic: 'heaps',
    max: 12,
    make(r) {
      const a = r.distinctInts(r.int(5, 7), 1, 50);
      const s = asc(a);
      const kind = r.pick(['pops', 'max', 'nsmallest']);
      if (kind === 'pops') {
        return {
          code: `import heapq\nh = []\nfor x in ${pyList(a)}:\n    heapq.heappush(h, x)\nprint(heapq.heappop(h), heapq.heappop(h), h[0])`,
          expected: `${s[0]} ${s[1]} ${s[2]}`,
          distractors: [`${a[0]} ${a[1]} ${a[2]}`, `${s[0]} ${s[1]} ${s[1]}`, `${s.at(-1)} ${s.at(-2)} ${s.at(-3)}`, `${s[0]} ${s[2]} ${s[3]}`],
          explanation: `heapq keeps a min-heap: heappop always returns the smallest remaining value, and h[0] is always the current smallest. So ${s[0]}, then ${s[1]}, and ${s[2]} is left on top.`,
        };
      }
      if (kind === 'max') {
        return {
          code: `import heapq\nh = []\nfor x in ${pyList(a)}:\n    heapq.heappush(h, -x)\nprint(-heapq.heappop(h), -heapq.heappop(h))`,
          expected: `${s.at(-1)} ${s.at(-2)}`,
          distractors: [`${s[0]} ${s[1]}`, `-${s.at(-1)} -${s.at(-2)}`, `${a[0]} ${a[1]}`, `${s.at(-1)} ${s[0]}`],
          explanation: `heapq only has a min-heap, so pushing −x makes the largest x come out first. Negating again gives ${s.at(-1)} and then ${s.at(-2)}.`,
        };
      }
      const k = r.int(2, 3);
      return {
        code: `import heapq\nprint(heapq.nsmallest(${k}, ${pyList(a)}))`,
        expected: pyList(s.slice(0, k)),
        distractors: [pyList(a.slice(0, k)), pyList(s.slice(-k).reverse()), pyList(s.slice(0, k + 1)), pyList(s.slice(1, k + 1))],
        explanation: `nsmallest(${k}, …) returns the ${k} smallest values in ascending order: ${pyList(s.slice(0, k))}. For small k it uses a heap, O(n log k).`,
      };
    },
  }),
  T({
    id: 'py2-bisect',
    difficulty: 'medium',
    topic: 'searching',
    max: 12,
    make(r) {
      const base = asc(ints(r, r.int(7, 9), 1, 20));
      const present = r.bool(0.7);
      let x;
      if (present) x = r.pick(base);
      else do x = r.int(1, 21); while (base.includes(x));
      const lo = base.filter((v) => v < x).length;
      const hi = base.filter((v) => v <= x).length;
      return {
        code: `from bisect import bisect_left, bisect_right\na = ${pyList(base)}\nprint(bisect_left(a, ${x}), bisect_right(a, ${x}))`,
        expected: `${lo} ${hi}`,
        distractors: [`${hi} ${lo}`, `${lo} ${hi - 1}`, `${lo + 1} ${hi + 1}`, `${lo - 1} ${hi}`, `${lo} ${lo}` === `${lo} ${hi}` ? `${lo} ${lo + 1}` : `${lo} ${lo}`],
        explanation: `bisect_left gives the first index where ${x} could go (before any equal values): ${lo}. bisect_right gives the index after the last equal value: ${hi}. ${present ? `Their difference, ${hi - lo}, is how many times ${x} appears.` : `They are equal because ${x} is not in the list.`} Both are binary searches, O(log n).`,
      };
    },
  }),
  T({
    id: 'py2-deque-rotate',
    difficulty: 'medium',
    topic: 'deque',
    max: 12,
    make(r) {
      const a = r.distinctInts(5, 1, 30);
      const k = r.pick([1, 2, -1, -2]);
      const rot = (xs, n) => {
        const m = ((n % xs.length) + xs.length) % xs.length;
        return [...xs.slice(xs.length - m), ...xs.slice(0, xs.length - m)];
      };
      let d = rot(a, k);
      let wrong = rot(a, -k);
      const v = r.int(31, 60);
      const op = r.pick(['appendleft', 'pop', 'popleft', 'none']);
      const apply = (xs) => (op === 'appendleft' ? [v, ...xs] : op === 'pop' ? xs.slice(0, -1) : op === 'popleft' ? xs.slice(1) : xs);
      d = apply(d);
      wrong = apply(wrong);
      const line = op === 'none' ? '' : op === 'appendleft' ? `\nd.appendleft(${v})` : `\nd.${op}()`;
      return {
        code: `from collections import deque\nd = deque(${pyList(a)})\nd.rotate(${k})${line}\nprint(list(d))`,
        expected: pyList(d),
        distractors: [pyList(wrong), pyList(apply(a)), pyList(apply(rot(a, k + Math.sign(k)))), pyList([...d].reverse())],
        explanation: `rotate(n) with n > 0 moves items from the right end to the left; n < 0 goes the other way. rotate(${k}) turns ${pyList(a)} into ${pyList(rot(a, k))}${op === 'none' ? '' : `, and then ${op === 'appendleft' ? `appendleft(${v}) adds at the front` : op === 'pop' ? 'pop() removes from the right' : 'popleft() removes from the left'}`}: ${pyList(d)}. Both ends are O(1) in a deque.`,
      };
    },
  }),
  T({
    id: 'py2-sort-stable',
    difficulty: 'medium',
    topic: 'sorting',
    max: 10,
    make(r) {
      const names = r.sample(NAMES, 5);
      const scores = names.map(() => r.pick([60, 70, 80, 90]));
      if (new Set(scores).size === scores.length || new Set(scores).size === 1) return this.make(r);
      const pairs = names.map((n, i) => [n, scores[i]]);
      const lit = `[${pairs.map(([n, s]) => `('${n}', ${s})`).join(', ')}]`;
      const desc = [...pairs].sort((a, b) => b[1] - a[1]).map((p) => p[0]);
      const ascN = [...pairs].sort((a, b) => a[1] - b[1]).map((p) => p[0]);
      const flipped = [...ascN].reverse();
      const byName = [...names].sort();
      return {
        code: `scores = ${lit}\nbest = sorted(scores, key=lambda p: p[1], reverse=True)\nprint([name for name, s in best])`,
        expected: pyStrs(desc),
        distractors: [pyStrs(flipped), pyStrs(ascN), pyStrs(byName), pyStrs(names)],
        explanation: `reverse=True sorts by score from high to low but keeps the sort stable: names with equal scores stay in their original order. Reversing an ascending sort would flip those ties, which is the trap answer.`,
      };
    },
  }),
  T({
    id: 'py2-two-pointer-code',
    difficulty: 'medium',
    topic: 'two-pointers',
    max: 10,
    make(r) {
      const a = r.distinctInts(r.int(6, 7), 1, 30);
      const step = r.pick([1, 1, 2]);
      const b = [...a];
      let i = 0;
      let j = b.length - 1;
      while (i < j) {
        [b[i], b[j]] = [b[j], b[i]];
        i += step;
        j -= 1;
      }
      return {
        code: `a = ${pyList(a)}\ni, j = 0, len(a) - 1\nwhile i < j:\n    a[i], a[j] = a[j], a[i]\n    i += ${step}\n    j -= 1\nprint(a)`,
        expected: pyList(b),
        distractors: [step === 1 ? pyList(asc(a)) : pyList([...a].reverse()), pyList(a), pyList([a.at(-1), ...a.slice(1, -1), a[0]]), pyList(asc(a).reverse())],
        explanation:
          step === 1
            ? `i walks in from the left and j from the right, swapping as they go until they meet: that reverses the list in place, ${pyList(b)}.`
            : `i moves 2 steps while j moves 1, so the pointers meet early and the swaps don't line up with a full reversal: ${pyList(b)}.`,
      };
    },
  }),

  // ======================================================================= HARD
  T({
    id: 'py2-memo-calls',
    difficulty: 'hard',
    topic: 'dynamic-programming',
    max: 10,
    make(r) {
      if (r.bool()) {
        const k = r.int(5, 25);
        const fib = (n) => {
          let a = 0;
          let b = 1;
          for (let i = 0; i < n; i++) [a, b] = [b, a + b];
          return a;
        };
        const naive = (n) => (n < 2 ? 1 : 1 + naive(n - 1) + naive(n - 2));
        return {
          code: `from functools import lru_cache\n\ncalls = 0\n\n@lru_cache(maxsize=None)\ndef f(n):\n    global calls\n    calls += 1\n    if n < 2:\n        return n\n    return f(n - 1) + f(n - 2)\n\nprint(f(${k}), calls)`,
          expected: `${fib(k)} ${k + 1}`,
          distractors: [`${fib(k)} ${k < 21 ? naive(k) : 2 * k}`, `${fib(k)} ${k}`, `${fib(k - 1)} ${k + 1}`, `${fib(k + 1)} ${k + 1}`],
          explanation: `lru_cache stores each result, so the body runs once per distinct n from ${k} down to 0: ${k + 1} calls. f(${k}) = ${fib(k)}. Without the cache it would be exponential.`,
        };
      }
      const R = r.int(2, 4);
      const Cc = r.int(2, 4);
      const seen = new Set();
      const f = (a, b) => {
        seen.add(`${a},${b}`);
        return a === 0 || b === 0 ? 1 : f(a - 1, b) + f(a, b - 1);
      };
      const paths = f(R, Cc);
      return {
        code: `from functools import lru_cache\n\ncalls = 0\n\n@lru_cache(maxsize=None)\ndef paths(r, c):\n    global calls\n    calls += 1\n    if r == 0 or c == 0:\n        return 1\n    return paths(r - 1, c) + paths(r, c - 1)\n\nprint(paths(${R}, ${Cc}), calls)`,
        expected: `${paths} ${seen.size}`,
        distractors: [`${paths} ${(R + 1) * (Cc + 1)}`, `${R * Cc} ${seen.size}`, `${paths} ${R * Cc}`, `${paths + 1} ${seen.size}`],
        explanation: `paths(r, c) counts grid routes moving only up or left: C(${R + Cc}, ${R}) = ${paths}. With the cache each (r, c) state runs once; ${seen.size} different states are reached (every one in the ${R + 1} × ${Cc + 1} grid except (0, 0), which no call needs).`,
      };
    },
  }),
  T({
    id: 'py2-dp-list',
    difficulty: 'hard',
    topic: 'dynamic-programming',
    max: 10,
    make(r) {
      const steps = r.pick([
        [1, 2],
        [1, 3],
        [1, 2, 3],
        [2, 3],
        [1, 4],
      ]);
      const n = r.int(5, 10);
      const dp = Array(n + 1).fill(0);
      dp[0] = 1;
      for (let i = 1; i <= n; i++) for (const s of steps) if (i >= s) dp[i] += dp[i - s];
      if (dp[n] < 3) return this.make(r);
      const tuple = steps.length === 1 ? `(${steps[0]},)` : `(${steps.join(', ')})`;
      return {
        code: `n = ${n}\ndp = [0] * (n + 1)\ndp[0] = 1\nfor i in range(1, n + 1):\n    for s in ${tuple}:\n        if i >= s:\n            dp[i] += dp[i - s]\nprint(dp[n])`,
        expected: String(dp[n]),
        distractors: [dp[n - 1], dp[n] + dp[n - 1], dp[n] - 1, n * steps.length],
        explanation: `dp[i] counts the ordered ways to climb i stairs with steps of ${steps.join(' or ')}: dp[i] is the sum of dp[i − s]. The table is ${pyList(dp)}, so dp[${n}] = ${dp[n]}.`,
      };
    },
  }),
  T({
    id: 'py2-bfs-dist',
    difficulty: 'hard',
    topic: 'graphs',
    max: 10,
    make(r) {
      const n = r.int(5, 6);
      const labels = r.shuffle(LETTERS.slice(1, n).split(''));
      labels.unshift('A');
      const edges = [];
      const has = (u, v) => edges.some(([a, b]) => (a === u && b === v) || (a === v && b === u));
      for (let i = 1; i < n; i++) edges.push([labels[r.int(0, i - 1)], labels[i]]);
      for (let g = 0; edges.length < n + 1 && g < 100; g++) {
        const u = labels[r.int(0, n - 1)];
        const v = labels[r.int(0, n - 1)];
        if (u !== v && !has(u, v)) edges.push([u, v]);
      }
      const nodes = LETTERS.slice(0, n).split('');
      const adj = Object.fromEntries(nodes.map((c) => [c, []]));
      for (const [u, v] of edges) {
        adj[u].push(v);
        adj[v].push(u);
      }
      for (const c of nodes) adj[c].sort();
      const bfs = () => {
        const dist = new Map([['A', 0]]);
        const q = ['A'];
        while (q.length) {
          const u = q.shift();
          for (const v of adj[u]) if (!dist.has(v)) {
            dist.set(v, dist.get(u) + 1);
            q.push(v);
          }
        }
        return dist;
      };
      const dist = bfs();
      const show = (m) => `{${[...m].map(([k, v]) => `'${k}': ${v}`).join(', ')}}`;
      const alpha = new Map([...dist].sort((a, b) => (a[0] < b[0] ? -1 : 1)));
      const dfsDepth = new Map();
      const go = (u, d) => {
        dfsDepth.set(u, d);
        for (const v of adj[u]) if (!dfsDepth.has(v)) go(v, d + 1);
      };
      go('A', 0);
      if (show(alpha) === show(dist)) return this.make(r);
      const graph = `{${nodes.map((c) => `'${c}': ${pyStrs(adj[c])}`).join(', ')}}`;
      return {
        code: `from collections import deque\ng = ${graph}\ndist = {'A': 0}\nq = deque(['A'])\nwhile q:\n    u = q.popleft()\n    for v in g[u]:\n        if v not in dist:\n            dist[v] = dist[u] + 1\n            q.append(v)\nprint(dist)`,
        expected: show(dist),
        distractors: [show(alpha), show(dfsDepth), show(new Map([...dist].map(([k, v]) => [k, v + (k === 'A' ? 0 : 1)]))), show(new Map([...dfsDepth].sort((a, b) => (a[0] < b[0] ? -1 : 1))))],
        explanation: `BFS gives every node its distance in edges from A. Dicts keep insertion order, so the keys print in the order BFS discovered them, not alphabetically: ${show(dist)}.`,
      };
    },
  }),
  T({
    id: 'py2-iterators',
    difficulty: 'hard',
    topic: 'python-gotchas',
    max: 10,
    make(r) {
      const a = r.distinctInts(r.int(4, 7), 1, 9);
      const kind = r.pick(['gen', 'zip', 'map']);
      if (kind === 'gen') {
        const s = sum(a.map((x) => x * x));
        return {
          code: `a = ${pyList(a)}\ng = (x * x for x in a)\nprint(sum(g), sum(g))`,
          expected: `${s} 0`,
          distractors: [`${s} ${s}`, `${s} ${2 * s}`, `${sum(a)} 0`, 'TypeError'],
          explanation: `A generator can be consumed only once. The first sum uses up every value (${s}); the second finds it empty and returns 0. Use a list if you need to read it twice.`,
        };
      }
      if (kind === 'zip') {
        const pairs = range(0, Math.floor(a.length / 2)).map((i) => `(${a[2 * i]}, ${a[2 * i + 1]})`);
        return {
          code: `a = ${pyList(a)}\nit = iter(a)\nprint(list(zip(it, it)))`,
          expected: `[${pairs.join(', ')}]`,
          distractors: [`[${a.map((x) => `(${x}, ${x})`).join(', ')}]`, `[${range(0, a.length - 1).map((i) => `(${a[i]}, ${a[i + 1]})`).join(', ')}]`, a.length % 2 ? `[${pairs.join(', ')}, (${a.at(-1)},)]` : `[${pairs.slice(0, -1).join(', ')}]`, '[]'],
          explanation: `Both arguments are the same iterator, so zip takes one value for the first slot and the next value for the second: consecutive pairs.${a.length % 2 ? ` The odd value out, ${a.at(-1)}, is dropped because zip stops at the shortest.` : ''}`,
        };
      }
      return {
        code: `a = ${pyList(a)}\nm = map(str, a)\nprint(len(list(m)), len(list(m)))`,
        expected: `${a.length} 0`,
        distractors: [`${a.length} ${a.length}`, `0 ${a.length}`, `${a.length} None`, 'TypeError'],
        explanation: `map returns a lazy iterator. The first list() drains it (${a.length} items), so the second list() is empty.`,
      };
    },
  }),
  T({
    id: 'py2-late-binding',
    difficulty: 'hard',
    topic: 'python-gotchas',
    max: 8,
    make(r) {
      const k = r.int(3, 5);
      const m = r.int(2, 9);
      const bound = r.bool(0.4);
      const late = Array(k).fill((k - 1) * m);
      const early = range(0, k).map((i) => i * m);
      const ans = bound ? early : late;
      return {
        code: `fs = [${bound ? 'lambda i=i' : 'lambda'}: i * ${m} for i in range(${k})]\nprint([f() for f in fs])`,
        expected: pyList(ans),
        distractors: [pyList(bound ? late : early), pyList(Array(k).fill(k * m)), pyList(range(1, k + 1).map((i) => i * m)), pyList(Array(k).fill(0))],
        explanation: bound
          ? `i=i makes each lambda store the value of i at the moment it is created, so they return ${pyList(ans)}.`
          : `A lambda looks up i when it is called, not when it is made. By then the loop has finished with i = ${k - 1}, so every function returns ${(k - 1) * m}. Write lambda i=i: … to capture the current value.`,
      };
    },
  }),
];
