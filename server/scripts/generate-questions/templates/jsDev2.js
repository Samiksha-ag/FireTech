// Development arena, set 2: more JavaScript output questions for the
// beginner → developer path. Its own `set`, so adding it leaves the earlier
// generated questions byte-identical. Every answer is modelled here and then
// checked by running the snippet in Node.
const T = (o) => ({ arena: 'development', language: 'javascript', set: 'b2', ...o });

const WORDS = ['react', 'docker', 'server', 'branch', 'deploy', 'socket', 'module', 'render', 'cookie', 'string', 'promise', 'router', 'webhook', 'cluster'];
const NAMES = ['Asha', 'Bilal', 'Chen', 'Divya', 'Eli', 'Farah', 'Gopal', 'Hana'];
const CITIES = ['Pune', 'Delhi', 'Agra', 'Goa', 'Kochi', 'Lima', 'Oslo'];
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const q = (s) => `'${s}'`;

// ------------------------------------------------------- short-circuit values
// [source, value, printed]. No empty string: console.log('') prints a blank line.
const VALUES = [
  ['0', 0, '0'],
  ['null', null, 'null'],
  ['undefined', undefined, 'undefined'],
  ['NaN', NaN, 'NaN'],
  ['false', false, 'false'],
  ["'hi'", 'hi', 'hi'],
  ['42', 42, '42'],
  ["'ok'", 'ok', 'ok'],
  ['7', 7, '7'],
];
const truthy = (v) => Boolean(v);

// -------------------------------------------------------------- nested arrays
function nested(r, depth) {
  const out = [];
  const n = r.int(2, 3);
  for (let i = 0; i < n; i++) out.push(depth > 0 && r.bool(0.5) ? nested(r, depth - 1) : r.int(1, 9));
  return out;
}
const flatten = (arr, d) => (d <= 0 ? [...arr] : arr.reduce((acc, x) => acc.concat(Array.isArray(x) ? flatten(x, d - 1) : [x]), []));
const maxDepth = (arr) => 1 + Math.max(0, ...arr.filter(Array.isArray).map(maxDepth));

export const jsDev2 = [
  // ======================================================================= EASY
  T({
    id: 'js2-string-method',
    difficulty: 'easy',
    topic: 'strings',
    max: 25,
    make(r) {
      const w = r.pick(WORDS);
      const rev = [...w].reverse().join('');
      const ops = [
        [`w.toUpperCase()`, w.toUpperCase(), [w, w[0].toUpperCase() + w.slice(1), w.toUpperCase().slice(1)], 'toUpperCase() returns a new string with every letter in capitals. The original is unchanged.'],
        [`w.length`, String(w.length), [w.length - 1, w.length + 1, 'undefined'], `length counts the characters: "${w}" has ${w.length}. It is a property, not a method, so there are no brackets.`],
        [`w.at(-1)`, w.at(-1), [w[0], w.at(-2), 'undefined'], 'at(-1) counts from the end, so it returns the last character. w[-1] would be undefined.'],
        [`w.slice(-3)`, w.slice(-3), [w.slice(0, 3), w.slice(0, -3), w.slice(-2)], 'A negative start counts from the end: slice(-3) keeps the last three characters.'],
        [`w.split('').reverse().join('')`, rev, [w, rev.slice(1), [...w].join(',')], 'Strings have no reverse(). split("") makes an array of characters, reverse() flips it, and join("") glues it back.'],
        [`w.padStart(${w.length + 2}, '*')`, `**${w}`, [`${w}**`, `*${w}`, w], `padStart adds characters at the start until the string is ${w.length + 2} long: two stars.`],
        [`w.indexOf('${w[2]}')`, String(w.indexOf(w[2])), [w.indexOf(w[2]) + 1, w.lastIndexOf(w[2]), -1], `indexOf returns the position of the first match, counting from 0.`],
      ];
      const [expr, expected, wrong, why] = r.pick(ops);
      return { code: `const w = ${q(w)};\nconsole.log(${expr});`, expected, distractors: wrong, explanation: why };
    },
  }),
  T({
    id: 'js2-math',
    difficulty: 'easy',
    topic: 'javascript',
    max: 20,
    make(r) {
      let x = r.int(11, 89) / 10;
      if (Number.isInteger(x)) x += 0.5;
      if (r.bool()) x = -x;
      const fns = { floor: Math.floor, ceil: Math.ceil, round: Math.round, trunc: Math.trunc };
      const fn = r.pick(Object.keys(fns));
      const v = fns[fn](x);
      const why = {
        floor: 'Math.floor rounds down, towards −∞.',
        ceil: 'Math.ceil rounds up, towards +∞.',
        round: 'Math.round rounds to the nearest integer, and a .5 goes up (towards +∞), so Math.round(-2.5) is -2.',
        trunc: 'Math.trunc just drops the fraction, rounding towards zero.',
      }[fn];
      return {
        code: `console.log(Math.${fn}(${x}));`,
        expected: String(v),
        distractors: Object.values(fns).map((f) => f(x)).concat([x, -v]).filter((d) => d !== v),
        explanation: `${why} Math.${fn}(${x}) is ${v}.`,
      };
    },
  }),
  T({
    id: 'js2-array-basics',
    difficulty: 'easy',
    topic: 'arrays',
    max: 25,
    make(r) {
      const a = r.distinctInts(5, 1, 30);
      const list = `const nums = [${a.join(', ')}];`;
      const i = r.int(1, 3);
      const kind = r.pick(['indexOf', 'slice', 'push', 'at', 'concat']);
      if (kind === 'indexOf') {
        return {
          code: `${list}\nconsole.log(nums.indexOf(${a[i]}));`,
          expected: String(i),
          distractors: [i + 1, -1, a[i]],
          explanation: `${a[i]} is at index ${i}. Indexes start at 0, so it is the ${['first', 'second', 'third', 'fourth'][i]} element.`,
        };
      }
      if (kind === 'slice') {
        const end = i + 2;
        return {
          code: `${list}\nconsole.log(nums.slice(${i}, ${end}).join(','));`,
          expected: a.slice(i, end).join(','),
          distractors: [a.slice(i, end + 1).join(','), a.slice(i - 1, end).join(','), a.slice(i + 1, end + 1).join(',')],
          explanation: `slice(${i}, ${end}) copies from index ${i} up to, but not including, index ${end}: ${a.slice(i, end).join(', ')}.`,
        };
      }
      if (kind === 'push') {
        const x = r.int(31, 60);
        return {
          code: `${list}\nconsole.log(nums.push(${x}));`,
          expected: '6',
          distractors: [x, 5, `${a.join(',')},${x}`],
          explanation: 'push adds to the end and returns the new length (6), not the array or the value pushed.',
        };
      }
      if (kind === 'at') {
        return {
          code: `${list}\nconsole.log(nums.at(-${i}));`,
          expected: String(a.at(-i)),
          distractors: [a[i], a.at(-i - 1), 'undefined'],
          explanation: `at(-${i}) counts back from the end: ${a.at(-i)}. Plain nums[-${i}] would be undefined.`,
        };
      }
      const extra = r.distinctInts(i, 31, 60);
      return {
        code: `${list}\nconst more = nums.concat([${extra.join(', ')}]);\nconsole.log(nums.length, more.length);`,
        expected: `5 ${5 + i}`,
        distractors: [`${5 + i} ${5 + i}`, `5 6`, `${5 + i} 5`],
        explanation: `concat returns a new array (length ${5 + i}) and leaves nums unchanged, still 5 long.`,
      };
    },
  }),
  T({
    id: 'js2-loop-string',
    difficulty: 'easy',
    topic: 'javascript',
    max: 20,
    make(r) {
      const step = r.pick([1, 2, 3]);
      const start = r.int(0, 4);
      const end = start + step * r.int(2, 4);
      const inclusive = r.bool();
      const vals = [];
      for (let i = start; inclusive ? i <= end : i < end; i += step) vals.push(i);
      const other = [];
      for (let i = start; inclusive ? i < end : i <= end; i += step) other.push(i);
      return {
        code: `let s = '';\nfor (let i = ${start}; i ${inclusive ? '<=' : '<'} ${end}; i += ${step}) {\n  s += i;\n}\nconsole.log(s);`,
        expected: vals.join(''),
        distractors: [other.join(''), String(sum(vals)), vals.slice(1).join(''), vals.join(',')],
        explanation: `i takes ${vals.join(', ')}. s starts as a string, so += joins the numbers as text: "${vals.join('')}", not their sum.`,
      };
    },
  }),
  T({
    id: 'js2-object-basics',
    difficulty: 'easy',
    topic: 'objects',
    max: 20,
    make(r) {
      const name = r.pick(NAMES);
      const level = r.int(2, 60);
      const city = r.pick(CITIES);
      const obj = `const user = { name: ${q(name)}, level: ${level}, city: ${q(city)} };`;
      const kind = r.pick(['add', 'missing', 'bracket', 'delete']);
      if (kind === 'add') {
        return {
          code: `${obj}\nuser.team = 'blue';\nconsole.log(Object.keys(user).length);`,
          expected: '4',
          distractors: [3, 5, 'undefined'],
          explanation: 'Assigning to a new property adds it. The object now has name, level, city and team: 4 keys.',
        };
      }
      if (kind === 'missing') {
        return {
          code: `${obj}\nconsole.log(user.email);`,
          expected: 'undefined',
          distractors: ['null', 'ReferenceError', 'false'],
          explanation: 'Reading a property that does not exist gives undefined, not an error. Only an undeclared variable throws a ReferenceError.',
        };
      }
      if (kind === 'bracket') {
        return {
          code: `${obj}\nconst key = 'lev' + 'el';\nconsole.log(user[key]);`,
          expected: String(level),
          distractors: ['undefined', 'level', 'NaN'],
          explanation: `Bracket notation uses the value of key, "level", so user[key] is user.level: ${level}. user.key would look for a property literally named "key".`,
        };
      }
      return {
        code: `${obj}\ndelete user.city;\nconsole.log(Object.keys(user).join(','));`,
        expected: 'name,level',
        distractors: ['name,level,city', 'name,level,undefined', 'city'],
        explanation: 'delete removes the property completely, so city is no longer one of the keys.',
      };
    },
  }),
  T({
    id: 'js2-destructuring',
    difficulty: 'easy',
    topic: 'javascript',
    max: 20,
    make(r) {
      const [x, y, z] = r.distinctInts(3, 1, 40);
      const kind = r.pick(['skip', 'default', 'rest', 'swap']);
      if (kind === 'skip') {
        return {
          code: `const [a, , b] = [${x}, ${y}, ${z}];\nconsole.log(a + b);`,
          expected: String(x + z),
          distractors: [x + y, y + z, `${x}${z}`],
          explanation: `The empty slot skips ${y}, so a = ${x} and b = ${z}: ${x + z}.`,
        };
      }
      if (kind === 'default') {
        const has = r.bool();
        return {
          code: `const { level = ${x}, name } = { name: 'Eli'${has ? `, level: ${y}` : ''} };\nconsole.log(level);`,
          expected: String(has ? y : x),
          distractors: [has ? x : y, 'undefined', 'Eli'],
          explanation: has
            ? `The object has level: ${y}, so the default ${x} is not used.`
            : `The object has no level, so the default value ${x} is used.`,
        };
      }
      if (kind === 'rest') {
        const n = r.int(4, 7);
        const arr = r.distinctInts(n, 1, 50);
        return {
          code: `const [first, ...rest] = [${arr.join(', ')}];\nconsole.log(first, rest.length);`,
          expected: `${arr[0]} ${n - 1}`,
          distractors: [`${arr[0]} ${n}`, `${arr.at(-1)} ${n - 1}`, `${arr[0]} 1`],
          explanation: `first takes ${arr[0]}; ...rest collects the other ${n - 1} elements into a new array.`,
        };
      }
      return {
        code: `let a = ${x};\nlet b = ${y};\n[a, b] = [b, a];\nconsole.log(a, b);`,
        expected: `${y} ${x}`,
        distractors: [`${x} ${y}`, `${y} ${y}`, `${x} ${x}`],
        explanation: 'The right side builds [b, a] first, then destructuring assigns both at once, swapping them without a temp variable.',
      };
    },
  }),
  T({
    id: 'js2-number-parse',
    difficulty: 'easy',
    topic: 'types',
    max: 20,
    make(r) {
      const n = r.int(2, 99);
      const kind = r.pick(['parseInt', 'Number', 'parseFloat', 'toFixed']);
      if (kind === 'parseInt') {
        return {
          code: `console.log(parseInt('${n}px'));`,
          expected: String(n),
          distractors: ['NaN', `${n}px`, '0'],
          explanation: 'parseInt reads digits from the start and stops at the first character that is not part of a number, so "px" is ignored.',
        };
      }
      if (kind === 'Number') {
        return {
          code: `console.log(Number('${n}px'));`,
          expected: 'NaN',
          distractors: [n, '0', 'undefined'],
          explanation: 'Number() needs the whole string to be a number. "px" makes it NaN. parseInt would have returned the leading digits.',
        };
      }
      if (kind === 'parseFloat') {
        const d = r.int(1, 9);
        const v = parseFloat(`${n}.${d}`) + 1;
        return {
          code: `console.log(parseFloat('${n}.${d}kg') + 1);`,
          expected: String(v),
          distractors: [`${n}.${d}kg1`, 'NaN', n + 1],
          explanation: `parseFloat reads "${n}.${d}" and stops at "k". Then ${n}.${d} + 1 = ${v}.`,
        };
      }
      const v = (n / 3).toFixed(2);
      return {
        code: `const x = (${n} / 3).toFixed(2);\nconsole.log(typeof x, x);`,
        expected: `string ${v}`,
        distractors: [`number ${v}`, `string ${(n / 3).toFixed(1)}`, `number ${Math.round(n / 3)}`],
        explanation: `toFixed returns a string, rounded to the given decimals: "${v}". Convert it back with Number() before doing more maths.`,
      };
    },
  }),
  T({
    id: 'js2-json',
    difficulty: 'easy',
    topic: 'rest-api',
    max: 20,
    make(r) {
      const n = r.int(1, 99);
      const [t1, t2] = r.sample(['web', 'api', 'ui', 'db', 'ops'], 2);
      const kind = r.pick(['stringify', 'undefined', 'parse', 'array']);
      if (kind === 'stringify') {
        const out = `{"id":${n},"tags":["${t1}","${t2}"]}`;
        return {
          code: `console.log(JSON.stringify({ id: ${n}, tags: [${q(t1)}, ${q(t2)}] }));`,
          expected: out,
          distractors: [`{'id':${n},'tags':['${t1}','${t2}']}`, `{id:${n},tags:[${t1},${t2}]}`, '[object Object]'],
          explanation: 'JSON always uses double quotes, for keys and for strings, and no spaces. This is the text an API sends over HTTP.',
        };
      }
      if (kind === 'undefined') {
        return {
          code: `console.log(JSON.stringify({ a: ${n}, b: undefined }));`,
          expected: `{"a":${n}}`,
          distractors: [`{"a":${n},"b":undefined}`, `{"a":${n},"b":null}`, `{"a":${n},"b":"undefined"}`],
          explanation: 'JSON has no undefined, so JSON.stringify leaves out properties whose value is undefined. (null is kept as null.)',
        };
      }
      if (kind === 'parse') {
        return {
          code: `const data = JSON.parse('{"count": ${n}}');\nconsole.log(data.count + 1);`,
          expected: String(n + 1),
          distractors: [`${n}1`, 'NaN', 'undefined'],
          explanation: `JSON.parse turns the text into an object, and "count": ${n} becomes the number ${n}, so adding 1 gives ${n + 1}.`,
        };
      }
      return {
        code: `console.log(JSON.stringify([${n}, null, ${q(t1)}]));`,
        expected: `[${n},null,"${t1}"]`,
        distractors: [`[${n},"null","${t1}"]`, `[${n},${t1}]`, `[${n}, null, '${t1}']`],
        explanation: 'Arrays become JSON arrays: numbers and null as they are, strings in double quotes, no spaces.',
      };
    },
  }),
  T({
    id: 'js2-template-literal',
    difficulty: 'easy',
    topic: 'strings',
    max: 15,
    make(r) {
      const name = r.pick(NAMES);
      const pts = r.int(3, 40);
      const backticks = r.bool(0.7);
      const code = backticks
        ? `const name = ${q(name)};\nconst points = ${pts};\nconsole.log(\`\${name} has \${points * 2} points\`);`
        : `const name = ${q(name)};\nconst points = ${pts};\nconsole.log('\${name} has \${points * 2} points');`;
      const real = `${name} has ${pts * 2} points`;
      const literal = '${name} has ${points * 2} points';
      return {
        code,
        expected: backticks ? real : literal,
        distractors: [backticks ? literal : real, `${name} has ${pts} points`, `${name} has ${pts}2 points`],
        explanation: backticks
          ? 'Backticks make a template literal: each ${…} is evaluated and inserted, so points * 2 becomes the number.'
          : 'Single quotes make an ordinary string: ${…} is just text there. Only backtick strings interpolate.',
      };
    },
  }),

  // ===================================================================== MEDIUM
  T({
    id: 'js2-short-circuit',
    difficulty: 'medium',
    topic: 'coercion',
    max: 20,
    make(r) {
      const [a, b] = r.sample(VALUES, 2);
      const op = r.pick(['||', '&&', '??']);
      const v = op === '||' ? (truthy(a[1]) ? a : b) : op === '&&' ? (truthy(a[1]) ? b : a) : a[1] == null ? b : a;
      const other = v === a ? b : a;
      const rule = {
        '||': `|| returns the first truthy operand, or the last one if none is truthy. ${a[0]} is ${truthy(a[1]) ? 'truthy' : 'falsy'}.`,
        '&&': `&& returns the first falsy operand, or the last one if all are truthy. ${a[0]} is ${truthy(a[1]) ? 'truthy' : 'falsy'}.`,
        '??': `?? only skips null and undefined (unlike ||, which skips every falsy value). ${a[0]} is ${a[1] == null ? '' : 'not '}null or undefined.`,
      }[op];
      return {
        code: `console.log(${a[0]} ${op} ${b[0]});`,
        expected: v[2],
        distractors: [other[2], 'true', 'false', 'undefined'],
        explanation: `${rule} So the result is ${v[2]}. These operators return one of the operands, not necessarily a boolean.`,
      };
    },
  }),
  T({
    id: 'js2-set-map',
    difficulty: 'medium',
    topic: 'objects',
    max: 20,
    make(r) {
      const kind = r.pick(['set', 'map', 'letters']);
      if (kind === 'set') {
        const base = r.distinctInts(r.int(3, 5), 1, 9);
        const arr = r.shuffle([...base, ...r.sample(base, r.int(1, 3))]);
        return {
          code: `const ids = [${arr.join(', ')}];\nconsole.log(new Set(ids).size);`,
          expected: String(base.length),
          distractors: [arr.length, base.length + 1, arr.length - base.length],
          explanation: `A Set keeps each value once. ${arr.length} items with repeats leave ${base.length} distinct values. size, not length.`,
        };
      }
      if (kind === 'map') {
        const [k1, k2] = r.sample(['a', 'b', 'c', 'x', 'y'], 2);
        const [v1, v2, v3] = r.distinctInts(3, 1, 30);
        return {
          code: `const m = new Map();\nm.set('${k1}', ${v1});\nm.set('${k2}', ${v2});\nm.set('${k1}', ${v3});\nconsole.log(m.size, m.get('${k1}'));`,
          expected: `2 ${v3}`,
          distractors: [`3 ${v3}`, `2 ${v1}`, `3 ${v1}`],
          explanation: `Setting an existing key replaces its value, so '${k1}' now maps to ${v3} and the map still has 2 keys.`,
        };
      }
      const w = r.pick(['banana', 'mississippi', 'committee', 'balloon', 'success', 'assess', 'letter', 'toffee']);
      const uniq = [...new Set(w)].join('');
      return {
        code: `console.log([...new Set('${w}')].join(''));`,
        expected: uniq,
        distractors: [w, [...uniq].sort().join(''), uniq.slice(0, -1)],
        explanation: `A Set built from a string holds each character once, in the order first seen: "${uniq}".`,
      };
    },
  }),
  T({
    id: 'js2-optional-chaining',
    difficulty: 'medium',
    topic: 'objects',
    max: 15,
    make(r) {
      const city = r.pick(CITIES);
      const kind = r.pick(['present', 'null', 'length', 'missing-method']);
      if (kind === 'present' || kind === 'null') {
        const has = kind === 'present';
        return {
          code: `const user = { profile: ${has ? `{ city: ${q(city)} }` : 'null'} };\nconsole.log(user.profile?.city ?? 'unknown');`,
          expected: has ? city : 'unknown',
          distractors: has ? ['unknown', 'undefined', 'TypeError'] : ['undefined', 'TypeError', 'null'],
          explanation: has
            ? `profile exists, so ?. reads city: ${city}. ?? only falls back on null or undefined.`
            : 'profile is null, so profile?.city stops and gives undefined instead of throwing, and ?? replaces undefined with "unknown".',
        };
      }
      if (kind === 'length') {
        return {
          code: `const user = { profile: { city: ${q(city)} } };\nconsole.log(user.profile?.city?.length);`,
          expected: String(city.length),
          distractors: ['undefined', city, city.length + 1],
          explanation: `Every link exists, so the chain reaches city.length: "${city}" has ${city.length} characters.`,
        };
      }
      return {
        code: `const api = { version: ${r.int(1, 9)} };\nconsole.log(api.connect?.());`,
        expected: 'undefined',
        distractors: ['TypeError', 'null', 'false'],
        explanation: 'api.connect is undefined, and ?.() calls a function only if it exists. Without the ?. this would throw "api.connect is not a function".',
      };
    },
  }),
  T({
    id: 'js2-array-mutation',
    difficulty: 'medium',
    topic: 'arrays',
    max: 20,
    make(r) {
      const a = r.distinctInts(5, 1, 30);
      const list = `const nums = [${a.join(', ')}];`;
      const kind = r.pick(['splice', 'alias', 'copy']);
      if (kind === 'splice') {
        const i = r.int(1, 2);
        const k = r.int(1, 2);
        const removed = a.slice(i, i + k);
        return {
          code: `${list}\nconst removed = nums.splice(${i}, ${k});\nconsole.log(removed.join(','), nums.length);`,
          expected: `${removed.join(',')} ${5 - k}`,
          distractors: [`${removed.join(',')} 5`, `${a.slice(i, k).join(',') || a[0]} ${5 - k}`, `${a.filter((_, j) => j < i || j >= i + k).join(',')} ${5 - k}`],
          explanation: `splice(${i}, ${k}) removes ${k} element(s) starting at index ${i}, returns them (${removed.join(', ')}) and changes nums itself, which now has ${5 - k} elements.`,
        };
      }
      if (kind === 'alias') {
        const x = r.int(31, 60);
        return {
          code: `${list}\nconst other = nums;\nother.push(${x});\nconsole.log(nums.length);`,
          expected: '6',
          distractors: [5, 7, x],
          explanation: 'other = nums copies the reference, not the array. Both names point to the same array, so pushing through other changes nums.',
        };
      }
      const x = r.int(61, 99);
      return {
        code: `${list}\nconst copy = [...nums];\ncopy[0] = ${x};\nconsole.log(nums[0]);`,
        expected: String(a[0]),
        distractors: [x, 'undefined', a[1]],
        explanation: 'Spreading into [...] makes a new array, so changing copy leaves nums alone. (It is a shallow copy: nested objects would still be shared.)',
      };
    },
  }),
  T({
    id: 'js2-coercion-ops',
    difficulty: 'medium',
    topic: 'coercion',
    max: 20,
    make(r) {
      const a = r.int(2, 9);
      const b = r.int(2, 9);
      const c = r.int(1, 9);
      const forms = [
        [`'${a}' + ${b}`, `${a}${b}`, [a + b, `'${a}${b}'`, 'NaN'], '+ with a string joins: the number is turned into text.'],
        [`'${a}' - ${b}`, String(a - b), [`${a}${b}`, 'NaN', `${a}-${b}`], '- only works on numbers, so the string is converted to a number.'],
        [`'${a}' * '${b}'`, String(a * b), [`${a}${b}`, 'NaN', `${a}${a}`], '* converts both strings to numbers.'],
        [`${a} + ${b} + '${c}'`, `${a + b}${c}`, [`${a}${b}${c}`, a + b + c, `${a + b}`], `+ runs left to right: ${a} + ${b} = ${a + b} first, then joins with "${c}".`],
        [`'${c}' + ${a} + ${b}`, `${c}${a}${b}`, [`${c}${a + b}`, a + b + c, `${a + b}${c}`], `Left to right: "${c}" + ${a} is the string "${c}${a}", and then ${b} is joined as text too.`],
        [`true + ${a}`, String(a + 1), [`true${a}`, 'NaN', a], 'true converts to 1 in arithmetic.'],
      ];
      const [expr, expected, wrong, why] = r.pick(forms);
      return { code: `console.log(${expr});`, expected, distractors: wrong, explanation: `${why} Result: ${expected}.` };
    },
  }),
  T({
    id: 'js2-class-basics',
    difficulty: 'medium',
    topic: 'objects',
    max: 15,
    make(r) {
      const [s1, s2] = r.distinctInts(2, 0, 20);
      const [x, y] = [r.int(1, 9), r.int(1, 9)];
      return {
        code: `class Counter {\n  static created = 0;\n  constructor(start) {\n    this.value = start;\n    Counter.created++;\n  }\n  add(n) {\n    this.value += n;\n    return this;\n  }\n}\nconst a = new Counter(${s1});\nconst b = new Counter(${s2});\na.add(${x}).add(${y});\nconsole.log(a.value, b.value, Counter.created);`,
        expected: `${s1 + x + y} ${s2} 2`,
        distractors: [`${s1 + x} ${s2} 2`, `${s1 + x + y} ${s2} 1`, `${s1 + x + y} ${s2 + x + y} 2`],
        explanation: `Each object has its own value, but the static field belongs to the class and counts both constructions (2). add returns this, so the calls chain: ${s1} + ${x} + ${y} = ${s1 + x + y}.`,
      };
    },
  }),

  // ======================================================================= HARD
  T({
    id: 'js2-promise-combinators',
    difficulty: 'hard',
    topic: 'async',
    max: 20,
    make(r) {
      const delays = r.distinctInts(3, 1, 9).map((d) => d * 10);
      const fails = [r.bool(0.4), r.bool(0.4), r.bool(0.4)];
      const tasks = ['a', 'b', 'c'].map((v, i) => ({ v, ms: delays[i], fail: fails[i] }));
      const byTime = [...tasks].sort((p, s) => p.ms - s.ms);
      const kind = r.pick(['race', 'all', 'any', 'allSettled']);
      if (kind === 'any' && tasks.every((t) => t.fail)) return this.make(r);
      const call = tasks.map((t) => `wait(${t.ms}, '${t.v}'${t.fail ? ', true' : ''})`).join(', ');
      const firstOk = byTime.find((t) => !t.fail);
      const firstFail = byTime.find((t) => t.fail);
      let expected;
      let why;
      if (kind === 'race') {
        expected = `${byTime[0].fail ? 'err' : 'ok'} ${byTime[0].v}`;
        why = `race settles like the first promise to settle, success or failure: '${byTime[0].v}' after ${byTime[0].ms} ms.`;
      } else if (kind === 'all') {
        expected = firstFail ? `err ${firstFail.v}` : 'ok a,b,c';
        why = firstFail
          ? `all rejects as soon as any promise rejects: '${firstFail.v}' fails first, after ${firstFail.ms} ms.`
          : 'all waits for every promise and keeps the input order, not the finishing order: a,b,c.';
      } else if (kind === 'any') {
        expected = `ok ${firstOk.v}`;
        why = `any takes the first promise to succeed and ignores failures: '${firstOk.v}' after ${firstOk.ms} ms.`;
      } else {
        const okCount = tasks.filter((t) => !t.fail).length;
        expected = `ok ${okCount}`;
        why = `allSettled never rejects; it waits for all three and reports each one. ${okCount} fulfilled.`;
      }
      const then = kind === 'allSettled' ? `.then((rs) => console.log('ok', rs.filter((x) => x.status === 'fulfilled').length))` : kind === 'all' ? `.then((v) => console.log('ok', v.join(',')), (e) => console.log('err', e))` : `.then((v) => console.log('ok', v), (e) => console.log('err', e))`;
      const wrong = [
        `${byTime[0].fail ? 'ok' : 'err'} ${byTime[0].v}`,
        `ok ${byTime.at(-1).v}`,
        'ok a,b,c',
        `err ${tasks[0].v}`,
        `ok ${tasks.filter((t) => !t.fail).length + 1}`,
        `ok ${firstOk?.v ?? 'c'}`,
      ];
      return {
        code: `const wait = (ms, v, fail = false) =>\n  new Promise((res, rej) => setTimeout(() => (fail ? rej(v) : res(v)), ms));\n\nPromise.${kind}([${call}])\n  ${then};`,
        expected,
        distractors: r.shuffle(wrong),
        explanation: why,
      };
    },
  }),
  T({
    id: 'js2-group-reduce',
    difficulty: 'hard',
    topic: 'arrays',
    max: 20,
    make(r) {
      const items = r.sample(['tea', 'cake', 'milk', 'rice', 'egg'], r.int(2, 3));
      const orders = Array.from({ length: r.int(4, 6) }, () => [r.pick(items), r.int(1, 5)]);
      const totals = {};
      const counts = {};
      const last = {};
      for (const [it, n] of orders) {
        totals[it] = (totals[it] ?? 0) + n;
        counts[it] = (counts[it] ?? 0) + 1;
        last[it] = n;
      }
      const sorted = Object.fromEntries(Object.entries(totals).sort(([p], [s]) => p.localeCompare(s)));
      const json = (o) => JSON.stringify(o);
      return {
        code: `const orders = [\n${orders.map(([it, n]) => `  { item: '${it}', qty: ${n} },`).join('\n')}\n];\nconst totals = orders.reduce((acc, o) => {\n  acc[o.item] = (acc[o.item] ?? 0) + o.qty;\n  return acc;\n}, {});\nconsole.log(JSON.stringify(totals));`,
        expected: json(totals),
        distractors: [json(counts), json(last), json(sorted), json({ ...totals, [orders[0][0]]: totals[orders[0][0]] + 1 })],
        explanation: `reduce carries one object through the loop and adds each qty to its item's total. Keys keep the order they were first added: ${json(totals)}.`,
      };
    },
  }),
  T({
    id: 'js2-flat-depth',
    difficulty: 'hard',
    topic: 'arrays',
    max: 15,
    make(r) {
      const arr = nested(r, 3);
      if (maxDepth(arr) < 3) return this.make(r);
      const d = r.pick([1, 2, 'Infinity']);
      const depth = d === 'Infinity' ? Infinity : d;
      const flat = flatten(arr, depth);
      const showArr = r.bool();
      const lens = [arr.length, flatten(arr, 1).length, flatten(arr, 2).length, flatten(arr, Infinity).length];
      return {
        code: `const data = ${JSON.stringify(arr).replace(/,/g, ', ')};\nconsole.log(${showArr ? `JSON.stringify(data.flat(${d}))` : `data.flat(${d}).length`});`,
        expected: showArr ? JSON.stringify(flat) : String(flat.length),
        distractors: showArr
          ? [JSON.stringify(flatten(arr, Infinity)), JSON.stringify(flatten(arr, 1)), JSON.stringify(flatten(arr, 2)), JSON.stringify(arr)]
          : [...lens, flat.length + 1],
        explanation: `flat(${d}) removes ${d === 'Infinity' ? 'every level of' : `${d} level(s) of`} nesting${d === 1 ? ' (1 is the default)' : ''}, giving ${JSON.stringify(flat)}${showArr ? '' : `, which has ${flat.length} elements`}.`,
      };
    },
  }),
  T({
    id: 'js2-closure-factory',
    difficulty: 'hard',
    topic: 'closures',
    max: 15,
    make(r) {
      const [s1, s2] = r.distinctInts(2, 1, 9);
      const ca = r.int(1, 3);
      const cb = r.int(1, 3);
      const calls = r.shuffle([...Array(ca).fill('a'), ...Array(cb).fill('b')]);
      const total = ca * s1 + cb * s2;
      const shared = (n) => total + n;
      return {
        code: `function makeCounter(step) {\n  let count = 0;\n  return () => (count += step);\n}\nconst a = makeCounter(${s1});\nconst b = makeCounter(${s2});\n${calls.map((c) => `${c}();`).join(' ')}\nconsole.log(a(), b());`,
        expected: `${(ca + 1) * s1} ${(cb + 1) * s2}`,
        distractors: [`${ca * s1} ${cb * s2}`, `${shared(s1)} ${shared(s1 + s2)}`, `${(ca + 1) * s1} ${(ca + cb + 2) * s2}`, `${s1} ${s2}`],
        explanation: `Each call to makeCounter creates a new count, which only its own arrow function can see. a has been called ${ca + 1} time(s) in total (${(ca + 1) * s1}) and b ${cb + 1} time(s) (${(cb + 1) * s2}).`,
      };
    },
  }),
];

export const DEV_SET2_QUOTA = Object.freeze({ easy: 160, medium: 90, hard: 55 });
