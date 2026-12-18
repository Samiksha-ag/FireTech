// DSA arena, JavaScript path, set 2: everyday JavaScript for data structures
// (array, string, Map and Set methods, sort comparators, reduce) and the traps
// that are JavaScript's own: the default sort compares strings, a[-1] is
// undefined, % keeps the dividend's sign, for...in yields string indices,
// Array(n).fill([]) shares one array, integer-like keys come first, and
// numbers past 2^53 lose precision. Its own `set`, so the earlier generated
// questions stay byte-identical. The shown code is what gets run with node.
import { jsArr } from './jsDsa.js';

const T = (o) => ({ arena: 'dsa', language: 'javascript', set: 'b2', ...o });
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const asc = (a) => [...a].sort((x, y) => x - y);
const q = (s) => `'${s}'`;
/** console.log() of a short array of short strings. */
const jsStrs = (xs) => {
  if (xs.length > 6) throw new RangeError('jsStrs: too long for one line');
  return xs.length ? `[ ${xs.map(q).join(', ')} ]` : '[]';
};
const ints = (r, n, lo, hi) => Array.from({ length: n }, () => r.int(lo, hi));
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i);

const WORDS = ['banana', 'parallel', 'committee', 'mississippi', 'bookkeeper', 'balloon', 'success', 'referee', 'coffee', 'letter', 'assessment', 'engineering'];
const SHORT = ['tree', 'graph', 'heap', 'stack', 'queue', 'array', 'trie', 'node', 'edge', 'loop', 'hash', 'set'];
const NAMES = ['asha', 'ben', 'chen', 'dev', 'eva', 'farah', 'gita', 'hari'];

export const JS_DSA2_QUOTA = Object.freeze({ easy: 120, medium: 68, hard: 35 });

export const jsDsa2 = [
  // ======================================================================= EASY
  T({
    id: 'js2-array-methods',
    difficulty: 'easy',
    topic: 'arrays',
    max: 15,
    make(r) {
      const vals = r.distinctInts(7, 1, 30);
      const start = vals.slice(0, 3);
      let a = [...start];
      let alt = [...start]; // push/unshift and pop/shift mixed up
      let prev = null;
      const lines = [];
      let vi = 3;
      for (let s = 0; s < 3; s++) {
        prev = [...a];
        const op = r.pick(a.length ? ['push', 'pop', 'shift', 'unshift', 'splice'] : ['push', 'unshift']);
        if (op === 'push' || op === 'unshift') {
          const v = vals[vi++];
          lines.push(`a.${op}(${v});`);
          if (op === 'push') {
            a.push(v);
            alt.unshift(v);
          } else {
            a.unshift(v);
            alt.push(v);
          }
        } else if (op === 'pop' || op === 'shift') {
          lines.push(`a.${op}();`);
          if (op === 'pop') {
            a.pop();
            alt.shift();
          } else {
            a.shift();
            alt.pop();
          }
        } else {
          const i = r.int(0, a.length - 1);
          lines.push(`a.splice(${i}, 1);`);
          a.splice(i, 1);
          alt.splice(Math.min(i + 1, alt.length - 1), 1);
        }
      }
      if (a.length < 2) return this.make(r);
      return {
        code: `const a = [${start.join(', ')}];\n${lines.join('\n')}\nconsole.log(a);`,
        expected: jsArr(a),
        distractors: [jsArr(alt), jsArr(prev), jsArr([...a].reverse()), jsArr(start)],
        explanation: `push and pop work at the end; unshift and shift work at the front; splice(i, 1) removes the item at index i. Step by step the array ends as ${jsArr(a)}. (const stops reassigning a, not changing its contents.)`,
      };
    },
  }),
  T({
    id: 'js2-negative-index',
    difficulty: 'easy',
    topic: 'slicing',
    max: 15,
    make(r) {
      const a = r.distinctInts(6, 1, 50);
      const k = r.int(1, 3);
      const kind = r.pick(['at', 'bracket', 'tail', 'head']);
      const lit = `const a = [${a.join(', ')}];`;
      if (kind === 'at') {
        return {
          code: `${lit}\nconsole.log(a.at(-${k}));`,
          expected: String(a[6 - k]),
          distractors: [a[k], 'undefined', a[5 - k], a[k - 1]],
          explanation: `at() accepts negative indices that count from the end: a.at(-${k}) is a[a.length − ${k}] = ${a[6 - k]}.`,
        };
      }
      if (kind === 'bracket') {
        return {
          code: `${lit}\nconsole.log(a[-${k}]);`,
          expected: 'undefined',
          distractors: [a[6 - k], a[k], 'null', 'RangeError'],
          explanation: `Square brackets don't count from the end in JavaScript. a[-${k}] looks for a property named "-${k}", which doesn't exist, so it is undefined. Use a.at(-${k}) instead.`,
        };
      }
      if (kind === 'tail') {
        const v = a.slice(6 - k);
        return {
          code: `${lit}\nconsole.log(a.slice(-${k}));`,
          expected: jsArr(v),
          distractors: [jsArr(a.slice(0, 6 - k)), jsArr(a.slice(5 - k)), jsArr(a.slice(k)), jsArr(a.slice(0, k))],
          explanation: `slice(-${k}) starts ${k} from the end and runs to the end: ${jsArr(v)}.`,
        };
      }
      const v = a.slice(0, 6 - k);
      return {
        code: `${lit}\nconsole.log(a.slice(0, -${k}));`,
        expected: jsArr(v),
        distractors: [jsArr(a.slice(6 - k)), jsArr(a.slice(0, 5 - k)), jsArr(a.slice(0, k)), jsArr(a.slice(k))],
        explanation: `slice(0, -${k}) stops before the item ${k} from the end, so it drops the last ${k}: ${jsArr(v)}.`,
      };
    },
  }),
  T({
    id: 'js2-string-methods',
    difficulty: 'easy',
    topic: 'strings',
    max: 15,
    make(r) {
      const w = r.pick(WORDS);
      const kind = r.pick(['reverse', 'index', 'pad', 'sliceNeg']);
      if (kind === 'reverse') {
        const v = [...w].reverse().join('');
        return {
          code: `const s = ${q(w)};\nconsole.log(s.split('').reverse().join(''));`,
          expected: v,
          distractors: [w, [...w].sort().join(''), v.slice(1) + v[0], 'TypeError'],
          explanation: `Strings have no reverse(), so split('') makes an array of characters, reverse() flips it, and join('') glues it back: ${v}.`,
        };
      }
      if (kind === 'index') {
        const reps = [...new Set(w)].filter((c) => w.split(c).length > 2);
        if (!reps.length) return this.make(r);
        const c = r.pick(reps);
        const i = w.indexOf(c);
        const j = w.lastIndexOf(c);
        return {
          code: `const s = ${q(w)};\nconsole.log(s.indexOf(${q(c)}), s.lastIndexOf(${q(c)}));`,
          expected: `${i} ${j}`,
          distractors: [`${j} ${i}`, `${i + 1} ${j + 1}`, `${i} ${w.length - 1 - j}`, `${i} ${w.split(c).length - 1}`],
          explanation: `indexOf finds the first "${c}" (index ${i}) and lastIndexOf the last one (index ${j}), both counting from 0.`,
        };
      }
      if (kind === 'pad') {
        const n = r.int(1, 999);
        const width = r.int(4, 6);
        const v = String(n).padStart(width, '0');
        return {
          code: `console.log(String(${n}).padStart(${width}, '0'));`,
          expected: v,
          distractors: [String(n).padEnd(width, '0'), '0'.repeat(width) + n, String(n), String(n).padStart(width + 1, '0')],
          explanation: `padStart(${width}, '0') adds zeros on the left until the string is ${width} characters long: ${v}. A string that is already long enough is left alone.`,
        };
      }
      const k = r.int(2, 4);
      const v = w.slice(-k);
      return {
        code: `const s = ${q(w)};\nconsole.log(s.slice(-${k}), s.substring(-${k}));`,
        expected: `${v} ${w}`,
        distractors: [`${v} ${v}`, `${w.slice(0, k)} ${w}`, `${v} ${w.slice(0, k)}`, `${w} ${v}`],
        explanation: `slice(-${k}) counts from the end and gives "${v}". substring treats negative numbers as 0, so substring(-${k}) is the whole string.`,
      };
    },
  }),
  T({
    id: 'js2-map-ops',
    difficulty: 'easy',
    topic: 'hashing',
    max: 15,
    make(r) {
      const keys = r.sample(['a', 'b', 'c', 'd', 'e', 'f'], 3);
      const m = new Map(keys.map((k) => [k, r.int(1, 9)]));
      const init = `new Map([${[...m].map(([k, v]) => `[${q(k)}, ${v}]`).join(', ')}])`;
      const lines = [];
      for (let s = 0; s < 2; s++) {
        if (r.bool(0.65) || m.size === 1) {
          const k = r.pick(['a', 'b', 'c', 'd', 'e', 'f']);
          const v = r.int(1, 9);
          lines.push(`m.set(${q(k)}, ${v});`);
          m.set(k, v);
        } else {
          const k = r.pick([...m.keys()]);
          lines.push(`m.delete(${q(k)});`);
          m.delete(k);
        }
      }
      const key = r.pick(['a', 'b', 'c', 'd', 'e', 'f']);
      const got = m.has(key) ? m.get(key) : 0;
      return {
        code: `const m = ${init};\n${lines.join('\n')}\nconsole.log(m.size, m.get(${q(key)}) ?? 0);`,
        expected: `${m.size} ${got}`,
        distractors: [`${m.size + 1} ${got}`, m.has(key) ? `${m.size} 0` : `${m.size} undefined`, `${m.size - 1} ${got}`, `${keys.length} ${got}`, m.has(key) ? `${m.size} ${got + 1}` : `${m.size} null`],
        explanation: `set on an existing key replaces its value, so the size only grows for new keys; delete removes one. That leaves ${m.size}. m.get(${q(key)}) ${m.has(key) ? `is ${got}` : 'is undefined because the key is missing, and ?? 0 turns that into 0'}.`,
      };
    },
  }),
  T({
    id: 'js2-set-ops',
    difficulty: 'easy',
    topic: 'hashing',
    max: 15,
    make(r) {
      const a = ints(r, 6, 1, 9);
      const b = ints(r, 4, 1, 9);
      const uniq = [...new Set(a)];
      if (uniq.length === 6) return this.make(r);
      const kind = r.pick(['spread', 'size', 'filter']);
      if (kind === 'spread') {
        return {
          code: `const a = [${a.join(', ')}];\nconsole.log([...new Set(a)]);`,
          expected: jsArr(uniq),
          distractors: [jsArr(asc(uniq)), jsArr(a), jsArr([...uniq].reverse()), jsArr([...new Set([...a].reverse())])],
          explanation: `A Set keeps each value once, in the order it was first added, so spreading it back into an array removes duplicates without sorting: ${jsArr(uniq)}.`,
        };
      }
      if (kind === 'size') {
        return {
          code: `const a = [${a.join(', ')}];\nconst s = new Set(a);\nconsole.log(a.length, s.size);`,
          expected: `6 ${uniq.length}`,
          distractors: [`${uniq.length} 6`, `6 6`, `6 ${uniq.length + 1}`, `6 undefined`],
          explanation: `Arrays have length and Sets have size. The ${6 - uniq.length} repeated value(s) are stored once in the Set, so its size is ${uniq.length}.`,
        };
      }
      const B = new Set(b);
      const v = a.filter((x) => B.has(x));
      return {
        code: `const a = [${a.join(', ')}];\nconst b = new Set([${b.join(', ')}]);\nconsole.log(a.filter((x) => b.has(x)));`,
        expected: jsArr(v),
        distractors: [jsArr([...new Set(v)]), jsArr(a.filter((x) => !B.has(x))), jsArr(asc([...new Set(v)])), jsArr(b.filter((x) => new Set(a).has(x)))],
        explanation: `Each value of a is kept if b has it; Set.has is O(1), so this intersection is O(n). Duplicates in a are kept: ${jsArr(v)}.`,
      };
    },
  }),
  T({
    id: 'js2-while-loop',
    difficulty: 'easy',
    topic: 'loops',
    max: 12,
    make(r) {
      const kind = r.pick(['halve', 'digits', 'collatz']);
      if (kind === 'halve') {
        const n = r.int(5, 300);
        let c = 0;
        for (let x = n; x > 0; x = Math.floor(x / 2)) c++;
        return {
          code: `let n = ${n};\nlet count = 0;\nwhile (n > 0) {\n  n = Math.floor(n / 2);\n  count++;\n}\nconsole.log(count);`,
          expected: String(c),
          distractors: [c + 1, c - 1, Math.floor(n / 2), 'Infinity'],
          explanation: `Halving ${n} until it reaches 0 takes ${c} steps, one per bit of ${n} (${n.toString(2)}). Without Math.floor, n / 2 would never reach exactly 0 and the loop would run about a thousand times.`,
        };
      }
      if (kind === 'digits') {
        const n = r.int(100, 99999);
        const ds = String(n).split('').map(Number);
        const s = sum(ds);
        return {
          code: `let n = ${n};\nlet total = 0;\nwhile (n > 0) {\n  total += n % 10;\n  n = Math.floor(n / 10);\n}\nconsole.log(total);`,
          expected: String(s),
          distractors: [ds.length, s - ds[ds.length - 1], s + ds[0], n % 10],
          explanation: `n % 10 is the last digit and Math.floor(n / 10) drops it: ${ds.join(' + ')} = ${s}.`,
        };
      }
      const n = r.int(3, 30);
      let x = n;
      let steps = 0;
      while (x !== 1) {
        x = x % 2 === 0 ? x / 2 : 3 * x + 1;
        steps++;
      }
      if (steps > 40) return this.make(r);
      return {
        code: `let n = ${n};\nlet steps = 0;\nwhile (n !== 1) {\n  n = n % 2 === 0 ? n / 2 : 3 * n + 1;\n  steps++;\n}\nconsole.log(steps);`,
        expected: String(steps),
        distractors: [steps + 1, steps - 1, Math.floor(Math.log2(n)), n],
        explanation: `Halve even numbers and send odd n to 3n + 1, counting steps until n reaches 1. Starting from ${n} that takes ${steps} steps.`,
      };
    },
  }),
  T({
    id: 'js2-number-ops',
    difficulty: 'easy',
    topic: 'arithmetic',
    max: 15,
    make(r) {
      const kind = r.pick(['div', 'trunc', 'mod', 'parse']);
      if (kind === 'div') {
        const b = r.pick([2, 4, 5, 8]);
        const a = r.int(3, 40);
        const v = a / b;
        return {
          code: `console.log(${a} / ${b});`,
          expected: String(v),
          distractors: [String(Math.floor(v)), Number.isInteger(v) ? `${v}.0` : String(Math.ceil(v)), String(a % b), String(v + 1)],
          explanation: `JavaScript has one number type, so / always divides exactly: ${a} / ${b} = ${v}. A whole result prints without ".0". Use Math.floor or Math.trunc for integer division.`,
        };
      }
      let a;
      let b;
      do {
        a = r.int(5, 40);
        b = r.int(2, 9);
      } while (a % b === 0 || a < b);
      if (kind === 'trunc') {
        const t = Math.trunc(-a / b);
        const f = Math.floor(-a / b);
        return {
          code: `console.log(Math.trunc(-${a} / ${b}), Math.floor(-${a} / ${b}));`,
          expected: `${t} ${f}`,
          distractors: [`${f} ${t}`, `${t} ${t}`, `${f} ${f}`, `${-t} ${-f}`],
          explanation: `-${a} / ${b} ≈ ${(-a / b).toFixed(2)}. Math.trunc cuts towards zero (${t}); Math.floor rounds down towards −∞ (${f}). They differ only for negative numbers.`,
        };
      }
      if (kind === 'mod') {
        const v = -(a % b);
        const py = ((-a % b) + b) % b;
        return {
          code: `console.log(-${a} % ${b});`,
          expected: String(v),
          distractors: [String(py), String(a % b), String(-py), String(v - 1)],
          explanation: `% in JavaScript is a remainder that keeps the sign of the dividend: -${a} % ${b} = ${v}. Python's % follows the divisor and would give ${py}. For a non-negative index, use ((x % n) + n) % n.`,
        };
      }
      const x = r.int(10, 99);
      return {
        code: `console.log(parseInt('${x}px'), Number('${x}px'));`,
        expected: `${x} NaN`,
        distractors: [`NaN NaN`, `${x} ${x}`, `NaN ${x}`, `${x}px NaN`],
        explanation: `parseInt reads digits from the start and stops at the first non-digit, so it gives ${x}. Number() needs the whole string to be numeric, so "${x}px" becomes NaN.`,
      };
    },
  }),
  T({
    id: 'js2-for-in-of',
    difficulty: 'easy',
    topic: 'loops',
    max: 12,
    make(r) {
      const a = r.distinctInts(r.int(3, 5), 1, 9);
      const kind = r.pick(['in', 'of', 'inSum']);
      const lit = `const a = [${a.join(', ')}];`;
      const idx = range(0, a.length);
      if (kind === 'in') {
        return {
          code: `${lit}\nlet s = '';\nfor (const i in a) {\n  s += i;\n}\nconsole.log(s);`,
          expected: idx.join(''),
          distractors: [a.join(''), String(sum(idx)), String(sum(a)), range(1, a.length + 1).join('')],
          explanation: `for...in loops over the keys of an object, and an array's keys are its indices as strings: "${idx.join('", "')}". Use for...of for the values.`,
        };
      }
      if (kind === 'of') {
        return {
          code: `${lit}\nlet s = '';\nfor (const v of a) {\n  s += v;\n}\nconsole.log(s);`,
          expected: a.join(''),
          distractors: [idx.join(''), String(sum(a)), [...a].reverse().join(''), a.join(',')],
          explanation: `for...of loops over the values. s starts as a string, so += joins text rather than adding numbers: "${a.join('')}".`,
        };
      }
      let t = 0;
      for (const i of Object.keys(a)) t += i;
      return {
        code: `${lit}\nlet t = 0;\nfor (const i in a) {\n  t += i;\n}\nconsole.log(t);`,
        expected: String(t),
        distractors: [String(sum(idx)), String(sum(a)), idx.join(''), '0' + a.join('')],
        explanation: `The keys from for...in are strings. 0 + "0" is the string "00", and every later += appends, so t ends as "${t}" instead of the number ${sum(idx)}.`,
      };
    },
  }),
  T({
    id: 'js2-map-filter',
    difficulty: 'easy',
    topic: 'arrays',
    max: 15,
    make(r) {
      const a = r.distinctInts(6, 1, 12);
      const lit = `const a = [${a.join(', ')}];`;
      const kind = r.pick(['mapFilter', 'filterMap', 'findIndex', 'find']);
      const t = r.pick(asc(a).slice(1, 5));
      if (kind === 'mapFilter') {
        const v = a.map((x) => x * 2).filter((x) => x > t);
        return {
          code: `${lit}\nconsole.log(a.map((x) => x * 2).filter((x) => x > ${t}));`,
          expected: jsArr(v),
          distractors: [jsArr(a.filter((x) => x > t).map((x) => x * 2)), jsArr(a.map((x) => x * 2)), jsArr(a.filter((x) => x > t)), jsArr(asc(v))],
          explanation: `map doubles every value first, then filter keeps the doubled values above ${t}: ${jsArr(v)}. Swapping the order would filter the original values instead.`,
        };
      }
      if (kind === 'filterMap') {
        const v = a.filter((x) => x % 2 === 0).map((x) => x / 2);
        return {
          code: `${lit}\nconsole.log(a.filter((x) => x % 2 === 0).map((x) => x / 2));`,
          expected: jsArr(v),
          distractors: [jsArr(a.filter((x) => x % 2 === 0)), jsArr(a.filter((x) => x % 2 === 1)), jsArr(a.map((x) => x / 2).filter((x) => Number.isInteger(x) && x % 2 === 0)), jsArr(asc(v).reverse())],
          explanation: `filter keeps the even values, then map halves each one, keeping their order: ${jsArr(v)}.`,
        };
      }
      if (kind === 'findIndex') {
        const i = a.findIndex((x) => x > t);
        return {
          code: `${lit}\nconsole.log(a.findIndex((x) => x > ${t}), a.find((x) => x > ${t}));`,
          expected: `${i} ${a[i]}`,
          distractors: [`${a[i]} ${i}`, `${i + 1} ${a[i]}`, `${a.findLastIndex((x) => x > t)} ${a.findLast((x) => x > t)}`, `${i} ${t}`],
          explanation: `findIndex returns the index of the first match and find returns the value itself: the first value above ${t} is ${a[i]}, at index ${i}.`,
        };
      }
      const big = Math.max(...a) + r.int(1, 5);
      return {
        code: `${lit}\nconsole.log(a.find((x) => x > ${big}), a.findIndex((x) => x > ${big}));`,
        expected: 'undefined -1',
        distractors: ['-1 -1', 'null -1', 'undefined undefined', `undefined ${a.length}`],
        explanation: `Nothing is greater than ${big}, so find returns undefined and findIndex returns -1. Check for both when nothing may match.`,
      };
    },
  }),
  T({
    id: 'js2-destructure-swap',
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
      let s = B;
      for (let i = 0; i < k - 1; i++) [p, s] = [s, p + s];
      return {
        code: `let a = ${A};\nlet b = ${B};\nfor (let i = 0; i < ${k}; i++) {\n  [a, b] = [b, a + b];\n}\nconsole.log(a, b);`,
        expected: `${a} ${b}`,
        distractors: [`${x} ${y}`, `${p} ${s}`, `${b} ${a + b}`, `${b} ${a}`],
        explanation: `The array on the right, [b, a + b], is built from the old values before anything is assigned, so this swaps in one step. After ${k} rounds a, b = ${a}, ${b}. Two separate lines (a = b; b = a + b) would give ${x} ${y}.`,
      };
    },
  }),
  T({
    id: 'js2-sort-traps',
    difficulty: 'easy',
    topic: 'sorting',
    max: 15,
    make(r) {
      const kind = r.pick(['default', 'default', 'desc', 'toSorted']);
      if (kind === 'default') {
        const a = r.sample([1, 2, 5, 9, 10, 12, 21, 25, 100, 3, 30], r.int(4, 6));
        const lex = [...a].sort();
        const num = asc(a);
        if (lex.join() === num.join()) return this.make(r);
        return {
          code: `const a = [${a.join(', ')}];\na.sort();\nconsole.log(a);`,
          expected: jsArr(lex),
          distractors: [jsArr(num), jsArr([...num].reverse()), jsArr(a), jsArr([...lex].reverse())],
          explanation: `With no comparator, sort() converts the values to strings and compares them character by character, so "100" comes before "9": ${jsArr(lex)}. Pass (x, y) => x - y to sort numbers.`,
        };
      }
      const a = r.distinctInts(r.int(4, 6), 1, 50);
      if (kind === 'desc') {
        const v = asc(a).reverse();
        return {
          code: `const a = [${a.join(', ')}];\na.sort((x, y) => y - x);\nconsole.log(a);`,
          expected: jsArr(v),
          distractors: [jsArr(asc(a)), jsArr([...a].sort()), jsArr(a), jsArr([...a].reverse())],
          explanation: `The comparator returns a positive number when y should come first, so (x, y) => y - x sorts from largest to smallest: ${jsArr(v)}.`,
        };
      }
      const mutate = r.bool();
      const s = asc(a);
      if (a[0] === s[0]) return this.make(r);
      return {
        code: `const a = [${a.join(', ')}];\nconst s = a.${mutate ? 'sort' : 'toSorted'}((x, y) => x - y);\nconsole.log(a[0], s[0]);`,
        expected: mutate ? `${s[0]} ${s[0]}` : `${a[0]} ${s[0]}`,
        distractors: mutate ? [`${a[0]} ${s[0]}`, `${s[0]} ${a[0]}`, `${a[0]} ${a[0]}`] : [`${s[0]} ${s[0]}`, `${s[0]} ${a[0]}`, `${a[0]} ${a[0]}`],
        explanation: mutate
          ? `sort() sorts the array in place and returns that same array, so a and s are one array and both start with ${s[0]}.`
          : `toSorted() returns a sorted copy and leaves a alone, so a[0] is still ${a[0]} while s[0] is ${s[0]}.`,
      };
    },
  }),
  T({
    id: 'js2-reduce',
    difficulty: 'easy',
    topic: 'arrays',
    max: 12,
    make(r) {
      const a = r.distinctInts(r.int(4, 6), 1, 20);
      const lit = `const a = [${a.join(', ')}];`;
      const kind = r.pick(['sum', 'max', 'countEven', 'string']);
      if (kind === 'sum') {
        const s = sum(a);
        return {
          code: `${lit}\nconsole.log(a.reduce((acc, x) => acc + x, 0));`,
          expected: String(s),
          distractors: [s - a[0], s + a.length, Math.max(...a), a.join('')],
          explanation: `reduce carries acc through the array, starting at 0 and adding each value: ${a.join(' + ')} = ${s}.`,
        };
      }
      if (kind === 'max') {
        return {
          code: `${lit}\nconsole.log(a.reduce((m, x) => Math.max(m, x)));`,
          expected: String(Math.max(...a)),
          distractors: [Math.min(...a), a[a.length - 1], a[0], sum(a)],
          explanation: `With no initial value, reduce starts with the first element and keeps the larger of m and x each step, ending at the maximum, ${Math.max(...a)}.`,
        };
      }
      if (kind === 'countEven') {
        const c = a.filter((x) => x % 2 === 0).length;
        return {
          code: `${lit}\nconsole.log(a.reduce((c, x) => c + (x % 2 === 0 ? 1 : 0), 0));`,
          expected: String(c),
          distractors: [a.length - c, sum(a.filter((x) => x % 2 === 0)), c + 1, a.length],
          explanation: `The callback adds 1 for each even value: ${a.filter((x) => x % 2 === 0).join(', ') || 'none'}, so ${c}.`,
        };
      }
      return {
        code: `${lit}\nconsole.log(a.reduce((s, x) => s + x, ''));`,
        expected: a.join(''),
        distractors: [String(sum(a)), a.join(','), '0' + a.join(''), [...a].reverse().join('')],
        explanation: `The starting value is the empty string, so + joins text instead of adding numbers: "${a.join('')}". The type of the initial value decides what + does.`,
      };
    },
  }),

  // ===================================================================== MEDIUM
  T({
    id: 'js2-char-count',
    difficulty: 'medium',
    topic: 'hashing',
    max: 12,
    make(r) {
      const w = r.pick(WORDS);
      const counts = {};
      for (const ch of w) counts[ch] = (counts[ch] || 0) + 1;
      const keys = Object.keys(counts);
      const c = r.pick(keys);
      const absent = r.pick('qxzjv'.split('').filter((x) => !w.includes(x)));
      if (r.bool(0.6)) {
        return {
          code: `const counts = {};\nfor (const ch of ${q(w)}) {\n  counts[ch] = (counts[ch] || 0) + 1;\n}\nconsole.log(Object.keys(counts).length, counts[${q(c)}]);`,
          expected: `${keys.length} ${counts[c]}`,
          distractors: [`${w.length} ${counts[c]}`, `${keys.length} ${counts[c] + 1}`, `${keys.length} ${counts[c] - 1 || 'undefined'}`, `${w.length - keys.length} ${counts[c]}`],
          explanation: `(counts[ch] || 0) + 1 starts each new letter at 1 and adds 1 for every repeat. "${w}" has ${keys.length} distinct letters, and "${c}" appears ${counts[c]} time(s).`,
        };
      }
      return {
        code: `const counts = {};\nfor (const ch of ${q(w)}) {\n  counts[ch] = (counts[ch] || 0) + 1;\n}\nconsole.log(counts[${q(absent)}], counts[${q(absent)}] ?? 0);`,
        expected: 'undefined 0',
        distractors: ['0 0', 'null 0', 'undefined undefined', 'NaN 0'],
        explanation: `A missing property is undefined (not 0, and no error), which is exactly why the loop uses (counts[ch] || 0). The ?? 0 turns undefined into 0.`,
      };
    },
  }),
  T({
    id: 'js2-fill-alias',
    difficulty: 'medium',
    topic: 'references',
    max: 10,
    make(r) {
      const n = r.int(3, 4);
      const fill = r.bool(0.6);
      const pushes = Array.from({ length: r.int(2, 4) }, () => [r.int(0, n - 1), r.int(1, 9)]);
      const k = r.int(0, n - 1);
      const mine = pushes.filter(([i]) => i === k).length;
      const ans = fill ? pushes.length : mine;
      if (!fill && mine === pushes.length) return this.make(r);
      return {
        code: `const rows = ${fill ? `Array(${n}).fill([])` : `Array.from({ length: ${n} }, () => [])`};\n${pushes.map(([i, v]) => `rows[${i}].push(${v});`).join('\n')}\nconsole.log(rows[${k}].length);`,
        expected: String(ans),
        distractors: [fill ? mine : pushes.length, n, ans + 1, 0, 1],
        explanation: fill
          ? `fill([]) evaluates [] once and puts that same array in every slot, so all ${n} rows are one array. Every push lands in it: length ${ans}. Array.from with a function makes a new array per row.`
          : `Array.from calls the function once per row, so each row is its own array. Only the push(es) to row ${k} count: ${ans}.`,
      };
    },
  }),
  T({
    id: 'js2-shallow-copy',
    difficulty: 'medium',
    topic: 'references',
    max: 10,
    make(r) {
      const x = r.distinctInts(2, 1, 9);
      const y = r.int(1, 9);
      const v = r.int(10, 99);
      const how = r.pick(['[...a]', 'a.slice()', 'structuredClone(a)', 'a']);
      const deep = how === 'structuredClone(a)';
      const same = how === 'a';
      const outerLen = same ? 3 : 2;
      const innerLen = deep ? 2 : 3;
      return {
        code: `const a = [[${x.join(', ')}], [${y}]];\nconst b = ${how};\nb[0].push(${v});\nb.push([0]);\nconsole.log(a.length, a[0].length);`,
        expected: `${outerLen} ${innerLen}`,
        distractors: [`2 2`, `3 3`, `2 3`, `3 2`],
        explanation: same
          ? 'b = a copies nothing: both names point to one array, so both pushes change a (3 rows, and a[0] has 3 items).'
          : deep
            ? 'structuredClone makes a deep copy: new outer and inner arrays, so a is untouched (2 rows, a[0] still has 2 items).'
            : `${how} is a shallow copy: b is a new outer array (pushing to b leaves a with 2 rows), but its rows are the same inner arrays, so b[0].push also grows a[0] to 3 items.`,
      };
    },
  }),
  T({
    id: 'js2-lower-bound',
    difficulty: 'medium',
    topic: 'searching',
    max: 12,
    make(r) {
      const a = asc(ints(r, r.int(6, 8), 1, 20));
      const strict = r.bool();
      const t = r.bool(0.7) ? r.pick(a) : r.int(0, 21);
      const v = a.filter((x) => (strict ? x <= t : x < t)).length;
      const other = a.filter((x) => (strict ? x < t : x <= t)).length;
      return {
        code: `const a = [${a.join(', ')}];\nlet lo = 0;\nlet hi = a.length;\nwhile (lo < hi) {\n  const mid = (lo + hi) >> 1;\n  if (a[mid] ${strict ? '<=' : '<'} ${t}) lo = mid + 1;\n  else hi = mid;\n}\nconsole.log(lo);`,
        expected: String(v),
        distractors: [other === v ? v + 1 : other, v - 1, a.indexOf(t), a.length],
        explanation: `This binary search keeps hi as "first index known to fail". With ${strict ? '<=' : '<'} it finds the first index whose value is ${strict ? `greater than ${t} (an upper bound)` : `at least ${t} (a lower bound)`}: ${v}. (lo + hi) >> 1 is integer division by 2.`,
      };
    },
  }),
  T({
    id: 'js2-queue-order',
    difficulty: 'medium',
    topic: 'queue',
    max: 10,
    make(r) {
      const s = r.int(1, 5);
      const add = r.int(1, 3);
      const mul = r.int(2, 3);
      const k = r.int(5, 7);
      const run = (stack) => {
        const qu = [s];
        const out = [];
        while (out.length < k) {
          const x = stack ? qu.pop() : qu.shift();
          out.push(x);
          qu.push(x + add, x * mul);
        }
        return out;
      };
      const v = run(false);
      return {
        code: `const q = [${s}];\nconst out = [];\nwhile (out.length < ${k}) {\n  const x = q.shift();\n  out.push(x);\n  q.push(x + ${add}, x * ${mul});\n}\nconsole.log(out.join(' '));`,
        expected: v.join(' '),
        distractors: [run(true).join(' '), v.slice(0, -1).join(' '), [...v].sort((a, b) => a - b).join(' ') === v.join(' ') ? v.slice(1).concat(v[0]).join(' ') : [...v].sort((a, b) => a - b).join(' '), [s, ...v.slice(1).reverse()].join(' ')],
        explanation: `shift takes from the front and push adds to the back, so this is a queue and values come out level by level (breadth-first): ${v.join(' ')}. With pop instead of shift it would act as a stack and dive down one branch.`,
      };
    },
  }),
  T({
    id: 'js2-brackets',
    difficulty: 'medium',
    topic: 'stack',
    max: 12,
    make(r) {
      const OPEN = '([{';
      const CLOSE = ')]}';
      const build = (n) => {
        if (n === 0) return '';
        const k = r.int(0, n - 1);
        const t = r.int(0, 2);
        return OPEN[t] + build(k) + CLOSE[t] + build(n - 1 - k);
      };
      let s = build(r.int(3, 4));
      if (r.bool(0.4)) {
        const i = r.int(1, s.length - 1);
        if (CLOSE.includes(s[i])) s = s.slice(0, i) + CLOSE[(CLOSE.indexOf(s[i]) + 1) % 3] + s.slice(i + 1);
      }
      const pairs = { ')': '(', ']': '[', '}': '{' };
      const st = [];
      let depth = 0;
      let bad = -1;
      for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (OPEN.includes(c)) {
          st.push(c);
          depth = Math.max(depth, st.length);
        } else if (pairs[c] !== st.pop()) {
          bad = i;
          break;
        }
      }
      return {
        code: `const s = ${q(s)};\nconst pairs = { ')': '(', ']': '[', '}': '{' };\nconst stack = [];\nlet depth = 0;\nlet bad = -1;\nfor (let i = 0; i < s.length; i++) {\n  const c = s[i];\n  if ('([{'.includes(c)) {\n    stack.push(c);\n    depth = Math.max(depth, stack.length);\n  } else if (pairs[c] !== stack.pop()) {\n    bad = i;\n    break;\n  }\n}\nconsole.log(depth, bad);`,
        expected: `${depth} ${bad}`,
        distractors: [`${depth + 1} ${bad}`, `${depth} ${bad === -1 ? 0 : -1}`, `${s.length / 2} ${bad}`, `${depth - 1 || depth + 2} ${bad}`, `${depth} ${bad + 1}`],
        explanation: `Each opener is pushed; each closer must match the opener on top of the stack. The deepest nesting is ${depth}, and ${bad === -1 ? 'every closer matches, so bad stays -1' : `the closer at index ${bad} doesn't match, so the scan stops there`}.`,
      };
    },
  }),
  T({
    id: 'js2-sort-stable',
    difficulty: 'medium',
    topic: 'sorting',
    max: 10,
    make(r) {
      const names = r.sample(NAMES, 5);
      const scores = names.map(() => r.pick([60, 70, 80, 90]));
      if (new Set(scores).size === scores.length || new Set(scores).size === 1) return this.make(r);
      const people = names.map((name, i) => ({ name, score: scores[i] }));
      const desc = [...people].sort((a, b) => b.score - a.score).map((p) => p.name);
      const ascN = [...people].sort((a, b) => a.score - b.score).map((p) => p.name);
      return {
        code: `const people = [\n${people.map((p) => `  { name: ${q(p.name)}, score: ${p.score} },`).join('\n')}\n];\npeople.sort((a, b) => b.score - a.score);\nconsole.log(people.map((p) => p.name).join(' '));`,
        expected: desc.join(' '),
        distractors: [[...ascN].reverse().join(' '), ascN.join(' '), [...names].sort().join(' '), names.join(' ')],
        explanation: `b.score - a.score sorts from high to low. Array.prototype.sort is stable (guaranteed since ES2019), so people with equal scores keep their original order: ${desc.join(' ')}.`,
      };
    },
  }),
  T({
    id: 'js2-window-code',
    difficulty: 'medium',
    topic: 'sliding-window',
    max: 10,
    make(r) {
      const a = ints(r, r.int(6, 8), 1, 9);
      const k = r.int(2, 4);
      let win = sum(a.slice(0, k));
      let best = win;
      let at = 0;
      for (let i = k; i < a.length; i++) {
        win += a[i] - a[i - k];
        if (win > best) {
          best = win;
          at = i - k + 1;
        }
      }
      const lastBest = (() => {
        let w = sum(a.slice(0, k));
        let b = w;
        let p = 0;
        for (let i = k; i < a.length; i++) {
          w += a[i] - a[i - k];
          if (w >= b) {
            b = w;
            p = i - k + 1;
          }
        }
        return p;
      })();
      return {
        code: `const a = [${a.join(', ')}];\nconst k = ${k};\nlet win = 0;\nfor (let i = 0; i < k; i++) win += a[i];\nlet best = win;\nlet at = 0;\nfor (let i = k; i < a.length; i++) {\n  win += a[i] - a[i - k];\n  if (win > best) {\n    best = win;\n    at = i - k + 1;\n  }\n}\nconsole.log(best, at);`,
        expected: `${best} ${at}`,
        distractors: [`${best} ${lastBest === at ? at + 1 : lastBest}`, `${best} ${at + k - 1}`, `${best + 1} ${at}`, `${sum([...a].sort((x, y) => y - x).slice(0, k))} ${at}`],
        explanation: `The window adds the value entering and subtracts the one leaving, O(1) per step. The best sum is ${best}, first reached by the window starting at index ${at}. Because the test is > (not >=), a later tie doesn't move at.`,
      };
    },
  }),
  T({
    id: 'js2-key-order',
    difficulty: 'medium',
    topic: 'hashing',
    max: 10,
    make(r) {
      const strs = r.sample(['b', 'a', 'z', 'm', 'x'], 3);
      const nums = r.distinctInts(2, 1, 20).map(String);
      const order = r.shuffle([...strs, ...nums]);
      const obj = `{ ${order.map((k, i) => `${/^\d/.test(k) ? k : k}: ${i}`).join(', ')} }`;
      const expected = [...asc(nums.map(Number)).map(String), ...order.filter((k) => !/^\d/.test(k))];
      return {
        code: `const o = ${obj};\nconsole.log(Object.keys(o).join(','));`,
        expected: expected.join(','),
        distractors: [order.join(','), [...order].sort().join(','), [...order.filter((k) => !/^\d/.test(k)), ...asc(nums.map(Number)).map(String)].join(','), [...nums, ...order.filter((k) => !/^\d/.test(k))].join(',')],
        explanation: `Object keys that look like array indices (non-negative integers) always come first, in ascending order; the other string keys follow in insertion order. Use a Map when insertion order must be kept exactly.`,
      };
    },
  }),

  // ======================================================================= HARD
  T({
    id: 'js2-memo-calls',
    difficulty: 'hard',
    topic: 'dynamic-programming',
    max: 10,
    make(r) {
      const k = r.int(5, 30);
      const memo = new Map();
      let calls = 0;
      const f = (n) => {
        calls++;
        if (n < 2) return n;
        if (memo.has(n)) return memo.get(n);
        const v = f(n - 1) + f(n - 2);
        memo.set(n, v);
        return v;
      };
      const v = f(k);
      return {
        code: `const memo = new Map();\nlet calls = 0;\nfunction f(n) {\n  calls++;\n  if (n < 2) return n;\n  if (memo.has(n)) return memo.get(n);\n  const v = f(n - 1) + f(n - 2);\n  memo.set(n, v);\n  return v;\n}\nconsole.log(f(${k}), calls);`,
        expected: `${v} ${calls}`,
        distractors: [`${v} ${k + 1}`, `${v} ${k}`, `${v} ${calls + 1}`, `${v} ${2 ** Math.min(k, 20)}`],
        explanation: `calls++ runs before the memo check, so cache hits are counted too. f(n) fully computes f(n − 1), after which f(n − 2) is a cache hit or a base case, so about two calls per level: ${calls} calls for f(${k}) = ${v}. Without the memo it would be exponential.`,
      };
    },
  }),
  T({
    id: 'js2-coin-dp',
    difficulty: 'hard',
    topic: 'dynamic-programming',
    max: 10,
    make(r) {
      const coins = r.pick([
        [1, 3, 4],
        [1, 5, 6, 9],
        [1, 4, 5],
        [2, 3, 7],
        [1, 7, 10],
      ]);
      const n = r.int(6, 15);
      const dp = Array(n + 1).fill(Infinity);
      dp[0] = 0;
      for (let i = 1; i <= n; i++) for (const c of coins) if (c <= i) dp[i] = Math.min(dp[i], dp[i - c] + 1);
      if (!Number.isFinite(dp[n])) return this.make(r);
      let left = n;
      let greedy = 0;
      for (const c of [...coins].reverse())
        while (left >= c) {
          left -= c;
          greedy++;
        }
      const g = left === 0 ? greedy : 'Infinity';
      return {
        code: `const coins = [${coins.join(', ')}];\nconst n = ${n};\nconst dp = Array(n + 1).fill(Infinity);\ndp[0] = 0;\nfor (let i = 1; i <= n; i++) {\n  for (const c of coins) {\n    if (c <= i) dp[i] = Math.min(dp[i], dp[i - c] + 1);\n  }\n}\nconsole.log(dp[n]);`,
        expected: String(dp[n]),
        distractors: [String(g), String(dp[n] + 1), String(dp[n - 1]), 'Infinity', String(dp[n] - 1)],
        explanation: `dp[i] is the fewest coins that make i: try each coin c and take 1 + dp[i − c]. dp[${n}] = ${dp[n]}.${g !== dp[n] ? ` Always taking the biggest coin would give ${g}, so greedy is not safe for these coins.` : ''}`,
      };
    },
  }),
  T({
    id: 'js2-grid-bfs',
    difficulty: 'hard',
    topic: 'graphs',
    max: 10,
    make(r) {
      const R = 4;
      const C = 4;
      const grid = Array.from({ length: R }, (_, i) => Array.from({ length: C }, (_, j) => ((i === 0 && j === 0) || (i === R - 1 && j === C - 1) ? '.' : r.bool(0.3) ? '#' : '.')).join(''));
      const dist = Array.from({ length: R }, () => Array(C).fill(-1));
      dist[0][0] = 0;
      const qu = [[0, 0]];
      while (qu.length) {
        const [i, j] = qu.shift();
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const a = i + di;
          const b = j + dj;
          if (a >= 0 && b >= 0 && a < R && b < C && grid[a][b] === '.' && dist[a][b] === -1) {
            dist[a][b] = dist[i][j] + 1;
            qu.push([a, b]);
          }
        }
      }
      const v = dist[R - 1][C - 1];
      if (v === 6 && r.bool(0.6)) return this.make(r);
      return {
        code: `const grid = [\n${grid.map((g) => `  ${q(g)},`).join('\n')}\n];\nconst dist = grid.map((row) => Array(row.length).fill(-1));\ndist[0][0] = 0;\nconst q = [[0, 0]];\nwhile (q.length) {\n  const [i, j] = q.shift();\n  for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {\n    const a = i + di, b = j + dj;\n    if (grid[a]?.[b] === '.' && dist[a][b] === -1) {\n      dist[a][b] = dist[i][j] + 1;\n      q.push([a, b]);\n    }\n  }\n}\nconsole.log(dist[3][3]);`,
        expected: String(v),
        distractors: [v === -1 ? '6' : '-1', String(v + 2), v === 6 ? '8' : '6', String(v + 1), 'undefined'],
        explanation: v === -1
          ? 'Walls (#) cut the bottom-right corner off, so BFS never reaches it and dist stays -1.'
          : `BFS from the top-left fills distances ring by ring around the walls (#); the bottom-right corner is ${v} steps away.${v > 6 ? ' The walls force a detour longer than the 6-step straight route.' : ''} grid[a]?.[b] safely returns undefined outside the grid.`,
      };
    },
  }),
  T({
    id: 'js2-heap-code',
    difficulty: 'hard',
    topic: 'heaps',
    max: 8,
    make(r) {
      const keys = r.distinctInts(r.int(6, 7), 1, 50);
      const h = [];
      for (const x of keys) {
        h.push(x);
        let i = h.length - 1;
        while (i > 0 && h[(i - 1) >> 1] > h[i]) {
          const p = (i - 1) >> 1;
          [h[p], h[i]] = [h[i], h[p]];
          i = p;
        }
      }
      const sorted = asc(keys);
      if (h.join() === sorted.join()) return this.make(r);
      return {
        code: `const h = [];\nfunction push(x) {\n  h.push(x);\n  let i = h.length - 1;\n  while (i > 0 && h[(i - 1) >> 1] > h[i]) {\n    const p = (i - 1) >> 1;\n    [h[p], h[i]] = [h[i], h[p]];\n    i = p;\n  }\n}\nfor (const x of [${keys.join(', ')}]) push(x);\nconsole.log(h.join(' '));`,
        expected: h.join(' '),
        distractors: [sorted.join(' '), keys.join(' '), [...sorted].reverse().join(' '), [h[0], ...h.slice(1).reverse()].join(' ')],
        explanation: `Each push adds at the end and swaps up while the parent (index (i − 1) >> 1) is bigger. The result is a valid min-heap, smallest at h[0], but not a sorted array: ${h.join(' ')}.`,
      };
    },
  }),
  T({
    id: 'js2-permutations',
    difficulty: 'hard',
    topic: 'backtracking',
    max: 8,
    make(r) {
      const s = r.sample(['a', 'b', 'c', 'd'], r.int(3, 4)).join('');
      const out = [];
      const perm = (prefix, rest) => {
        if (!rest.length) {
          out.push(prefix);
          return;
        }
        for (let i = 0; i < rest.length; i++) perm(prefix + rest[i], rest.slice(0, i) + rest.slice(i + 1));
      };
      perm('', s);
      const k = r.int(1, out.length - 2);
      return {
        code: `const out = [];\nfunction perm(prefix, rest) {\n  if (!rest.length) {\n    out.push(prefix);\n    return;\n  }\n  for (let i = 0; i < rest.length; i++) {\n    perm(prefix + rest[i], rest.slice(0, i) + rest.slice(i + 1));\n  }\n}\nperm('', ${q(s)});\nconsole.log(out.length, out[${k}]);`,
        expected: `${out.length} ${out[k]}`,
        distractors: [`${out.length} ${out[k + 1]}`, `${out.length} ${out[k - 1]}`, `${s.length ** s.length} ${out[k]}`, `${out.length} ${[...out[k]].reverse().join('')}`],
        explanation: `Each level picks one remaining letter and recurses on the rest, so there are ${s.length}! = ${out.length} permutations, produced in order of the letters' positions. Index ${k} is "${out[k]}".`,
      };
    },
  }),
  T({
    id: 'js2-number-limits',
    difficulty: 'hard',
    topic: 'arithmetic',
    max: 6,
    make(r) {
      const kind = r.pick(['safe', 'float']);
      if (kind === 'safe') {
        const k = r.int(1, 5);
        const v = 2 ** 53 + k;
        const exact = (2n ** 53n + BigInt(k)).toString();
        return {
          code: `console.log(2 ** 53 + ${k});`,
          expected: String(v),
          distractors: [exact === String(v) ? (2n ** 53n + BigInt(k + 1)).toString() : exact, '9007199254740992', (2n ** 53n + BigInt(k) + 2n).toString(), 'Infinity'].filter((x) => x !== String(v)).concat(['NaN']),
          explanation: `Numbers are 64-bit floats with 53 bits of precision, so above Number.MAX_SAFE_INTEGER (2^53 − 1) not every integer exists. 2^53 + ${k} rounds to the nearest representable value, ${v}. Use BigInt (2n ** 53n + ${k}n) for exact big integers.`,
        };
      }
      const pair = r.pick([
        ['0.1 + 0.2', 0.1 + 0.2, '0.3'],
        ['0.1 * 3', 0.1 * 3, '0.3'],
        ['1.1 + 2.2', 1.1 + 2.2, '3.3'],
        ['0.7 + 0.1', 0.7 + 0.1, '0.8'],
        ['0.3 - 0.1', 0.3 - 0.1, '0.2'],
      ]);
      return {
        code: `console.log(${pair[0]});`,
        expected: String(pair[1]),
        distractors: [pair[2], `${pair[2]}0000000000001`, 'NaN', String(Number(pair[1].toFixed(2)) + 0.1)],
        explanation: `${pair[0].split(' ')[0]} and friends have no exact binary form, so the result carries a tiny rounding error and prints as ${pair[1]}. Compare floats with a tolerance, such as Math.abs(x − y) < 1e-9.`,
      };
    },
  }),
];
