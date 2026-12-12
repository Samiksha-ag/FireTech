// Development arena: JavaScript output-prediction templates.
const T = (o) => ({ arena: 'development', language: 'javascript', ...o });

const WORDS = ['frontend', 'callback', 'promise', 'request', 'response', 'deploy', 'router', 'compiler', 'session', 'webhook', 'runtime', 'package'];
const KEYS = ['id', 'name', 'role', 'level', 'score', 'city', 'team'];
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const span = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);

const TYPEOF = [
  ['null', 'object', 'typeof null is "object". This bug dates from the first version of JavaScript and was kept for compatibility. Check for null with === null.', 'null'],
  ['[]', 'object', 'Arrays are objects, so typeof can’t tell them apart. Use Array.isArray().', 'array'],
  ['{}', 'object', 'A plain object literal is an object.', 'undefined'],
  ['undefined', 'undefined', 'typeof undefined is the string "undefined".', 'null'],
  ['NaN', 'number', 'NaN means "not a number", but its type is still number.', 'NaN'],
  ['(() => 1)', 'function', 'Functions are objects, but typeof reports "function" for anything callable.', 'object'],
  ['"42"', 'string', 'The quotes make it a string, even though it looks like a number.', 'number'],
  ['42n', 'bigint', 'The n suffix makes a BigInt, for integers beyond Number.MAX_SAFE_INTEGER.', 'number'],
  ['Symbol("id")', 'symbol', 'Symbol() makes a unique symbol value, which has its own type.', 'string'],
  ['(class {})', 'function', 'Classes are functions under the hood, so typeof says "function".', 'class'],
  ['Infinity', 'number', 'Infinity is a special number value.', 'infinity'],
  ['new Number(5)', 'object', 'new Number() creates a wrapper object. A plain 5 would be "number".', 'number'],
  ['typeof 1', 'string', 'typeof always returns a string, so typeof (typeof 1) is "string".', 'number'],
  ['new Date()', 'object', 'new Date() builds a Date object, and typeof reports every object that is not a function as "object". Use instanceof Date to check for dates.', 'date'],
];
const TYPE_POOL = ['object', 'undefined', 'number', 'string', 'function', 'boolean', 'null', 'array', 'symbol', 'bigint'];

const EQUALITY = [
  ['0 == ""', true, '"" converts to the number 0.'],
  ['0 == "0"', true, '"0" converts to the number 0.'],
  ['"" == "0"', false, 'both are strings, so they are compared as text, and the text differs.'],
  ['null == undefined', true, '== treats null and undefined as equal to each other, and to nothing else.'],
  ['null === undefined', false, '=== also compares types, and these are different types.'],
  ['NaN == NaN', false, 'NaN is not equal to anything, not even itself. Use Number.isNaN().'],
  ['[] == false', true, 'false becomes 0, and [] becomes "" and then 0.'],
  ['"1" == 1', true, '"1" converts to the number 1.'],
  ['"1" === 1', false, 'strict equality never converts, and a string is not a number.'],
  ['null == 0', false, 'null only loosely equals undefined. It is not converted to 0 for ==.'],
  ['[1] == 1', true, '[1] converts to "1", then to 1.'],
  ['undefined == 0', false, 'undefined only loosely equals null.'],
  ['[] == []', false, 'these are two different array objects, and objects are equal only if they are the same reference.'],
];

export const jsDev = [
  // ------------------------------------------------------------------ easy
  T({
    id: 'js-typeof',
    difficulty: 'easy',
    topic: 'types',
    make(r) {
      const [expr, type, why, trap] = r.pick(TYPEOF);
      return {
        code: `console.log(typeof ${expr});`,
        expected: type,
        distractors: [trap, ...r.shuffle(TYPE_POOL)],
        explanation: why,
      };
    },
  }),
  T({
    id: 'js-array-op',
    difficulty: 'easy',
    topic: 'arrays',
    make(r) {
      const nums = r.distinctInts(5, 1, 12);
      const list = `const nums = [${nums.join(', ')}];`;
      const kind = r.pick(['map', 'filter', 'even']);
      if (kind === 'map') {
        const k = r.int(2, 4);
        const res = nums.map((x) => x * k).join(',');
        return {
          code: `${list}\nconst out = nums.map((x) => x * ${k});\nconsole.log(out.join(','));`,
          expected: res,
          distractors: [nums.map((x) => x + k).join(','), nums.join(','), nums.map((x) => x * k).slice(1).join(','), String(sum(nums) * k)],
          explanation: `map runs x * ${k} on every element and returns a new array with the same length: ${res}.`,
        };
      }
      if (kind === 'filter') {
        const sorted = [...nums].sort((a, b) => a - b);
        const t = r.pick(sorted.slice(1, 4));
        const res = nums.filter((x) => x > t).join(',');
        return {
          code: `${list}\nconst out = nums.filter((x) => x > ${t});\nconsole.log(out.join(','));`,
          expected: res,
          distractors: [nums.filter((x) => x >= t).join(','), nums.filter((x) => x < t).join(','), nums.filter((x) => x <= t).join(','), nums.join(',')],
          explanation: `filter keeps only the elements where the callback returns true. Of the numbers, ${res} are greater than ${t}.`,
        };
      }
      let evens = nums.filter((x) => x % 2 === 0);
      if (!evens.length) nums[0] = 2 * r.int(1, 6);
      evens = nums.filter((x) => x % 2 === 0);
      const res = evens.join(',');
      return {
        code: `const nums = [${nums.join(', ')}];\nconst out = nums.filter((x) => x % 2 === 0);\nconsole.log(out.join(','));`,
        expected: res,
        distractors: [nums.filter((x) => x % 2 === 1).join(','), nums.map((x) => x % 2).join(','), nums.join(','), String(evens.length)],
        explanation: `x % 2 === 0 is true for even numbers, so filter keeps ${res}.`,
      };
    },
  }),
  T({
    id: 'js-string-slice',
    difficulty: 'easy',
    topic: 'strings',
    make(r) {
      const w = r.pick(WORDS);
      const kind = r.pick(['slice', 'neg', 'at']);
      if (kind === 'slice') {
        const a = r.int(0, 3);
        const b = r.int(a + 2, Math.min(w.length, a + 5));
        return {
          code: `console.log("${w}".slice(${a}, ${b}));`,
          expected: w.slice(a, b),
          distractors: [w.slice(a, b + 1), w.slice(a + 1, b + 1), w.slice(a + 1, b), w.slice(0, b)],
          explanation: `slice(${a}, ${b}) takes characters from index ${a} up to, but not including, index ${b}: "${w.slice(a, b)}".`,
        };
      }
      const k = r.int(2, 4);
      if (kind === 'neg') {
        return {
          code: `console.log("${w}".slice(-${k}));`,
          expected: w.slice(-k),
          distractors: [w.slice(-k - 1), w.slice(0, k), w.slice(-k + 1), w.slice(k)],
          explanation: `A negative start counts from the end, so slice(-${k}) returns the last ${k} characters: "${w.slice(-k)}".`,
        };
      }
      return {
        code: `console.log("${w}".at(-${k}));`,
        expected: w.at(-k),
        distractors: [w.at(-k + 1), w.at(-k - 1), w[k], w[k - 1], 'undefined'],
        explanation: `at(-${k}) counts from the end, with -1 being the last character. So it returns "${w.at(-k)}".`,
      };
    },
  }),

  // ---------------------------------------------------------------- medium
  T({
    id: 'js-equality',
    difficulty: 'medium',
    topic: 'coercion',
    make(r) {
      const [[e1, r1, w1], [e2, r2, w2]] = r.sample(EQUALITY, 2);
      const all = ['true true', 'true false', 'false true', 'false false'];
      const expected = `${r1} ${r2}`;
      return {
        code: `console.log(${e1}, ${e2});`,
        expected,
        distractors: r.shuffle(all.filter((x) => x !== expected)),
        explanation: `${e1} is ${r1}: ${w1} ${e2} is ${r2}: ${w2}`,
      };
    },
  }),
  T({
    id: 'js-spread',
    difficulty: 'medium',
    topic: 'objects',
    make(r) {
      const [k1, k2, k3] = r.sample(KEYS, 3);
      const [v1, v2, v3, v4] = r.distinctInts(4, 1, 99);
      const kind = r.pick(['override', 'spread-last', 'rest']);
      if (kind === 'rest') {
        return {
          code: `const { ${k1}, ...rest } = { ${k1}: ${v1}, ${k2}: ${v2}, ${k3}: ${v3} };\nconsole.log(${k1}, Object.keys(rest).length);`,
          expected: `${v1} 2`,
          distractors: [`${v1} 3`, `undefined 2`, `${v2} 2`, `${v1} 1`],
          explanation: `Destructuring pulls ${k1} out into its own variable (${v1}). ...rest collects the remaining keys (${k2}, ${k3}), so it has 2.`,
        };
      }
      const last = kind === 'spread-last';
      const inner = last ? `${k2}: ${v3}, ...base, ${k3}: ${v4}` : `...base, ${k2}: ${v3}, ${k3}: ${v4}`;
      const val = last ? v2 : v3;
      return {
        code: `const base = { ${k1}: ${v1}, ${k2}: ${v2} };\nconst next = { ${inner} };\nconsole.log(Object.keys(next).length, next.${k2});`,
        expected: `3 ${val}`,
        distractors: [`3 ${last ? v3 : v2}`, `4 ${val}`, `4 ${last ? v3 : v2}`, `2 ${val}`],
        explanation: last
          ? `When keys repeat, the later one wins. ...base comes after ${k2}: ${v3}, so base's ${k2} (${v2}) overwrites it. The keys are ${k2}, ${k1} and ${k3}, which makes 3.`
          : `Spread copies base's keys, then the later ${k2}: ${v3} overwrites the copy. The keys are ${k1}, ${k2} and ${k3}, which makes 3.`,
      };
    },
  }),
  T({
    id: 'js-reduce',
    difficulty: 'medium',
    topic: 'arrays',
    make(r) {
      const nums = r.distinctInts(r.int(4, 5), 1, 20);
      const list = `const nums = [${nums.join(', ')}];`;
      const kind = r.pick(['sum', 'max', 'count']);
      if (kind === 'sum') {
        const init = r.int(1, 10);
        const total = sum(nums) + init;
        return {
          code: `${list}\nconst total = nums.reduce((acc, x) => acc + x, ${init});\nconsole.log(total);`,
          expected: String(total),
          distractors: [sum(nums), total + nums[0], total - nums.at(-1), sum(nums) * init],
          explanation: `reduce starts the accumulator at ${init}, then adds each element: ${init} + ${nums.join(' + ')} = ${total}.`,
        };
      }
      if (kind === 'max') {
        const init = r.bool() ? 0 : Math.max(...nums) + r.int(1, 9);
        const res = Math.max(init, ...nums);
        return {
          code: `${list}\nconst best = nums.reduce((acc, x) => (x > acc ? x : acc), ${init});\nconsole.log(best);`,
          expected: String(res),
          distractors: [Math.max(...nums), init, nums[0], nums.at(-1), Math.min(...nums)],
          explanation:
            init > Math.max(...nums)
              ? `The starting value ${init} is already bigger than every element, so no x ever replaces it. The result is ${init}.`
              : `The accumulator keeps whichever is larger, so it ends as the largest element, ${res}.`,
        };
      }
      const evens = nums.filter((x) => x % 2 === 0).length;
      return {
        code: `${list}\nconst n = nums.reduce((acc, x) => (x % 2 === 0 ? acc + 1 : acc), 0);\nconsole.log(n);`,
        expected: String(evens),
        distractors: [nums.length - evens, nums.length, sum(nums.filter((x) => x % 2 === 0)), evens + 1],
        explanation: `The accumulator goes up by 1 for each even number. ${evens === 0 ? 'There are none' : `${nums.filter((x) => x % 2 === 0).join(', ')} are even`}, so the result is ${evens}.`,
      };
    },
  }),
  T({
    id: 'js-scope',
    difficulty: 'medium',
    topic: 'scope',
    make(r) {
      const [a, b] = r.distinctInts(2, 1, 50);
      const kind = r.pick(['var-hoist', 'let-tdz', 'block-let', 'block-var']);
      if (kind === 'var-hoist') {
        return {
          code: `var x = ${a};\nfunction f() {\n  console.log(x);\n  var x = ${b};\n}\nf();`,
          expected: 'undefined',
          distractors: [a, b, 'ReferenceError'],
          explanation: `Inside f, var x is hoisted to the top of the function, so x already means the local variable, which has not been assigned yet: undefined. The outer ${a} is hidden.`,
        };
      }
      if (kind === 'let-tdz') {
        return {
          code: `let x = ${a};\nfunction f() {\n  try {\n    console.log(x);\n  } catch (e) {\n    console.log(e.name);\n  }\n  let x = ${b};\n}\nf();`,
          expected: 'ReferenceError',
          distractors: [a, 'undefined', b],
          explanation: `let x inside f is hoisted too, but it stays in the "temporal dead zone" until its line runs. Reading it earlier throws ReferenceError, not the outer ${a}.`,
        };
      }
      const kw = kind === 'block-let' ? 'let' : 'var';
      const res = kw === 'let' ? a : b;
      return {
        code: `${kw} x = ${a};\n{\n  ${kw} x = ${b};\n}\nconsole.log(x);`,
        expected: String(res),
        distractors: [kw === 'let' ? b : a, 'undefined', 'SyntaxError'],
        explanation:
          kw === 'let'
            ? `let is block-scoped. The inner x is a different variable that lives only inside the braces, so the outer x is still ${a}.`
            : `var ignores blocks. Both lines declare the same x, so the inner assignment changes it to ${b}.`,
      };
    },
  }),

  // ------------------------------------------------------------------ hard
  T({
    id: 'js-closures',
    difficulty: 'hard',
    topic: 'closures',
    multiline: true,
    make(r) {
      const kw = r.pick(['var', 'let']);
      const s = r.int(0, 2);
      const e = s + r.int(2, 4);
      const timers = r.bool();
      const m = timers ? 1 : r.int(1, 3);
      const each = span(s, e).map((i) => i * m).join(' ');
      const shared = span(s, e).map(() => e * m).join(' ');
      const expected = kw === 'var' ? shared : each;
      const code = timers
        ? `for (${kw} i = ${s}; i < ${e}; i++) {\n  setTimeout(() => console.log(i), 0);\n}`
        : `const fns = [];\nfor (${kw} i = ${s}; i < ${e}; i++) {\n  fns.push(() => i * ${m});\n}\nconsole.log(fns.map((f) => f()).join(' '));`;
      return {
        code,
        prompt: timers ? undefined : 'What does this print?',
        expected,
        distractors: [kw === 'var' ? each : shared, span(s, e).map(() => s * m).join(' '), span(s, e + 1).map((i) => i * m).join(' '), span(s, e).map(() => (e - 1) * m).join(' ')],
        explanation:
          kw === 'var'
            ? `var creates one i shared by every callback. They run after the loop has finished, when i is ${e}, so each gives ${e * m}. With let, each iteration would get its own i.`
            : `let creates a fresh i for every iteration, so each callback remembers its own value: ${each}. With var, they would all share the final i (${e}).`,
      };
    },
  }),
  T({
    id: 'js-event-loop',
    difficulty: 'hard',
    topic: 'event-loop',
    make(r) {
      const n = r.int(4, 5);
      const letters = 'ABCDE'.slice(0, n).split('');
      const kinds = r.shuffle(['sync', 'timeout', r.pick(['promise', 'micro']), ...Array.from({ length: n - 3 }, () => r.pick(['sync', 'timeout', 'promise', 'micro']))]);
      const items = letters.map((l, i) => ({ l, kind: kinds[i] }));
      const line = ({ l, kind }) =>
        ({
          sync: `console.log('${l}');`,
          timeout: `setTimeout(() => console.log('${l}'), 0);`,
          promise: `Promise.resolve().then(() => console.log('${l}'));`,
          micro: `queueMicrotask(() => console.log('${l}'));`,
        })[kind];
      const of = (...ks) => items.filter((x) => ks.includes(x.kind)).map((x) => x.l);
      const sync = of('sync');
      const micro = of('promise', 'micro');
      const timer = of('timeout');
      const expected = [...sync, ...micro, ...timer].join(' ');
      return {
        code: items.map(line).join('\n'),
        prompt: 'In what order are the letters printed?',
        expected,
        distractors: [letters.join(' '), [...sync, ...timer, ...micro].join(' '), [...micro, ...sync, ...timer].join(' '), [...sync, ...[...micro, ...timer].reverse()].join(' ')],
        explanation: `Synchronous logs run first (${sync.join(', ')}). Then the microtask queue empties: promise callbacks and queueMicrotask, in the order they were queued (${micro.join(', ')}). Only then do timer callbacks run (${timer.join(', ')}), even with a 0 ms delay.`,
      };
    },
  }),
  T({
    id: 'js-sort',
    difficulty: 'hard',
    topic: 'arrays',
    make(r) {
      const nums = r.shuffle([...r.distinctInts(2, 2, 9), ...r.distinctInts(2, 10, 99), r.int(100, 300)]);
      const kind = r.pick(['default', 'default', 'asc', 'desc']);
      const lex = [...nums].sort();
      const asc = [...nums].sort((x, y) => x - y);
      const desc = [...asc].reverse();
      const res = { default: lex, asc, desc }[kind];
      const call = { default: 'a.sort()', asc: 'a.sort((x, y) => x - y)', desc: 'a.sort((x, y) => y - x)' }[kind];
      return {
        code: `const a = [${nums.join(', ')}];\n${call};\nconsole.log(a.join(','));`,
        expected: res.join(','),
        distractors: [asc.join(','), lex.join(','), desc.join(','), nums.join(','), [...lex].reverse().join(',')],
        explanation: {
          default: `With no compare function, sort() turns the elements into strings and compares them character by character, so "${lex[0]}" comes before "${lex[1]}". Pass (x, y) => x - y to sort numbers.`,
          asc: 'The compare function returns a negative number when x should come first, so x - y sorts in ascending numeric order.',
          desc: 'y - x flips the comparison, so the array is sorted from largest to smallest.',
        }[kind],
      };
    },
  }),
  T({
    id: 'js-async-await',
    difficulty: 'hard',
    topic: 'async',
    make(r) {
      const [L1, L2, L3, L4, L5] = r.shuffle(['A', 'B', 'C', 'D', 'E']);
      const withTimer = r.bool();
      const beforeCall = r.bool();
      const lines = [`async function run() {`, `  console.log('${L1}');`, `  await null;`, `  console.log('${L2}');`, `}`];
      if (withTimer) lines.push(`setTimeout(() => console.log('${L5}'), 0);`);
      if (beforeCall) lines.push(`console.log('${L3}');`);
      lines.push('run();', `console.log('${L4}');`);
      const order = [...(beforeCall ? [L3] : []), L1, L4, L2, ...(withTimer ? [L5] : [])];
      const naive = [...(beforeCall ? [L3] : []), L1, L2, L4, ...(withTimer ? [L5] : [])];
      return {
        code: lines.join('\n'),
        prompt: 'In what order are the letters printed?',
        expected: order.join(' '),
        distractors: [
          naive.join(' '),
          [...(beforeCall ? [L3] : []), L4, L1, L2, ...(withTimer ? [L5] : [])].join(' '),
          withTimer ? [...(beforeCall ? [L3] : []), L1, L4, L5, L2].join(' ') : [L1, L2, ...(beforeCall ? [L3] : []), L4].join(' '),
          [...(beforeCall ? [L3] : []), L4, L1, ...(withTimer ? [L5] : []), L2].join(' '),
        ],
        explanation: `An async function runs synchronously until its first await, so ${L1} prints during run(). The rest of the function is queued as a microtask, so ${L2} prints only after the current synchronous code (${L4}) finishes${withTimer ? `, but still before the timer (${L5})` : ''}.`,
      };
    },
  }),
];
