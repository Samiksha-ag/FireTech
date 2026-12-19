// DSA arena, C++ path, set 2: everyday C++ for data structures (vector, string,
// set, map, deque, priority_queue and <algorithm>) and the traps that are
// C++'s own: char arithmetic, bools printing as 1/0, map[] creating keys,
// range-for copies, unique() only removing neighbours, unsigned wrap-around,
// and int division hiding inside mixed expressions. Snippets are shown without
// #include lines and `using namespace std;` (the runner adds them). Its own
// `set`, so the earlier generated questions stay byte-identical.
import { coutDouble } from './cppDsa.js';

const T = (o) => ({ arena: 'dsa', language: 'cpp', set: 'b2', ...o });
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const asc = (a) => [...a].sort((x, y) => x - y);
const ints = (r, n, lo, hi) => Array.from({ length: n }, () => r.int(lo, hi));
const main = (body, before = '') => `${before ? `${before}\n\n` : ''}int main() {\n${body.map((l) => (l ? `    ${l}` : '')).join('\n')}\n}`;
const PRINT_V = 'for (int x : v) cout << x << " ";';
const sp = (xs) => xs.join(' ');

const WORDS = ['banana', 'parallel', 'committee', 'mississippi', 'bookkeeper', 'balloon', 'success', 'referee', 'coffee', 'letter'];
const SHORT = ['tree', 'graph', 'heap', 'stack', 'queue', 'array', 'trie', 'node', 'edge', 'loop', 'hash', 'set'];

export const CPP_DSA2_QUOTA = Object.freeze({ easy: 120, medium: 68, hard: 35 });

export const cppDsa2 = [
  // ======================================================================= EASY
  T({
    id: 'cpp2-vector-ops',
    difficulty: 'easy',
    topic: 'arrays',
    max: 15,
    make(r) {
      const vals = r.distinctInts(7, 1, 30);
      const start = vals.slice(0, 3);
      let v = [...start];
      let alt = [...start]; // insert/erase one position off
      let prev = null;
      const lines = [];
      let vi = 3;
      for (let s = 0; s < 3; s++) {
        prev = [...v];
        const op = r.pick(v.length ? ['push', 'pop', 'insert', 'erase'] : ['push', 'insert']);
        if (op === 'push') {
          const x = vals[vi++];
          lines.push(`v.push_back(${x});`);
          v.push(x);
          alt.push(x);
        } else if (op === 'pop') {
          lines.push('v.pop_back();');
          v.pop();
          alt.pop();
        } else if (op === 'insert') {
          const x = vals[vi++];
          const i = r.int(0, v.length - 1);
          lines.push(`v.insert(v.begin() + ${i}, ${x});`);
          v.splice(i, 0, x);
          alt.splice(Math.min(i + 1, alt.length), 0, x);
        } else {
          const i = r.int(0, v.length - 1);
          lines.push(`v.erase(v.begin() + ${i});`);
          v.splice(i, 1);
          alt.splice(Math.min(i + 1, alt.length - 1), 1);
        }
      }
      if (v.length < 2) return this.make(r);
      return {
        code: main([`vector<int> v = {${start.join(', ')}};`, ...lines, PRINT_V]),
        expected: sp(v),
        distractors: [sp(alt), sp(prev), sp([...v].reverse()), sp(start), sp(asc(v))],
        explanation: `push_back and pop_back work at the end. insert(v.begin() + i, x) puts x at index i, shifting the rest right, and erase(v.begin() + i) removes index i. The vector ends as ${sp(v)}.`,
      };
    },
  }),
  T({
    id: 'cpp2-char-arith',
    difficulty: 'easy',
    topic: 'types',
    max: 15,
    make(r) {
      const k = r.int(1, 20);
      const kind = r.pick(['charVar', 'promote', 'digit', 'upper']);
      const letter = String.fromCharCode(97 + k);
      if (kind === 'charVar') {
        return {
          code: main([`char c = 'a' + ${k};`, 'cout << c;']),
          expected: letter,
          distractors: [String(97 + k), String.fromCharCode(98 + k), 'a', letter.toUpperCase()],
          explanation: `A char is a small integer: 'a' is 97, so 'a' + ${k} is ${97 + k}. Stored in a char variable, cout prints it as the character '${letter}'.`,
        };
      }
      if (kind === 'promote') {
        return {
          code: main([`cout << 'a' + ${k};`]),
          expected: String(97 + k),
          distractors: [letter, String(96 + k), `a${k}`, String(98 + k)],
          explanation: `'a' + ${k} is computed as an int (char values are promoted to int in arithmetic), so cout prints the number ${97 + k}, not a letter. Cast with (char) to print '${letter}'.`,
        };
      }
      if (kind === 'digit') {
        const d = r.int(0, 9);
        const m = r.int(1, 9);
        return {
          code: main([`char d = '${d}';`, `cout << (d - '0') * ${m};`]),
          expected: String(d * m),
          distractors: [String((48 + d) * m), String(d * m + 48), `${d}${m}`, String(d + m)],
          explanation: `Digit characters are consecutive, so d - '0' turns '${d}' into the number ${d}. Times ${m} gives ${d * m}. This is how you parse digits by hand.`,
        };
      }
      const K = k % 26;
      const up = String.fromCharCode(65 + K);
      return {
        code: main([`cout << (char)('A' + ${K});`]),
        expected: up,
        distractors: [String(65 + K), up.toLowerCase(), String.fromCharCode(66 + K), 'A'],
        explanation: `'A' + ${K} is the int ${65 + K}; the (char) cast makes cout print it as a character: '${up}'.`,
      };
    },
  }),
  T({
    id: 'cpp2-bool-print',
    difficulty: 'easy',
    topic: 'operators',
    max: 15,
    make(r) {
      const a = r.int(1, 20);
      const b = r.bool(0.2) ? a : r.int(1, 20);
      const ops = r.sample(['<', '>', '==', '!=', '<=', '>='], 2);
      const ev = (op) => ({ '<': a < b, '>': a > b, '==': a === b, '!=': a !== b, '<=': a <= b, '>=': a >= b })[op];
      const v = ops.map(ev);
      if (v[0] === v[1] && r.bool(0.5)) return this.make(r);
      const alpha = r.bool(0.35);
      const show = (bs, words) => bs.map((x) => (words ? String(x) : x ? '1' : '0')).join(' ');
      return {
        code: main([`int a = ${a}, b = ${b};`, `cout << ${alpha ? 'boolalpha << ' : ''}(a ${ops[0]} b) << " " << (a ${ops[1]} b);`]),
        expected: show(v, alpha),
        distractors: [show(v, !alpha), show(v.map((x) => !x), alpha), show(v.map((x) => !x), !alpha), show([v[0], !v[1]], alpha), show([!v[0], v[1]], alpha)],
        explanation: alpha
          ? `boolalpha makes cout print bools as true and false. a ${ops[0]} b is ${v[0]}, and a ${ops[1]} b is ${v[1]}.`
          : `By default cout prints a bool as 1 or 0, not true or false. a ${ops[0]} b is ${v[0] ? 1 : 0}, and a ${ops[1]} b is ${v[1] ? 1 : 0}.`,
      };
    },
  }),
  T({
    id: 'cpp2-string-ops',
    difficulty: 'easy',
    topic: 'strings',
    max: 15,
    make(r) {
      const w = r.pick(SHORT);
      const kind = r.pick(['append', 'substrTail', 'toString', 'repeat']);
      if (kind === 'append') {
        const add = r.pick(['s', 'ed', 'ing', 'er']);
        const t = w + add;
        return {
          code: main([`string s = "${w}";`, `s += "${add}";`, 'cout << s.size() << " " << s.back();']),
          expected: `${t.length} ${t.at(-1)}`,
          distractors: [`${w.length} ${w.at(-1)}`, `${t.length} ${t[0]}`, `${t.length - 1} ${t.at(-1)}`, `${t.length + 1} ${t.at(-1)}`],
          explanation: `+= appends in place, so s is "${t}": size ${t.length}, and back() is its last character, '${t.at(-1)}'.`,
        };
      }
      if (kind === 'substrTail') {
        const i = r.int(1, w.length - 2);
        return {
          code: main([`string s = "${w}";`, `cout << s.substr(${i});`]),
          expected: w.slice(i),
          distractors: [w.slice(0, i), w.slice(i + 1), w[i], w.slice(i - 1)],
          explanation: `With one argument, substr(${i}) takes everything from index ${i} to the end: "${w.slice(i)}".`,
        };
      }
      if (kind === 'toString') {
        const n = r.int(2, 99);
        const m = r.int(1, 9);
        return {
          code: main([`int n = ${n};`, `cout << to_string(n) + "${m}";`]),
          expected: `${n}${m}`,
          distractors: [String(n + m), `${m}${n}`, `${n} ${m}`, String(n * 10)],
          explanation: `to_string turns ${n} into the string "${n}", and + on two strings concatenates them: "${n}${m}".`,
        };
      }
      const k = r.int(2, 5);
      const c = r.pick(['x', '*', '#', 'z']);
      return {
        code: main([`string t(${k}, '${c}');`, `cout << t << t.size();`]),
        expected: `${c.repeat(k)}${k}`,
        distractors: [`${c}${k}`, `${c.repeat(k)} ${k}`, `${c.repeat(k - 1)}${k - 1}`, `${k}${c.repeat(k)}`],
        explanation: `string t(${k}, '${c}') builds a string of ${k} copies of '${c}'. cout prints it and then its size with no space between: ${c.repeat(k)}${k}.`,
      };
    },
  }),
  T({
    id: 'cpp2-while-loop',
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
          code: main([`int n = ${n}, count = 0;`, 'while (n > 0) {', '    n /= 2;', '    count++;', '}', 'cout << count;']),
          expected: String(c),
          distractors: [c + 1, c - 1, Math.floor(n / 2), Math.ceil(Math.log2(n)) === c ? c + 2 : Math.ceil(Math.log2(n))],
          explanation: `n /= 2 on an int drops the fraction, so ${n} halves down to 0 in ${c} steps, one per bit of ${n} (${n.toString(2)}).`,
        };
      }
      if (kind === 'digits') {
        const n = r.int(100, 99999);
        const ds = String(n).split('').map(Number);
        const s = sum(ds);
        return {
          code: main([`int n = ${n}, total = 0;`, 'while (n > 0) {', '    total += n % 10;', '    n /= 10;', '}', 'cout << total;']),
          expected: String(s),
          distractors: [ds.length, s - ds[ds.length - 1], s + ds[0], n % 10],
          explanation: `n % 10 is the last digit and n /= 10 drops it: ${ds.join(' + ')} = ${s}.`,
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
        code: main([`int n = ${n}, steps = 0;`, 'while (n != 1) {', '    n = (n % 2 == 0) ? n / 2 : 3 * n + 1;', '    steps++;', '}', 'cout << steps;']),
        expected: String(steps),
        distractors: [steps + 1, steps - 1, Math.floor(Math.log2(n)), n],
        explanation: `Halve even numbers and send odd n to 3n + 1, counting steps until n reaches 1. From ${n} that takes ${steps} steps.`,
      };
    },
  }),
  T({
    id: 'cpp2-array-sizeof',
    difficulty: 'easy',
    topic: 'arrays',
    max: 15,
    make(r) {
      const n = r.int(5, 8);
      const a = r.distinctInts(n, 1, 30);
      const kind = r.pick(['even', 'oddIdx', 'max']);
      const head = [`int a[] = {${a.join(', ')}};`, 'int n = sizeof(a) / sizeof(a[0]);'];
      if (kind === 'even') {
        const c = a.filter((x) => x % 2 === 0).length;
        return {
          code: main([...head, 'int c = 0;', 'for (int i = 0; i < n; i++)', '    if (a[i] % 2 == 0) c++;', 'cout << n << " " << c;']),
          expected: `${n} ${c}`,
          distractors: [`${n * 4} ${c}`, `${n} ${n - c}`, `4 ${c}`, `${n - 1} ${c}`],
          explanation: `sizeof(a) is the whole array's size in bytes and sizeof(a[0]) one element's, so their ratio is the length, ${n}. (This only works on a real array, not a pointer.) ${c} of the values are even.`,
        };
      }
      if (kind === 'oddIdx') {
        const s = sum(a.filter((_, i) => i % 2 === 1));
        return {
          code: main([...head, 'int s = 0;', 'for (int i = 1; i < n; i += 2) s += a[i];', 'cout << s;']),
          expected: String(s),
          distractors: [sum(a.filter((_, i) => i % 2 === 0)), sum(a.filter((x) => x % 2 === 1)), sum(a), s - a[1]],
          explanation: `i takes the odd indices 1, 3, 5, …, so it adds ${a.filter((_, i) => i % 2 === 1).join(' + ')} = ${s}.`,
        };
      }
      const m = Math.max(...a);
      return {
        code: main([...head, 'int best = a[0], at = 0;', 'for (int i = 1; i < n; i++)', '    if (a[i] > best) { best = a[i]; at = i; }', 'cout << best << " " << at;']),
        expected: `${m} ${a.indexOf(m)}`,
        distractors: [`${m} ${a.indexOf(m) + 1}`, `${Math.min(...a)} ${a.indexOf(Math.min(...a))}`, `${m} ${n - 1}`, `${a.at(-1)} ${n - 1}`],
        explanation: `The loop keeps the largest value so far and its index: ${m} at index ${a.indexOf(m)}.`,
      };
    },
  }),
  T({
    id: 'cpp2-sort-algo',
    difficulty: 'easy',
    topic: 'sorting',
    max: 15,
    make(r) {
      const v = r.distinctInts(r.int(5, 6), 1, 50);
      const kind = r.pick(['asc', 'desc', 'partial', 'reverse']);
      const lit = `vector<int> v = {${v.join(', ')}};`;
      if (kind === 'partial') {
        const k = r.int(2, v.length - 2);
        const res = [...asc(v.slice(0, k)), ...v.slice(k)];
        if (sp(res) === sp(asc(v))) return this.make(r);
        return {
          code: main([lit, `sort(v.begin(), v.begin() + ${k});`, PRINT_V]),
          expected: sp(res),
          distractors: [sp(asc(v)), sp([...asc(v).slice(0, k), ...v.filter((x) => !asc(v).slice(0, k).includes(x))]), sp(v), sp([...v.slice(0, k), ...asc(v.slice(k))])],
          explanation: `sort works on the range [begin, begin + ${k}), so only the first ${k} elements are sorted; the rest stay where they were: ${sp(res)}.`,
        };
      }
      const res = kind === 'asc' ? asc(v) : kind === 'desc' ? asc(v).reverse() : [...v].reverse();
      const call = kind === 'asc' ? 'sort(v.begin(), v.end());' : kind === 'desc' ? 'sort(v.begin(), v.end(), greater<int>());' : 'reverse(v.begin(), v.end());';
      return {
        code: main([lit, call, PRINT_V]),
        expected: sp(res),
        distractors: [sp(asc(v)), sp(asc(v).reverse()), sp([...v].reverse()), sp(v)],
        explanation:
          kind === 'reverse'
            ? `reverse flips the order without sorting: ${sp(res)}.`
            : `sort(begin, end) sorts ascending; with greater<int>() it sorts descending. Result: ${sp(res)}. std::sort is O(n log n) and not stable.`,
      };
    },
  }),
  T({
    id: 'cpp2-precedence',
    difficulty: 'easy',
    topic: 'operators',
    max: 12,
    make(r) {
      const a = r.int(2, 9);
      const b = r.int(2, 9);
      const c = r.int(2, 9);
      const kind = r.pick(['compound', 'mixed', 'identity']);
      if (kind === 'compound') {
        return {
          code: main([`int x = ${a};`, `x *= ${b} + ${c};`, 'cout << x;']),
          expected: String(a * (b + c)),
          distractors: [a * b + c, a + b + c, a * b * c, (a + b) * c],
          explanation: `The whole right side is evaluated first, so x *= ${b} + ${c} means x = x × (${b} + ${c}) = ${a * (b + c)}, not ${a} × ${b} + ${c}.`,
        };
      }
      if (kind === 'mixed') {
        return {
          code: main([`cout << ${a} + ${b} * ${c} << " " << (${a} + ${b}) * ${c};`]),
          expected: `${a + b * c} ${(a + b) * c}`,
          distractors: [`${(a + b) * c} ${(a + b) * c}`, `${a + b * c} ${a + b * c}`, `${(a + b) * c} ${a + b * c}`, `${a * b + c} ${(a + b) * c}`],
          explanation: `* binds tighter than +, so ${a} + ${b} * ${c} = ${a + b * c}; the parentheses force the addition first: ${(a + b) * c}.`,
        };
      }
      const x = r.int(10, 60);
      const y = r.int(3, 9);
      return {
        code: main([`int a = ${x}, b = ${y};`, 'cout << a / b * b << " " << a / b * b + a % b;']),
        expected: `${Math.floor(x / y) * y} ${x}`,
        distractors: [`${x} ${x}`, `${x} ${x + (x % y)}`, `${Math.floor(x / y) * y} ${Math.floor(x / y) * y}`, `${Math.floor(x / y)} ${x}`],
        explanation: `a / b is int division (${Math.floor(x / y)}), so a / b * b rounds a down to a multiple of b: ${Math.floor(x / y) * y}. Adding back a % b (${x % y}) always restores a = ${x}.`,
      };
    },
  }),
  T({
    id: 'cpp2-set-basic',
    difficulty: 'easy',
    topic: 'hashing',
    max: 15,
    make(r) {
      const a = ints(r, 7, 1, 20);
      const s = asc([...new Set(a)]);
      if (s.length === a.length) return this.make(r);
      const lit = `set<int> s = {${a.join(', ')}};`;
      const kind = r.pick(['ends', 'all', 'count']);
      if (kind === 'ends') {
        return {
          code: main([lit, 'cout << s.size() << " " << *s.begin() << " " << *s.rbegin();']),
          expected: `${s.length} ${s[0]} ${s.at(-1)}`,
          distractors: [`${a.length} ${s[0]} ${s.at(-1)}`, `${s.length} ${a[0]} ${a.at(-1)}`, `${s.length} ${s.at(-1)} ${s[0]}`, `${a.length} ${a[0]} ${a.at(-1)}`],
          explanation: `A set stores each value once, kept sorted, so it has ${s.length} elements; begin() is the smallest (${s[0]}) and rbegin() the largest (${s.at(-1)}).`,
        };
      }
      if (kind === 'all') {
        return {
          code: main([lit, 'for (int x : s) cout << x << " ";']),
          expected: sp(s),
          distractors: [sp([...new Set(a)]), sp(a), sp([...s].reverse()), sp(asc(a))],
          explanation: `std::set is ordered (a balanced tree), so iterating gives the distinct values in ascending order, whatever the insertion order: ${sp(s)}.`,
        };
      }
      const present = r.pick(s);
      let absent;
      do absent = r.int(1, 20);
      while (s.includes(absent));
      return {
        code: main([lit, `cout << s.count(${present}) << " " << s.count(${absent});`]),
        expected: '1 0',
        distractors: [`${a.filter((x) => x === present).length} 0`, '1 -1', 'true false', '0 1'],
        explanation: `A set holds each value at most once, so count() is always 0 or 1: ${present} is there, ${absent} is not. (A multiset would count duplicates.)`,
      };
    },
  }),
  T({
    id: 'cpp2-range-for',
    difficulty: 'easy',
    topic: 'references',
    max: 12,
    make(r) {
      const v = r.distinctInts(r.int(3, 5), 1, 9);
      const op = r.pick([
        ['x *= 2;', (x) => x * 2],
        ['x += 10;', (x) => x + 10],
        ['x = 0;', () => 0],
      ]);
      const decl = r.pick(['int x', 'int& x', 'auto x', 'auto& x']);
      const ref = decl.includes('&');
      const after = ref ? v.map(op[1]) : v;
      return {
        code: main([`vector<int> v = {${v.join(', ')}};`, `for (${decl} : v) ${op[0]}`, PRINT_V]),
        expected: sp(after),
        distractors: [sp(ref ? v : v.map(op[1])), sp(after.slice(0, -1)), sp([...after].reverse()), sp(v.map((x, i) => (i === 0 ? op[1](x) : x)))],
        explanation: ref
          ? `With ${decl}, x is a reference to each element, so the loop changes the vector itself: ${sp(after)}.`
          : `${decl} is a copy of each element. Changing the copy leaves v as it was: ${sp(v)}. Write ${decl}& to modify in place.`,
      };
    },
  }),
  T({
    id: 'cpp2-algo-misc',
    difficulty: 'easy',
    topic: 'arrays',
    max: 12,
    make(r) {
      const v = ints(r, 6, 1, 9);
      const lit = `vector<int> v = {${v.join(', ')}};`;
      const kind = r.pick(['accumulate', 'maxIdx', 'count']);
      if (kind === 'accumulate') {
        const init = r.pick([0, 10, 100]);
        return {
          code: main([lit, `cout << accumulate(v.begin(), v.end(), ${init});`]),
          expected: String(sum(v) + init),
          distractors: [String(sum(v)), String(sum(v) + init + v[0]), String(init), String(sum(v.slice(1)) + init)],
          explanation: `accumulate adds every element to the starting value ${init}: ${init} + ${v.join(' + ')} = ${sum(v) + init}.`,
        };
      }
      if (kind === 'maxIdx') {
        const m = Math.max(...v);
        const i = v.indexOf(m);
        return {
          code: main([lit, 'auto it = max_element(v.begin(), v.end());', 'cout << *it << " " << it - v.begin();']),
          expected: `${m} ${i}`,
          distractors: [`${m} ${v.lastIndexOf(m) === i ? i + 1 : v.lastIndexOf(m)}`, `${m} ${i + 1}`, `${Math.min(...v)} ${v.indexOf(Math.min(...v))}`, `${i} ${m}`],
          explanation: `max_element returns an iterator to the first largest element. *it is the value (${m}); subtracting v.begin() gives its index (${i}).`,
        };
      }
      const x = r.pick(v);
      const c = v.filter((y) => y === x).length;
      return {
        code: main([lit, `cout << count(v.begin(), v.end(), ${x});`]),
        expected: String(c),
        distractors: [c + 1, c - 1 || c + 2, v.indexOf(x), v.length],
        explanation: `std::count walks the range and counts elements equal to ${x}: ${c}.`,
      };
    },
  }),
  T({
    id: 'cpp2-int-types',
    difficulty: 'easy',
    topic: 'arithmetic',
    max: 12,
    make(r) {
      const kind = r.pick(['unsigned', 'cast', 'cast', 'unsigned']);
      if (kind === 'unsigned') {
        const k = r.int(1, 9);
        const v = 2 ** 32 - k;
        return {
          code: main(['unsigned int x = 0;', `x = x - ${k};`, 'cout << x;']),
          expected: String(v),
          distractors: [String(-k), '0', String(2 ** 31 - k), String(2 ** 32 + k)],
          explanation: `Unsigned arithmetic wraps around modulo 2^32, so 0 − ${k} becomes 4294967296 − ${k} = ${v}. That is why size() − 1 on an empty vector is a huge number, not −1.`,
        };
      }
      const a = r.int(50000, 99999);
      const exact = BigInt(a) * BigInt(a);
      const wrapped = Number(BigInt.asIntN(32, exact));
      return {
        code: main([`int a = ${a};`, 'long long b = (long long)a * a;', 'cout << b;']),
        expected: exact.toString(),
        distractors: [String(wrapped), String(2 ** 31 - 1), String(a * 2), exact.toString().slice(0, -1)],
        explanation: `${a} × ${a} = ${exact} is bigger than INT_MAX (2147483647). Casting one operand to long long first makes the multiplication 64-bit, so the result is exact. Writing long long b = a * a would multiply as int first and overflow.`,
      };
    },
  }),

  // ===================================================================== MEDIUM
  T({
    id: 'cpp2-map-order',
    difficulty: 'medium',
    topic: 'hashing',
    max: 12,
    make(r) {
      const words = Array.from({ length: r.int(5, 6) }, () => r.pick(SHORT.slice(0, 6)));
      const counts = new Map();
      for (const w of words) counts.set(w, (counts.get(w) ?? 0) + 1);
      const keys = [...counts.keys()].sort();
      const lit = `vector<string> words = {${words.map((w) => `"${w}"`).join(', ')}};`;
      const loop = ['map<string, int> m;', 'for (auto& w : words) m[w]++;'];
      if (r.bool()) {
        return {
          code: main([lit, ...loop, 'for (auto& p : m) cout << p.first << p.second << " ";']),
          expected: sp(keys.map((k) => `${k}${counts.get(k)}`)),
          distractors: [sp([...counts.keys()].map((k) => `${k}${counts.get(k)}`)), sp(keys.map((k) => `${k}1`)), sp([...keys].reverse().map((k) => `${k}${counts.get(k)}`)), sp(words.map((w) => `${w}1`))],
          explanation: `m[w]++ starts a missing key at 0 and adds 1. std::map keeps its keys sorted, so iteration is alphabetical, not in insertion order: ${sp(keys.map((k) => `${k}${counts.get(k)}`))}.`,
        };
      }
      const missing = r.pick(SHORT.slice(6));
      return {
        code: main([lit, ...loop, `int z = m["${missing}"];`, 'cout << z << " " << m.size();']),
        expected: `0 ${keys.length + 1}`,
        distractors: [`0 ${keys.length}`, `-1 ${keys.length}`, `0 ${words.length + 1}`, `1 ${keys.length + 1}`],
        explanation: `operator[] inserts a key it doesn't find, with value 0, so just reading m["${missing}"] into z adds a key: the size grows from ${keys.length} to ${keys.length + 1}. Use m.count() or m.find() to check without inserting.`,
      };
    },
  }),
  T({
    id: 'cpp2-priority-queue',
    difficulty: 'medium',
    topic: 'heaps',
    max: 12,
    make(r) {
      const a = r.distinctInts(r.int(5, 6), 1, 50);
      const min = r.bool(0.4);
      const order = min ? asc(a) : asc(a).reverse();
      const decl = min ? 'priority_queue<int, vector<int>, greater<int>> pq;' : 'priority_queue<int> pq;';
      return {
        code: main([decl, `for (int x : {${a.join(', ')}}) pq.push(x);`, 'cout << pq.top() << " ";', 'pq.pop();', 'pq.pop();', 'cout << pq.top() << " " << pq.size();']),
        expected: `${order[0]} ${order[2]} ${a.length - 2}`,
        distractors: [`${order.at(-1)} ${order.at(-3)} ${a.length - 2}`, `${order[0]} ${order[1]} ${a.length - 2}`, `${a[0]} ${a[2]} ${a.length - 2}`, `${order[0]} ${order[2]} ${a.length}`],
        explanation: min
          ? `With greater<int>, the priority_queue is a min-heap: top() is the smallest (${order[0]}). After two pops the top is the third smallest, ${order[2]}, with ${a.length - 2} left.`
          : `priority_queue<int> is a max-heap by default: top() is the largest (${order[0]}). After two pops the top is the third largest, ${order[2]}, with ${a.length - 2} left.`,
      };
    },
  }),
  T({
    id: 'cpp2-deque',
    difficulty: 'medium',
    topic: 'deque',
    max: 10,
    make(r) {
      const vals = r.distinctInts(8, 1, 40);
      const d = [];
      const lines = [];
      let vi = 0;
      for (let s = 0; s < 6; s++) {
        const op = d.length >= 2 ? r.pick(['push_back', 'push_front', 'pop_back', 'pop_front']) : r.pick(['push_back', 'push_front']);
        if (op.startsWith('push')) {
          const x = vals[vi++];
          lines.push(`d.${op}(${x});`);
          if (op === 'push_back') d.push(x);
          else d.unshift(x);
        } else {
          lines.push(`d.${op}();`);
          if (op === 'pop_back') d.pop();
          else d.shift();
        }
      }
      if (d.length < 2) return this.make(r);
      return {
        code: main(['deque<int> d;', ...lines, 'cout << d.front() << " " << d.back() << " " << d.size();']),
        expected: `${d[0]} ${d.at(-1)} ${d.length}`,
        distractors: [`${d.at(-1)} ${d[0]} ${d.length}`, `${d[0]} ${d.at(-1)} ${d.length + 1}`, `${vals[0]} ${d.at(-1)} ${d.length}`, `${d[1]} ${d.at(-1)} ${d.length}`],
        explanation: `A deque supports O(1) pushes and pops at both ends. After the operations it holds (front to back) ${sp(d)}.`,
      };
    },
  }),
  T({
    id: 'cpp2-bounds',
    difficulty: 'medium',
    topic: 'searching',
    max: 12,
    make(r) {
      const v = asc(ints(r, r.int(7, 9), 1, 20));
      const x = r.bool(0.7) ? r.pick(v) : r.int(0, 21);
      const lo = v.filter((y) => y < x).length;
      const hi = v.filter((y) => y <= x).length;
      return {
        code: main([`vector<int> v = {${v.join(', ')}};`, `cout << lower_bound(v.begin(), v.end(), ${x}) - v.begin() << " "`, `     << upper_bound(v.begin(), v.end(), ${x}) - v.begin();`]),
        expected: `${lo} ${hi}`,
        distractors: [`${hi} ${lo}`, `${lo} ${hi - 1}`, `${lo + 1} ${hi + 1}`, `${lo} ${lo === hi ? lo + 1 : lo}`],
        explanation: `lower_bound points at the first element ≥ ${x} (index ${lo}); upper_bound at the first element > ${x} (index ${hi}). Their difference, ${hi - lo}, counts the copies of ${x}. Both are binary searches on a sorted range.`,
      };
    },
  }),
  T({
    id: 'cpp2-string-sort',
    difficulty: 'medium',
    topic: 'sorting',
    max: 10,
    make(r) {
      const pool = r.bool()
        ? r.sample(['apple', 'Banana', 'cherry', 'Apple', 'banana', 'Zed', 'kiwi', 'Mango'], 4)
        : r.sample(['10', '9', '100', '2', '25', '3', '30'], 4);
      const sorted = [...pool].sort();
      const ci = [...pool].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()) || (a < b ? -1 : 1));
      const num = /^\d+$/.test(pool[0]) ? [...pool].sort((a, b) => Number(a) - Number(b)) : ci;
      if (sp(sorted) === sp(num)) return this.make(r);
      return {
        code: main([`vector<string> v = {${pool.map((w) => `"${w}"`).join(', ')}};`, 'sort(v.begin(), v.end());', 'for (auto& s : v) cout << s << " ";']),
        expected: sp(sorted),
        distractors: [sp(num), sp([...sorted].reverse()), sp(pool), sp(ci) === sp(num) ? sp([...num].reverse()) : sp(ci)],
        explanation: /^\d+$/.test(pool[0])
          ? `Strings compare character by character, so "100" < "2" because '1' < '2'. Sorting text that holds numbers gives ${sp(sorted)}, not numeric order.`
          : `Strings compare by character codes, and every uppercase letter (A = 65 … Z = 90) comes before every lowercase one (a = 97), so ${sp(sorted)}.`,
      };
    },
  }),
  T({
    id: 'cpp2-unique',
    difficulty: 'medium',
    topic: 'sorting',
    max: 10,
    make(r) {
      const v = ints(r, r.int(6, 7), 1, 5);
      const sorted = r.bool(0.5);
      const base = sorted ? asc(v) : v;
      const res = base.filter((x, i) => i === 0 || x !== base[i - 1]);
      const allUnique = asc([...new Set(v)]);
      if (!sorted && sp(res) === sp([...new Set(v)])) return this.make(r);
      return {
        code: main([`vector<int> v = {${v.join(', ')}};`, ...(sorted ? ['sort(v.begin(), v.end());'] : []), 'v.erase(unique(v.begin(), v.end()), v.end());', PRINT_V]),
        expected: sp(res),
        distractors: [sp(sorted ? [...new Set(v)] : allUnique), sp([...new Set(v)]), sp(base), sp(sorted ? v.filter((x, i) => i === 0 || x !== v[i - 1]) : asc(res))],
        explanation: sorted
          ? `After sorting, equal values sit next to each other, so unique + erase leaves each value once: ${sp(res)}.`
          : `unique only removes neighbouring duplicates; it doesn't sort. Without sort first, repeated values that aren't adjacent stay: ${sp(res)}.`,
      };
    },
  }),
  T({
    id: 'cpp2-prefix',
    difficulty: 'medium',
    topic: 'prefix-sums',
    max: 10,
    make(r) {
      const a = ints(r, r.int(6, 7), 1, 9);
      const n = a.length;
      const l = r.int(1, n - 3);
      const rr = r.int(l + 1, n - 1);
      const p = [0];
      for (const x of a) p.push(p.at(-1) + x);
      const v = p[rr + 1] - p[l];
      return {
        code: main([`vector<int> a = {${a.join(', ')}};`, 'vector<int> p(a.size() + 1, 0);', 'for (size_t i = 0; i < a.size(); i++) p[i + 1] = p[i] + a[i];', `cout << p[${rr + 1}] - p[${l}] << " " << p.back();`]),
        expected: `${v} ${p.at(-1)}`,
        distractors: [`${p[rr] - p[l]} ${p.at(-1)}`, `${p[rr + 1] - p[l + 1]} ${p.at(-1)}`, `${v} ${p.at(-2)}`, `${p[rr + 1] - p[l - 1] ?? v + 1} ${p.at(-1)}`],
        explanation: `p[i] holds the sum of the first i elements (p[0] = 0), so p[${rr + 1}] − p[${l}] is the sum of a[${l}..${rr}]: ${a.slice(l, rr + 1).join(' + ')} = ${v}. p.back() is the total, ${p.at(-1)}.`,
      };
    },
  }),
  T({
    id: 'cpp2-pair-sort',
    difficulty: 'medium',
    topic: 'sorting',
    max: 10,
    make(r) {
      const pairs = Array.from({ length: 4 }, () => [r.int(1, 3), r.int(1, 9)]);
      const key = (p) => `(${p[0]},${p[1]})`;
      if (new Set(pairs.map((p) => p[0])).size === 4 || new Set(pairs.map(key)).size < 4) return this.make(r);
      const lex = [...pairs].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const firstOnly = [...pairs].sort((a, b) => a[0] - b[0]);
      const bySecond = [...pairs].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
      if (sp(lex.map(key)) === sp(firstOnly.map(key))) return this.make(r);
      return {
        code: main([`vector<pair<int, int>> v = {${pairs.map((p) => `{${p[0]}, ${p[1]}}`).join(', ')}};`, 'sort(v.begin(), v.end());', 'for (auto& p : v) cout << "(" << p.first << "," << p.second << ") ";']),
        expected: sp(lex.map(key)),
        distractors: [sp(firstOnly.map(key)), sp(bySecond.map(key)), sp(pairs.map(key)), sp([...lex].reverse().map(key))],
        explanation: `Pairs compare lexicographically: by first, and when the firsts are equal, by second. So ties on first are ordered by second: ${sp(lex.map(key))}.`,
      };
    },
  }),
  T({
    id: 'cpp2-two-pointer',
    difficulty: 'medium',
    topic: 'two-pointers',
    max: 10,
    make(r) {
      const a = asc(r.distinctInts(r.int(6, 7), 1, 20));
      const i0 = r.int(0, a.length - 2);
      const j0 = r.int(i0 + 1, a.length - 1);
      const t = a[i0] + a[j0] + r.pick([0, 0, 1]);
      let i = 0;
      let j = a.length - 1;
      let steps = 0;
      let found = false;
      while (i < j) {
        steps++;
        const s = a[i] + a[j];
        if (s === t) {
          found = true;
          break;
        }
        if (s < t) i++;
        else j--;
      }
      const out = found ? `${i} ${j} ${steps}` : `-1 -1 ${steps}`;
      return {
        code: main([`vector<int> a = {${a.join(', ')}};`, `int i = 0, j = a.size() - 1, steps = 0, t = ${t};`, 'while (i < j) {', '    steps++;', '    int s = a[i] + a[j];', '    if (s == t) break;', '    if (s < t) i++;', '    else j--;', '}', 'if (i < j) cout << i << " " << j << " " << steps;', 'else cout << "-1 -1 " << steps;']),
        expected: out,
        distractors: [found ? `${i} ${j} ${steps + 1}` : `-1 -1 ${steps + 1}`, found ? `${j} ${i} ${steps}` : `${i0} ${j0} ${steps}`, found ? `-1 -1 ${steps}` : `0 ${a.length - 1} ${steps}`, `${i0} ${j0} ${a.length - 1}`],
        explanation: found
          ? `On sorted data, a sum that is too small moves i right and one that is too big moves j left. After ${steps} checks a[${i}] + a[${j}] = ${t}.`
          : `The pointers move inward until they meet without any pair summing to ${t}, after ${steps} checks. Each step discards one candidate, so it is O(n).`,
      };
    },
  }),

  // ======================================================================= HARD
  T({
    id: 'cpp2-memo-calls',
    difficulty: 'hard',
    topic: 'dynamic-programming',
    max: 8,
    make(r) {
      const k = r.int(10, 78);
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
        code: main([`long long v = f(${k});`, 'cout << v << " " << calls;'], 'long long memo[100];\nint calls = 0;\n\nlong long f(int n) {\n    calls++;\n    if (n < 2) return n;\n    if (memo[n]) return memo[n];\n    return memo[n] = f(n - 1) + f(n - 2);\n}'),
        expected: `${v} ${calls}`,
        distractors: [`${v} ${k + 1}`, `${v} ${calls + 1}`, `${String(v).slice(0, -1)} ${calls}`, `${v} ${k}`],
        explanation: `A global array starts zeroed, and fib(n) > 0 for n ≥ 2, so memo[n] != 0 means "already computed". calls++ happens before the check, so cache hits count too: ${calls} calls. (f is called on its own line first: in C++14, cout << f(n) << calls may read calls before f runs.) long long matters: f(${k}) = ${v}${v > 2147483647 ? ' would overflow an int' : ''}.`,
      };
    },
  }),
  T({
    id: 'cpp2-knapsack',
    difficulty: 'hard',
    topic: 'dynamic-programming',
    max: 8,
    make(r) {
      const n = 3;
      const w = ints(r, n, 1, 5);
      const val = ints(r, n, 2, 12);
      const W = r.int(5, 9);
      const down = r.bool(0.6);
      const dp = Array(W + 1).fill(0);
      for (let i = 0; i < n; i++) {
        if (down) for (let c = W; c >= w[i]; c--) dp[c] = Math.max(dp[c], dp[c - w[i]] + val[i]);
        else for (let c = w[i]; c <= W; c++) dp[c] = Math.max(dp[c], dp[c - w[i]] + val[i]);
      }
      const other = Array(W + 1).fill(0);
      for (let i = 0; i < n; i++) {
        if (!down) for (let c = W; c >= w[i]; c--) other[c] = Math.max(other[c], other[c - w[i]] + val[i]);
        else for (let c = w[i]; c <= W; c++) other[c] = Math.max(other[c], other[c - w[i]] + val[i]);
      }
      if (dp[W] === other[W] && r.bool(0.7)) return this.make(r);
      const loop = down ? 'for (int c = W; c >= w[i]; c--)' : 'for (int c = w[i]; c <= W; c++)';
      return {
        code: main([`int w[] = {${w.join(', ')}}, val[] = {${val.join(', ')}};`, `int W = ${W};`, 'vector<int> dp(W + 1, 0);', 'for (int i = 0; i < 3; i++)', `    ${loop}`, '        dp[c] = max(dp[c], dp[c - w[i]] + val[i]);', 'cout << dp[W];']),
        expected: String(dp[W]),
        distractors: [String(other[W]), String(sum(val)), String(dp[W] + 1), String(Math.max(...val)), String(dp[W - 1])],
        explanation: down
          ? `Going down from W means dp[c − w[i]] still holds the value from before item i, so each item is used at most once (0/1 knapsack): ${dp[W]}.`
          : `Going up from w[i] means dp[c − w[i]] may already include item i, so items can be reused (unbounded knapsack): ${dp[W]}. Loop downwards for 0/1 knapsack.`,
      };
    },
  }),
  T({
    id: 'cpp2-bfs-order',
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
      const bfs = (g) => {
        const seen = Array(n).fill(false);
        seen[0] = true;
        const q = [0];
        const out = [];
        while (q.length) {
          const u = q.shift();
          out.push(u);
          for (const v of g[u]) if (!seen[v]) {
            seen[v] = true;
            q.push(v);
          }
        }
        return out;
      };
      const got = bfs(adj);
      const sortedAdj = adj.map((l) => asc(l));
      const alt = bfs(sortedAdj);
      if (sp(got) === sp(alt) && r.bool(0.7)) return this.make(r);
      const dfs = [];
      const seen = Array(n).fill(false);
      const go = (u) => {
        seen[u] = true;
        dfs.push(u);
        for (const v of adj[u]) if (!seen[v]) go(v);
      };
      go(0);
      return {
        code: main([`vector<pair<int, int>> edges = {${E.map(([u, v]) => `{${u}, ${v}}`).join(', ')}};`, 'vector<vector<int>> adj(6);', 'for (auto& e : edges) {', '    adj[e.first].push_back(e.second);', '    adj[e.second].push_back(e.first);', '}', 'vector<bool> seen(6, false);', 'queue<int> q;', 'q.push(0);', 'seen[0] = true;', 'while (!q.empty()) {', '    int u = q.front(); q.pop();', '    cout << u << " ";', '    for (int v : adj[u])', '        if (!seen[v]) { seen[v] = true; q.push(v); }', '}']),
        expected: sp(got),
        distractors: [sp(alt), sp(dfs), sp([0, 1, 2, 3, 4, 5]), sp([0, ...got.slice(1).reverse()])],
        explanation: `Neighbours are visited in the order they were added to adj, which follows the edge list, not numeric order. Marking a node as seen when it is queued (not when it is popped) keeps it from being queued twice. Order: ${sp(got)}.`,
      };
    },
  }),
  T({
    id: 'cpp2-mixed-arith',
    difficulty: 'hard',
    topic: 'arithmetic',
    max: 8,
    make(r) {
      const kind = r.pick(['intFirst', 'doubleAssign', 'shift']);
      if (kind === 'shift') {
        const k = r.int(28, 31);
        const u = 2 ** k;
        const twice = (u * 2) % 2 ** 32;
        return {
          code: main([`unsigned int u = 1u << ${k};`, 'cout << u << " " << u * 2;']),
          expected: `${u} ${twice}`,
          distractors: [`${u} ${u * 2}`, `${u} ${-u}`, `${u / 2} ${u}`, `-${u} 0`],
          explanation: `1u << ${k} is 2^${k} = ${u}. unsigned int has 32 bits, so u * 2 wraps around modulo 2^32: ${twice}.`,
        };
      }
      const a = r.int(5, 25);
      const b = r.pick([2, 3, 4]);
      const m = r.pick([2, 3]);
      if (a % b === 0) return this.make(r);
      if (kind === 'intFirst') {
        const v = Math.floor(a / b) * m;
        return {
          code: main([`int x = ${a} / ${b} * ${m}.0;`, `double y = ${a} / ${b};`, `double z = ${a} / ${b}.0;`, 'cout << x << " " << y << " " << z;']),
          expected: `${v} ${Math.floor(a / b)} ${coutDouble(a / b)}`,
          distractors: [
            `${coutDouble((a / b) * m)} ${coutDouble(a / b)} ${coutDouble(a / b)}`,
            `${Math.floor((a / b) * m)} ${Math.floor(a / b)} ${coutDouble(a / b)}`,
            `${v} ${coutDouble(a / b)} ${coutDouble(a / b)}`,
            `${v} ${Math.floor(a / b)} ${Math.floor(a / b)}`,
          ],
          explanation: `${a} / ${b} is int division (${Math.floor(a / b)}) because both are ints, and that happens before anything meets a double. So x = ${Math.floor(a / b)} × ${m}.0 = ${v}, and y is ${Math.floor(a / b)} even though y is a double. Only ${a} / ${b}.0 divides in floating point: ${coutDouble(a / b)}.`,
        };
      }
      const v = coutDouble(a / b);
      return {
        code: main([`int a = ${a}, b = ${b};`, 'double avg = (a + b) / 2;', 'double ok = (a + b) / 2.0;', 'cout << avg << " " << ok;']),
        expected: `${Math.floor((a + b) / 2)} ${coutDouble((a + b) / 2)}`,
        distractors: [`${coutDouble((a + b) / 2)} ${coutDouble((a + b) / 2)}`, `${Math.floor((a + b) / 2)} ${Math.floor((a + b) / 2)}`, `${Math.ceil((a + b) / 2)} ${coutDouble((a + b) / 2)}`, `${v} ${coutDouble((a + b) / 2)}`].filter((x) => x !== `${Math.floor((a + b) / 2)} ${coutDouble((a + b) / 2)}`).concat([`${coutDouble((a + b) / 2)} ${Math.floor((a + b) / 2)}`]),
        explanation: `(a + b) / 2 is computed in int before it is stored in the double, so the .5 is already gone: ${Math.floor((a + b) / 2)}. Dividing by 2.0 makes it a floating-point division: ${coutDouble((a + b) / 2)}.`,
      };
    },
  }),
  T({
    id: 'cpp2-subset-count',
    difficulty: 'hard',
    topic: 'backtracking',
    max: 8,
    make(r) {
      const a = r.distinctInts(r.int(4, 6), 1, 10);
      const pick = a.filter(() => r.bool());
      if (pick.length < 2) return this.make(r);
      const t = sum(pick);
      let cnt = 0;
      let calls = 0;
      const go = (i, s) => {
        calls++;
        if (i === a.length) {
          if (s === t) cnt++;
          return;
        }
        go(i + 1, s + a[i]);
        go(i + 1, s);
      };
      go(0, 0);
      return {
        code: main([`go(0, 0);`, 'cout << cnt << " " << calls;'], `int a[] = {${a.join(', ')}};\nint n = ${a.length}, target = ${t}, cnt = 0, calls = 0;\n\nvoid go(int i, int s) {\n    calls++;\n    if (i == n) {\n        if (s == target) cnt++;\n        return;\n    }\n    go(i + 1, s + a[i]);\n    go(i + 1, s);\n}`),
        expected: `${cnt} ${calls}`,
        distractors: [`${cnt} ${2 ** a.length}`, `${cnt + 1} ${calls}`, `${cnt} ${calls - 1}`, `${cnt} ${2 * a.length + 1}`],
        explanation: `Each call branches into "take a[i]" and "skip a[i]", making a full binary tree with 2^${a.length} leaves and 2^${a.length + 1} − 1 = ${calls} calls. ${cnt} leaf/leaves hit the target ${t}. Pruning when s > target would cut the work.`,
      };
    },
  }),
  T({
    id: 'cpp2-dijkstra',
    difficulty: 'hard',
    topic: 'shortest-paths',
    max: 8,
    make(r) {
      const n = 5;
      const edges = [];
      const has = (u, v) => edges.some(([a, b]) => a === u && b === v);
      for (let i = 1; i < n; i++) edges.push([r.int(0, i - 1), i, r.int(1, 9)]);
      for (let g = 0; edges.length < 8 && g < 100; g++) {
        const u = r.int(0, n - 1);
        const v = r.int(1, n - 1);
        if (u !== v && !has(u, v)) edges.push([u, v, r.int(1, 9)]);
      }
      const dist = Array(n).fill(Infinity);
      dist[0] = 0;
      for (let k = 0; k < n; k++) for (const [u, v, w] of edges) if (dist[u] + w < dist[v]) dist[v] = dist[u] + w;
      const hop = Array(n).fill(Infinity);
      hop[0] = 0;
      const tree = edges.slice(0, n - 1);
      for (let k = 0; k < n; k++) for (const [u, v, w] of tree) if (hop[u] + w < hop[v]) hop[v] = hop[u] + w;
      if (sp(hop) === sp(dist) && r.bool(0.7)) return this.make(r);
      return {
        code: main([
          `vector<vector<pair<int, int>>> adj(${n});`,
          `int E[][3] = {${edges.map((e) => `{${e.join(', ')}}`).join(', ')}};`,
          'for (auto& e : E) adj[e[0]].push_back({e[1], e[2]});',
          `vector<int> dist(${n}, INT_MAX);`,
          'priority_queue<pair<int, int>, vector<pair<int, int>>, greater<pair<int, int>>> pq;',
          'dist[0] = 0;',
          'pq.push({0, 0});',
          'while (!pq.empty()) {',
          '    int d = pq.top().first, u = pq.top().second;',
          '    pq.pop();',
          '    if (d > dist[u]) continue;',
          '    for (auto& e : adj[u]) {',
          '        int v = e.first, w = e.second;',
          '        if (d + w < dist[v]) { dist[v] = d + w; pq.push({dist[v], v}); }',
          '    }',
          '}',
          'for (int d : dist) cout << d << " ";',
        ]),
        expected: sp(dist),
        distractors: [sp(hop), sp(dist.map((d, i) => (i === 0 ? 0 : d + 1))), sp(edges.slice(0, n - 1).reduce((acc, [, v, w]) => ((acc[v] = w), acc), [0, 0, 0, 0, 0])), sp([...dist].sort((a, b) => a - b))],
        explanation: `The priority queue (a min-heap on distance) always settles the closest unsettled node next, and stale entries are skipped with d > dist[u]. Edges are directed (from, to, weight). Shortest distances from 0: ${sp(dist)}.`,
      };
    },
  }),
];
