// Development arena, set 3. Its own `set`, so adding it leaves every earlier
// generated question byte-identical. Answers are modelled here, then checked
// by running each snippet in Node.
const T = (o) => ({ arena: 'development', language: 'javascript', set: 'b3', ...o });

const WORDS = ['banana', 'database', 'javascript', 'kubernetes', 'alabama', 'abracadabra', 'cassandra', 'parameter', 'caravan', 'panorama'];
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const q = (s) => `'${s}'`;

// ---------------------------------------------------- event loop simulation
/**
 * Runs a list of statements the way Node does: the script first, then all
 * microtasks, then one timer at a time with the microtasks it queues.
 * A statement is ['log', x] | ['micro', body] | ['timer', body]; a body is a list of statements.
 */
function eventLoop(program) {
  const out = [];
  const micro = [];
  const timers = [];
  const run = (stmts) => {
    for (const [kind, x] of stmts) {
      if (kind === 'log') out.push(x);
      else if (kind === 'micro') micro.push(x);
      else timers.push(x);
    }
  };
  const drain = () => {
    while (micro.length) run(micro.shift());
  };
  run(program);
  drain();
  while (timers.length) {
    run(timers.shift());
    drain();
  }
  return out;
}

function renderStatements(stmts, indent) {
  const pad = '  '.repeat(indent);
  return stmts
    .map(([kind, x]) => {
      if (kind === 'log') return `${pad}console.log('${x}');`;
      const body = renderStatements(x, indent + 1);
      return kind === 'micro' ? `${pad}Promise.resolve().then(() => {\n${body}\n${pad}});` : `${pad}setTimeout(() => {\n${body}\n${pad}}, 0);`;
    })
    .join('\n');
}

export const jsDev3 = [
  // ======================================================================= EASY
  T({
    id: 'js3-array-find',
    difficulty: 'easy',
    topic: 'arrays',
    max: 18,
    make(r) {
      const a = r.distinctInts(6, 1, 40);
      const sorted = [...a].sort((x, y) => x - y);
      const t = r.bool(0.8) ? sorted[r.int(1, 4)] : sorted[5];
      const kind = r.pick(['find', 'findIndex', 'filter']);
      const list = `const nums = [${a.join(', ')}];`;
      const idx = a.findIndex((x) => x > t);
      const matches = a.filter((x) => x > t);
      if (kind === 'find') {
        const v = idx === -1 ? 'undefined' : String(a[idx]);
        return {
          code: `${list}\nconsole.log(nums.find((x) => x > ${t}));`,
          expected: v,
          distractors: [matches.length ? matches.join(',') : '-1', idx === -1 ? '-1' : idx, idx === -1 ? 'null' : Math.max(...matches), 'undefined'],
          explanation:
            idx === -1
              ? `No element is greater than ${t}, so find returns undefined (not -1, which is findIndex's "not found").`
              : `find returns the first element that passes the test, ${a[idx]}, and stops there. It returns the value, not its index.`,
        };
      }
      if (kind === 'findIndex') {
        return {
          code: `${list}\nconsole.log(nums.findIndex((x) => x > ${t}));`,
          expected: String(idx),
          distractors: [idx === -1 ? 'undefined' : a[idx], idx + 1, idx === -1 ? 0 : -1],
          explanation: idx === -1 ? `Nothing is greater than ${t}, so findIndex returns -1.` : `The first element greater than ${t} is ${a[idx]}, at index ${idx}.`,
        };
      }
      return {
        code: `${list}\nconsole.log(nums.filter((x) => x > ${t}).length);`,
        expected: String(matches.length),
        distractors: [a.length - matches.length, matches.length + 1, matches.length - 1],
        explanation: `filter keeps every element greater than ${t} (${matches.join(', ') || 'none'}), so the new array has ${matches.length} element(s).`,
      };
    },
  }),
  T({
    id: 'js3-split-replace',
    difficulty: 'easy',
    topic: 'strings',
    max: 18,
    make(r) {
      const parts = r.sample(['api', 'web', 'db', 'ui', 'ops', 'ml', 'qa'], r.int(3, 4));
      const sep = r.pick(['-', '.', '/']);
      const s = parts.join(sep);
      const kind = r.pick(['length', 'index', 'replace', 'replaceAll']);
      if (kind === 'length') {
        return {
          code: `const path = ${q(s)};\nconsole.log(path.split(${q(sep)}).length);`,
          expected: String(parts.length),
          distractors: [parts.length - 1, s.length, parts.length + 1],
          explanation: `split("${sep}") cuts at every "${sep}". ${parts.length - 1} separators make ${parts.length} pieces.`,
        };
      }
      if (kind === 'index') {
        const i = r.int(1, parts.length - 1);
        return {
          code: `const path = ${q(s)};\nconsole.log(path.split(${q(sep)})[${i}]);`,
          expected: parts[i],
          distractors: [parts[i - 1], parts[(i + 1) % parts.length], s[i]],
          explanation: `split gives [${parts.map((p) => `"${p}"`).join(', ')}], and index ${i} is "${parts[i]}" (indexes start at 0).`,
        };
      }
      const all = kind === 'replaceAll';
      const once = s.replace(sep, ' ');
      const every = parts.join(' ');
      return {
        code: `const path = ${q(s)};\nconsole.log(path.${kind}(${q(sep)}, ' '));`,
        expected: all ? every : once,
        distractors: [all ? once : every, s, parts.join('')],
        explanation: all ? 'replaceAll changes every occurrence.' : `With a string pattern, replace changes only the first "${sep}". Use replaceAll, or a regex with the g flag, to change them all.`,
      };
    },
  }),
  T({
    id: 'js3-grade',
    difficulty: 'easy',
    topic: 'javascript',
    max: 15,
    make(r) {
      const score = r.int(35, 99);
      const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 50 ? 'C' : 'D';
      const cascade = score >= 50 ? 'C' : 'D'; // what checking the lowest bar first gives
      return {
        code: `const score = ${score};\nlet grade;\nif (score >= 90) grade = 'A';\nelse if (score >= 75) grade = 'B';\nelse if (score >= 50) grade = 'C';\nelse grade = 'D';\nconsole.log(grade);`,
        expected: grade,
        distractors: ['A', 'B', 'C', 'D', cascade].filter((g) => g !== grade),
        explanation: `The conditions are checked top to bottom and the first true one wins: ${score} ${grade === 'D' ? 'is below 50' : `is at least ${{ A: 90, B: 75, C: 50 }[grade]}`}${grade === 'B' || grade === 'C' ? ` but fails the earlier check${grade === 'B' ? '' : 's'}` : ''}, so the grade is ${grade}.`,
      };
    },
  }),
  T({
    id: 'js3-while-halving',
    difficulty: 'easy',
    topic: 'javascript',
    max: 15,
    make(r) {
      const start = r.int(5, 200);
      let n = start;
      let steps = 0;
      while (n > 1) {
        n = Math.floor(n / 2);
        steps++;
      }
      return {
        code: `let n = ${start};\nlet steps = 0;\nwhile (n > 1) {\n  n = Math.floor(n / 2);\n  steps++;\n}\nconsole.log(steps);`,
        expected: String(steps),
        distractors: [steps + 1, steps - 1, Math.floor(start / 2)],
        explanation: `Each pass halves n (rounding down) until it reaches 1: that takes ${steps} steps for ${start}. Halving is why binary search needs only about log₂(n) steps.`,
      };
    },
  }),
  T({
    id: 'js3-object-entries',
    difficulty: 'easy',
    topic: 'objects',
    max: 15,
    make(r) {
      const keys = r.sample(['tea', 'cake', 'milk', 'rice', 'soup', 'bread'], r.int(2, 3));
      const vals = r.distinctInts(keys.length, 5, 60);
      const obj = `const prices = { ${keys.map((k, i) => `${k}: ${vals[i]}`).join(', ')} };`;
      if (r.bool()) {
        const qs = keys.map((k, i) => `${k}=${vals[i]}`).join('&');
        return {
          code: `${obj}\nconst qs = Object.entries(prices)\n  .map(([k, v]) => \`\${k}=\${v}\`)\n  .join('&');\nconsole.log(qs);`,
          expected: qs,
          distractors: [keys.join('&'), vals.join('&'), keys.map((k, i) => `${k}:${vals[i]}`).join(',')],
          explanation: 'Object.entries gives [key, value] pairs in insertion order; map turns each into "key=value" and join glues them with &, like a URL query string.',
        };
      }
      return {
        code: `${obj}\nconst total = Object.values(prices).reduce((a, b) => a + b, 0);\nconsole.log(total);`,
        expected: String(sum(vals)),
        distractors: [keys.length, vals.join(''), sum(vals) - vals[0]],
        explanation: `Object.values gives [${vals.join(', ')}], and reduce adds them: ${sum(vals)}.`,
      };
    },
  }),
  T({
    id: 'js3-sort-numbers',
    difficulty: 'easy',
    topic: 'arrays',
    max: 15,
    make(r) {
      const a = r.distinctInts(5, 1, 99);
      const desc = r.bool();
      const sorted = [...a].sort((x, y) => (desc ? y - x : x - y));
      return {
        code: `const nums = [${a.join(', ')}];\nnums.sort((a, b) => ${desc ? 'b - a' : 'a - b'});\nconsole.log(nums.join(','));`,
        expected: sorted.join(','),
        distractors: [[...sorted].reverse().join(','), a.join(','), [...a].sort().join(','), [sorted[1], sorted[0], ...sorted.slice(2)].join(','), [...sorted.slice(0, 3), sorted[4], sorted[3]].join(',')],
        explanation: `The comparator returns a negative number when its first argument should come first, so ${desc ? 'b - a sorts from largest to smallest' : 'a - b sorts from smallest to largest'}. sort() changes the array itself.`,
      };
    },
  }),
  T({
    id: 'js3-block-scope',
    difficulty: 'easy',
    topic: 'scope',
    max: 15,
    make(r) {
      const [x1, x2] = r.distinctInts(2, 1, 50);
      const kind = r.pick(['let', 'var', 'assign']);
      const inner = { let: `let x = ${x2};`, var: `var x = ${x2};`, assign: `x = ${x2};` }[kind];
      const outer = kind === 'var' ? `var x = ${x1};` : `let x = ${x1};`;
      const v = kind === 'let' ? x1 : x2;
      return {
        code: `${outer}\nif (true) {\n  ${inner}\n}\nconsole.log(x);`,
        expected: String(v),
        distractors: [kind === 'let' ? x2 : x1, 'undefined', 'ReferenceError'],
        explanation: {
          let: `The inner let creates a new x that exists only inside the block, so the outer x is still ${x1}.`,
          var: `var ignores blocks: the inner var x is the same variable as the outer one, so it becomes ${x2}.`,
          assign: `No new variable is declared inside the block, so x = ${x2} changes the outer x.`,
        }[kind],
      };
    },
  }),
  T({
    id: 'js3-count-char',
    difficulty: 'easy',
    topic: 'strings',
    max: 15,
    make(r) {
      const w = r.pick(WORDS);
      const ch = r.pick([...new Set(w)].filter((c) => w.split(c).length > 2));
      const n = w.split(ch).length - 1;
      return {
        code: `const word = ${q(w)};\nconsole.log(word.split(${q(ch)}).length - 1);`,
        expected: String(n),
        distractors: [n + 1, w.length, w.indexOf(ch)],
        explanation: `Splitting on "${ch}" cuts the word into one more piece than there are "${ch}"s, so pieces − 1 counts them: ${n}.`,
      };
    },
  }),

  // ===================================================================== MEDIUM
  T({
    id: 'js3-array-chain',
    difficulty: 'medium',
    topic: 'arrays',
    max: 18,
    make(r) {
      const a = r.distinctInts(6, 1, 20);
      const k = r.int(2, 5);
      const odd = r.bool();
      const kept = a.filter((x) => (odd ? x % 2 === 1 : x % 2 === 0));
      if (!kept.length) return this.make(r);
      const total = sum(kept.map((x) => x * k));
      return {
        code: `const nums = [${a.join(', ')}];\nconst out = nums\n  .filter((x) => x % 2 === ${odd ? 1 : 0})\n  .map((x) => x * ${k})\n  .reduce((acc, x) => acc + x, 0);\nconsole.log(out);`,
        expected: String(total),
        distractors: [sum(a) * k, sum(a.filter((x) => (odd ? x % 2 === 0 : x % 2 === 1))) * k, sum(kept), kept.map((x) => x * k).join(',')],
        explanation: `filter keeps the ${odd ? 'odd' : 'even'} numbers (${kept.join(', ')}), map multiplies each by ${k}, and reduce adds them: ${total}.`,
      };
    },
  }),
  T({
    id: 'js3-object-spread',
    difficulty: 'medium',
    topic: 'objects',
    max: 18,
    make(r) {
      const [x, y, y2, z] = r.distinctInts(4, 1, 40);
      const overrideLast = r.bool();
      const code = overrideLast
        ? `const base = { x: ${x}, y: ${y} };\nconst next = { ...base, y: ${y2}, z: ${z} };\nconsole.log(next.y, Object.keys(next).length, base.y);`
        : `const base = { x: ${x}, y: ${y} };\nconst next = { y: ${y2}, z: ${z}, ...base };\nconsole.log(next.y, Object.keys(next).length, base.y);`;
      const ny = overrideLast ? y2 : y;
      return {
        code,
        expected: `${ny} 3 ${y}`,
        distractors: [`${overrideLast ? y : y2} 3 ${y}`, `${ny} 4 ${y}`, `${ny} 3 ${y2}`],
        explanation: overrideLast
          ? `Later properties win: y: ${y2} comes after ...base, so next.y is ${y2}. base is untouched, because spreading copies its properties into a new object. next has x, y and z: 3 keys.`
          : `Later properties win: ...base comes last, so its y (${y}) overwrites ${y2}. next has y, z and x: 3 keys, and base is unchanged.`,
      };
    },
  }),
  T({
    id: 'js3-default-params',
    difficulty: 'medium',
    topic: 'javascript',
    max: 15,
    make(r) {
      const def = r.int(2, 9);
      const passed = r.pick(['undefined', 'null', '0', String(r.int(10, 30))]);
      const v = passed === 'undefined' ? def * 2 : passed === 'null' ? 0 : Number(passed) * 2;
      return {
        code: `function double(n = ${def}) {\n  return n * 2;\n}\nconsole.log(double(${passed}));`,
        expected: String(v),
        distractors: [def * 2, 'NaN', 0, passed === 'null' ? 'null' : 'undefined'],
        explanation:
          passed === 'undefined'
            ? `A default applies when the argument is undefined (or missing), so n = ${def} and the result is ${def * 2}.`
            : passed === 'null'
              ? 'Defaults only replace undefined. null is passed through, and null * 2 is 0 because null converts to 0.'
              : `${passed} was passed, so the default is not used${passed === '0' ? ', even though 0 is falsy' : ''}: ${v}.`,
      };
    },
  }),
  T({
    id: 'js3-try-finally',
    difficulty: 'medium',
    topic: 'javascript',
    max: 10,
    make(r) {
      const limit = r.int(5, 50);
      const x = r.int(1, 99);
      const thrown = x > limit;
      const steps = thrown ? ['try', 'catch', 'finally'] : ['try', 'ok', 'finally'];
      return {
        code: `const log = [];\nfunction check(x) {\n  try {\n    log.push('try');\n    if (x > ${limit}) throw new Error('too big');\n    log.push('ok');\n  } catch (e) {\n    log.push('catch');\n  } finally {\n    log.push('finally');\n  }\n}\ncheck(${x});\nconsole.log(log.join(' '));`,
        expected: steps.join(' '),
        distractors: ['try ok finally', 'try catch finally', 'try catch', 'try ok catch finally', 'try ok'].filter((s) => s !== steps.join(' ')),
        explanation: thrown
          ? `${x} > ${limit}, so the throw skips the rest of try and jumps to catch. finally runs either way.`
          : `${x} is not over ${limit}, so nothing is thrown and catch is skipped. finally always runs.`,
      };
    },
  }),
  T({
    id: 'js3-type-checks',
    difficulty: 'medium',
    topic: 'types',
    max: 12,
    make(r) {
      const VALS = [
        ['[1, 2]', 'object', true, 'Arrays are objects to typeof; Array.isArray is the reliable check.'],
        ['{ a: 1 }', 'object', false, 'A plain object is an object but not an array.'],
        ["'abc'", 'string', false, 'A string is not an array, even though it has a length and indexes.'],
        ['null', 'object', false, 'typeof null is "object" (a historic bug), and it is certainly not an array.'],
        ['new Set([1])', 'object', false, 'A Set is an object, not an array.'],
        ['Array.from("ab")', 'object', true, 'Array.from builds a real array from any iterable.'],
        ['[]', 'object', true, 'An empty array is still an array.'],
        ['() => []', 'function', false, 'This is a function that returns an array, not an array.'],
      ];
      const [src, type, isArr, why] = r.pick(VALS);
      const label = r.pick(['value', 'item', 'thing', 'data', 'input', 'x']);
      return {
        code: `const ${label} = ${src};\nconsole.log(typeof ${label}, Array.isArray(${label}));`,
        expected: `${type} ${isArr}`,
        distractors: [`${type} ${!isArr}`, `${isArr ? 'array' : type === 'object' ? 'null' : 'object'} ${isArr}`, `array true`, `object false`],
        explanation: why,
      };
    },
  }),

  // ======================================================================= HARD
  T({
    id: 'js3-event-loop-nested',
    difficulty: 'hard',
    topic: 'event-loop',
    max: 18,
    make(r) {
      const letters = 'ABCDEFGH'.split('');
      let next = 0;
      const log = () => ['log', letters[next++]];
      const kinds = r.shuffle(['log', 'micro', 'timer', r.pick(['micro', 'timer'])]);
      const program = kinds.map((k) => {
        if (k === 'log') return log();
        const body = [log()];
        if (r.bool(0.6)) body.push([r.pick(['micro', 'timer']), [log()]]);
        return [k, body];
      });
      const out = eventLoop(program);
      const source = [];
      const collect = (stmts) => {
        for (const [k, x] of stmts) (k === 'log' ? source.push(x) : collect(x));
      };
      collect(program);
      const timersLast = [...out].sort((p, s) => source.indexOf(p) - source.indexOf(s));
      return {
        code: renderStatements(program, 0),
        multiline: true,
        prompt: 'In what order are the letters printed? (Lines are shown separated by spaces.)',
        expected: out.join(' '),
        distractors: [source.join(' '), timersLast.join(' '), [...out].reverse().join(' '), r.shuffle([...out]).join(' ')],
        explanation: `Synchronous code runs first. Then every queued microtask (.then callbacks) runs, including microtasks queued by microtasks, before the next timer. Each setTimeout callback runs as its own task, followed by any microtasks it queued. Result: ${out.join(' ')}.`,
      };
    },
  }),
  T({
    id: 'js3-map-parseint',
    difficulty: 'hard',
    topic: 'javascript',
    max: 12,
    make(r) {
      const strs = Array.from({ length: 3 }, () => String(r.pick([r.int(1, 9), r.int(10, 99)])));
      const res = strs.map((s, i) => parseInt(s, i)); // the radix is the index
      const naive = strs.map((s) => parseInt(s, 10));
      return {
        code: `console.log([${strs.map(q).join(', ')}].map(parseInt).join(','));`,
        expected: res.join(','),
        distractors: [naive.join(','), `${naive[0]},NaN,${naive[2]}`, 'NaN,NaN,NaN', `${naive[0]},${naive[1]},NaN`],
        explanation: `map passes (value, index, array), so parseInt gets the index as its radix: parseInt("${strs[0]}", 0) uses base 10 → ${res[0]}; parseInt("${strs[1]}", 1) is NaN (base 1 doesn't exist); parseInt("${strs[2]}", 2) reads binary digits only → ${res[2]}. Use .map(Number) or .map((s) => parseInt(s, 10)).`,
      };
    },
  }),
  T({
    id: 'js3-recursion',
    difficulty: 'hard',
    topic: 'javascript',
    max: 15,
    make(r) {
      const kind = r.pick(['digits', 'power', 'calls']);
      if (kind === 'digits') {
        const n = r.int(100, 99999);
        const d = sum(String(n).split('').map(Number));
        return {
          code: `function digitSum(n) {\n  if (n < 10) return n;\n  return (n % 10) + digitSum(Math.floor(n / 10));\n}\nconsole.log(digitSum(${n}));`,
          expected: String(d),
          distractors: [String(n).length, d - (n % 10), d + 1],
          explanation: `Each call adds the last digit (n % 10) and recurses on the rest (n / 10, rounded down) until one digit is left: ${String(n).split('').join(' + ')} = ${d}.`,
        };
      }
      if (kind === 'power') {
        const b = r.int(2, 5);
        const e = r.int(2, 6);
        return {
          code: `function power(b, e) {\n  if (e === 0) return 1;\n  return b * power(b, e - 1);\n}\nconsole.log(power(${b}, ${e}));`,
          expected: String(b ** e),
          distractors: [b * e, b ** (e - 1), b ** (e + 1)],
          explanation: `power(${b}, ${e}) multiplies ${b} by itself ${e} times before reaching the base case e === 0: ${b}^${e} = ${b ** e}.`,
        };
      }
      const n = r.int(3, 7);
      let calls = 0;
      const fib = (k) => {
        calls++;
        return k < 2 ? k : fib(k - 1) + fib(k - 2);
      };
      const v = fib(n);
      return {
        code: `let calls = 0;\nfunction fib(n) {\n  calls++;\n  return n < 2 ? n : fib(n - 1) + fib(n - 2);\n}\nfib(${n});\nconsole.log(calls);`,
        expected: String(calls),
        distractors: [n + 1, v, 2 ** n],
        explanation: `Naive recursion recomputes the same values again and again: fib(${n}) makes ${calls} calls in total for a result of ${v}. Memoisation brings it down to ${n + 1}.`,
      };
    },
  }),
];

export const DEV_SET3_QUOTA = Object.freeze({ easy: 115, medium: 65, hard: 35 });
