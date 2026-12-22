// Debugging arena, JavaScript path, set 1. The same three kinds of question as
// the Python path (pythonDebug.js):
//
//   1. Find the bug: a short function, a failing call, and "which line is
//      wrong?" or "which replacement fixes it?". The proof runs the code in a
//      fresh Node `vm` context: the shown code fails its tests, the right line
//      makes every test pass, every wrong fix still fails, and the failing call
//      really does what the prompt says. A timeout turns an infinite loop (or a
//      hopelessly slow one) into a failure instead of a hang.
//   2. What happens: a snippet that may throw. The proof runs it inside
//      try/catch and prints the error's name, so "TypeError" is checked by
//      Node, not by us.
//   3. What does this buggy code print: the JavaScript traps (coercion, sort
//      order, `var` in loops, lost `this`, a missing `await`), run as shown.
const T = (o) => ({ arena: 'debugging', language: 'javascript', set: 'b1', ...o });
const jsStr = (s) => `'${s}'`;
const lit = (s) => JSON.stringify(s);

export const JS_DEBUG_QUOTA = Object.freeze({ easy: 210, medium: 160, hard: 80 });

// ------------------------------------------------------------- find the bug
/**
 * Each program is correct as written; a bug replaces one line. `$X` tokens are
 * names from `names`. `tests` are JS expressions that must all be true for
 * correct code (`eq(a, b)` compares by JSON). A bug's `call` is the failing
 * example in the prompt: `got` is what the buggy code does (as `show()` prints
 * it, `raises Name`, or `loops`), `want` the right value. `wrong` are plausible
 * replacements for the same line that must all still fail. `show` replaces the
 * generated description of the failure when it needs words.
 */
const PROGRAMS = [
  {
    names: { F: 'largest', A: 'nums', B: 'best' },
    purpose: 'should return the largest number in the array',
    src: ['function $F($A) {', '  let $B = $A[0];', '  for (let i = 1; i < $A.length; i++) {', '    if ($A[i] > $B) {', '      $B = $A[i];', '    }', '  }', '  return $B;', '}'],
    tests: ['$F([3, 8, 5]) === 8', '$F([-4, -9]) === -4', '$F([7]) === 7', '$F([1, 2, 3]) === 3', '$F([5, 5, 1]) === 5'],
    bugs: [
      {
        d: 'easy',
        topic: 'edge-cases',
        at: 1,
        bad: '  let $B = 0;',
        call: '$F([-4, -9])',
        got: '0',
        want: '-4',
        wrong: ['let $B = 1;', 'let $B = -1;', 'let $B = null;'],
        why: 'Starting at 0 assumes some number is bigger than 0. With only negatives nothing beats it, so 0 comes back. Start from the first element.',
      },
      {
        d: 'easy',
        topic: 'off-by-one',
        at: 2,
        bad: '  for (let i = 1; i < $A.length - 1; i++) {',
        call: '$F([1, 2, 3])',
        got: '2',
        want: '3',
        wrong: ['for (let i = 1; i < $A.length - 2; i++) {', 'for (let i = 2; i < $A.length; i++) {', 'for (let i = 0; i < $A.length - 1; i++) {'],
        why: 'i < length - 1 stops one element early, so the last number is never compared. i < length visits every index.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 3,
        bad: '    if ($A[i] < $B) {',
        call: '$F([3, 8, 5])',
        got: '3',
        want: '8',
        wrong: ['if ($A[i] <= $B) {', 'if ($B > $A[i]) {', 'if ($A[i] !== $B) {'],
        why: 'The comparison is backwards: it only replaces the best with smaller numbers.',
      },
      {
        d: 'medium',
        topic: 'scope',
        at: 7,
        bad: '  return $A[i];',
        call: '$F([3, 8, 5])',
        got: 'raises ReferenceError',
        want: '8',
        wrong: ['return $A[$A.length - 1];', 'return $A[0];', 'return i;'],
        why: 'A `let` declared in the for header exists only inside the loop, so `i` is not defined after it: ReferenceError. The answer is in the variable that tracked the best.',
      },
    ],
  },
  {
    names: { F: 'sumTo', A: 'n', B: 'total', C: 'k' },
    purpose: 'should return 1 + 2 + ... + n',
    src: ['function $F($A) {', '  let $B = 0;', '  for (let $C = 1; $C <= $A; $C++) {', '    $B += $C;', '  }', '  return $B;', '}'],
    tests: ['$F(4) === 10', '$F(1) === 1', '$F(0) === 0', '$F(10) === 55'],
    bugs: [
      {
        d: 'easy',
        topic: 'off-by-one',
        at: 2,
        bad: '  for (let $C = 1; $C < $A; $C++) {',
        call: '$F(4)',
        got: '6',
        want: '10',
        wrong: ['for (let $C = 0; $C < $A; $C++) {', 'for (let $C = 1; $C < $A - 1; $C++) {', 'for (let $C = 2; $C <= $A; $C++) {'],
        why: '$C < n stops before n, so n itself is never added. The loop must include n: $C <= n.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 3,
        bad: '    $B = $C;',
        call: '$F(4)',
        got: '4',
        want: '10',
        wrong: ['$B =+ $C;', '$B += 1;', '$B = $B + 1;'],
        why: 'Assigning replaces the total every time, so only the last number survives. It must add: $B += $C. (`=+` is a trap too: it is `= +$C`.)',
      },
      {
        d: 'medium',
        topic: 'type-errors',
        at: 1,
        bad: '  let $B;',
        call: '$F(4)',
        got: 'NaN',
        want: '10',
        wrong: ["let $B = '';", 'let $B = undefined;', 'let $B = 1;'],
        why: 'A `let` with no value starts as undefined, and undefined + 1 is NaN. Every later addition keeps it NaN. Start the total at 0.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 5,
        bad: '  return;',
        call: '$F(4)',
        got: 'undefined',
        want: '10',
        wrong: ['return $C;', 'return $A;', 'return $B - 1;'],
        why: 'A bare `return` gives back undefined. The function must return the total it built.',
      },
    ],
  },
  {
    names: { F: 'countVowels', A: 'word', B: 'count', C: 'ch' },
    purpose: 'should count the vowels (a, e, i, o, u) in a lowercase word',
    src: ['function $F($A) {', '  let $B = 0;', '  for (const $C of $A) {', "    if ('aeiou'.includes($C)) {", '      $B++;', '    }', '  }', '  return $B;', '}'],
    tests: ["$F('hello') === 2", "$F('sky') === 0", "$F('') === 0", "$F('banana') === 3"],
    bugs: [
      {
        d: 'medium',
        topic: 'logic-errors',
        at: 3,
        bad: "    if ('aeiou'.indexOf($C)) {",
        call: "$F('hello')",
        got: '5',
        want: '2',
        wrong: ["if ('aeiou'.indexOf($C) > 0) {", "if ('aeiou'.search($C)) {", "if ('aeiou'.indexOf($C) != 0) {"],
        why: "indexOf returns -1 when the letter is missing, and -1 is truthy; it returns 0 for 'a', which is falsy. Test with includes(), or indexOf(...) !== -1.",
      },
      {
        d: 'medium',
        topic: 'type-errors',
        at: 4,
        bad: '      $B += $C;',
        call: "$F('hello')",
        got: "'0eo'",
        want: '2',
        wrong: ['$B = $C;', '$B + 1;', "$B += '1';"],
        why: 'Adding a string to a number joins them as text: 0 + "e" is "0e". The count needs 1 added, not the letter.',
      },
      {
        d: 'medium',
        topic: 'logic-errors',
        at: 2,
        bad: '  for (const $C in $A) {',
        call: "$F('hello')",
        got: '0',
        want: '2',
        wrong: ['for (let $C in $A) {', "for (const $C in $A.split('')) {", 'for (var $C in $A) {'],
        why: 'for...in walks the keys (the indexes "0", "1", ...), not the letters. for...of gives the characters.',
      },
    ],
  },
  {
    names: { F: 'average', A: 'nums', B: 'sum', C: 'n' },
    purpose: 'should return the average of the numbers, or 0 for an empty array',
    src: ['function $F($A) {', '  if ($A.length === 0) {', '    return 0;', '  }', '  let $B = 0;', '  for (const $C of $A) {', '    $B += $C;', '  }', '  return $B / $A.length;', '}'],
    tests: ['$F([2, 4]) === 3', '$F([]) === 0', '$F([5]) === 5', '$F([1, 2, 3, 4]) === 2.5'],
    bugs: [
      {
        d: 'medium',
        topic: 'logic-errors',
        at: 1,
        bad: '  if ($A.length = 0) {',
        call: '$F([2, 4])',
        got: 'NaN',
        want: '3',
        wrong: ['if ($A.length == null) {', 'if (!$A) {', 'if ($A === []) {'],
        why: 'A single = assigns: it sets the length to 0, which empties the array, and the condition is 0 (false). Then 0 / 0 is NaN. Compare with ===.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 8,
        bad: '  return $B / $A.length - 1;',
        call: '$F([2, 4])',
        got: '2',
        want: '3',
        wrong: ['return $B / ($A.length - 1);', 'return ($B / $A.length) - 1;', 'return $B / $A.length + 1;'],
        why: 'Division happens before subtraction, so this is (sum / length) - 1. The average is simply sum / length.',
      },
      {
        d: 'easy',
        topic: 'edge-cases',
        at: 2,
        bad: '    return;',
        call: '$F([])',
        got: 'undefined',
        want: '0',
        wrong: ['return null;', 'return NaN;', 'return [];'],
        why: 'The empty case must return the number 0. A bare return gives undefined.',
      },
    ],
  },
  {
    names: { F: 'reverse', A: 'text', B: 'out' },
    purpose: 'should return the text backwards',
    src: ['function $F($A) {', "  let $B = '';", '  for (let i = $A.length - 1; i >= 0; i--) {', '    $B += $A[i];', '  }', '  return $B;', '}'],
    tests: ["$F('abc') === 'cba'", "$F('') === ''", "$F('x') === 'x'", "$F('ab') === 'ba'"],
    bugs: [
      {
        d: 'easy',
        topic: 'off-by-one',
        at: 2,
        bad: '  for (let i = $A.length; i >= 0; i--) {',
        call: "$F('abc')",
        got: "'undefinedcba'",
        want: "'cba'",
        wrong: ['for (let i = $A.length; i > 0; i--) {', 'for (let i = $A.length - 1; i > 0; i--) {', 'for (let i = $A.length + 1; i >= 0; i--) {'],
        why: 'The last index is length - 1. text[length] is undefined, and adding undefined to a string writes "undefined".',
      },
      {
        d: 'easy',
        topic: 'off-by-one',
        at: 2,
        bad: '  for (let i = $A.length - 1; i > 0; i--) {',
        call: "$F('abc')",
        got: "'cb'",
        want: "'cba'",
        wrong: ['for (let i = $A.length; i > 0; i--) {', 'for (let i = $A.length - 2; i >= 0; i--) {', 'for (let i = $A.length; i >= 0; i--) {'],
        why: 'i > 0 stops before index 0, so the first character is never added. The loop must run down to i >= 0.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 3,
        bad: '    $B = $A[i];',
        call: "$F('abc')",
        got: "'a'",
        want: "'cba'",
        wrong: ['$B = $A[i] + $B;', '$B += $A[$A.length - i];', '$B.concat($A[i]);'],
        why: 'Assigning keeps only the latest character. Each one must be appended: $B += text[i].',
      },
      {
        d: 'medium',
        topic: 'type-errors',
        at: 1,
        bad: '  let $B;',
        call: "$F('abc')",
        got: "'undefinedcba'",
        want: "'cba'",
        wrong: ['let $B = null;', 'let $B = 0;', "let $B = ' ';"],
        why: 'The result starts as undefined, and undefined + "c" is "undefinedc". Start with an empty string.',
      },
    ],
  },
  {
    names: { F: 'indexOfValue', A: 'items', B: 'target' },
    purpose: 'should return the index of target in the array, or -1 when it is missing',
    src: ['function $F($A, $B) {', '  for (let i = 0; i < $A.length; i++) {', '    if ($A[i] === $B) {', '      return i;', '    }', '  }', '  return -1;', '}'],
    tests: ['$F([4, 7, 9], 7) === 1', '$F([4, 7, 9], 4) === 0', '$F([4, 7, 9], 9) === 2', '$F([4, 7, 9], 5) === -1', '$F([], 1) === -1'],
    bugs: [
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 2,
        bad: '    if ($A[i] = $B) {',
        call: '$F([4, 7, 9], 7)',
        got: '0',
        want: '1',
        wrong: ['if ($A[i] !== $B) {', 'if ($A[i] > $B) {', 'if (i === $B) {'],
        why: 'A single = assigns target into the array and the condition is target itself, which is truthy, so it returns at index 0. Compare with ===.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 3,
        bad: '      return $A[i];',
        call: '$F([4, 7, 9], 7)',
        got: '7',
        want: '1',
        wrong: ['return i + 1;', 'return $B;', 'return true;'],
        why: 'It returns the value found, which is just target again. The question is where it is: return the index.',
      },
      {
        d: 'easy',
        topic: 'edge-cases',
        at: 6,
        bad: '  return 0;',
        call: '$F([4, 7, 9], 5)',
        got: '0',
        want: '-1',
        wrong: ['return false;', 'return null;', 'return $A.length;'],
        why: '0 is a real index (the first element), so "missing" must be a value no index can be: -1.',
      },
      {
        d: 'easy',
        topic: 'off-by-one',
        at: 1,
        bad: '  for (let i = 1; i < $A.length; i++) {',
        call: '$F([4, 7, 9], 4)',
        got: '-1',
        want: '0',
        wrong: ['for (let i = 1; i <= $A.length; i++) {', 'for (let i = 0; i < $A.length - 1; i++) {', 'for (let i = 1; i < $A.length + 1; i++) {'],
        why: 'Arrays start at index 0. Starting at 1 never looks at the first element.',
      },
    ],
  },
  {
    names: { F: 'grade', A: 'marks' },
    purpose: "should return 'A' from 90, 'B' from 75, 'C' from 50, else 'F'",
    src: ['function $F($A) {', '  if ($A >= 90) {', "    return 'A';", '  } else if ($A >= 75) {', "    return 'B';", '  } else if ($A >= 50) {', "    return 'C';", '  }', "  return 'F';", '}'],
    tests: ["$F(95) === 'A'", "$F(90) === 'A'", "$F(80) === 'B'", "$F(75) === 'B'", "$F(60) === 'C'", "$F(50) === 'C'", "$F(20) === 'F'"],
    bugs: [
      {
        d: 'easy',
        topic: 'off-by-one',
        at: 1,
        bad: '  if ($A > 90) {',
        call: '$F(90)',
        got: "'B'",
        want: "'A'",
        wrong: ['if ($A >= 91) {', 'if ($A > 91) {', 'if (90 < $A) {'],
        why: '"From 90" includes 90 itself, so the test must be >= 90. With > 90, exactly 90 falls through to B.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 3,
        bad: '  } else if ($A <= 75) {',
        call: '$F(80)',
        got: "'C'",
        want: "'B'",
        wrong: ['} else if ($A < 75) {', '} else if ($A > 75) {', '} else if ($A == 75) {'],
        why: 'The comparison points the wrong way: 80 is not <= 75, so it drops to the C check. It must be >= 75.',
      },
    ],
  },
  {
    names: { F: 'titleCase', A: 'text', B: 'words' },
    purpose: 'should capitalise the first letter of every word',
    src: ['function $F($A) {', "  const $B = $A.split(' ');", '  for (let i = 0; i < $B.length; i++) {', '    $B[i] = $B[i][0].toUpperCase() + $B[i].slice(1);', '  }', "  return $B.join(' ');", '}'],
    tests: ["$F('hello world') === 'Hello World'", "$F('a') === 'A'", "$F('js is fun') === 'Js Is Fun'"],
    bugs: [
      {
        d: 'easy',
        topic: 'string-bugs',
        at: 3,
        bad: '    $B[i] = $B[i][0].toUpperCase() + $B[i].slice(0);',
        call: "$F('hello world')",
        got: "'Hhello Wworld'",
        want: "'Hello World'",
        wrong: ['$B[i] = $B[i][0].toUpperCase() + $B[i].substring(0);', '$B[i] = $B[i].toUpperCase();', '$B[i] = $B[i][0].toUpperCase();'],
        why: 'slice(0) is the whole word, first letter included, so it appears twice (once capitalised). slice(1) is the rest after the first letter.',
      },
      {
        d: 'medium',
        topic: 'string-bugs',
        at: 3,
        bad: '    $B[i][0] = $B[i][0].toUpperCase();',
        call: "$F('hello world')",
        got: "'hello world'",
        want: "'Hello World'",
        wrong: ['$B[i][0].toUpperCase();', '$B[i] = $B[i].charAt(0).toUpperCase();', '$B[i].toUpperCase();'],
        why: 'Strings are immutable: assigning to word[0] is silently ignored. Build a new string and store it in the array.',
      },
      {
        d: 'easy',
        topic: 'string-bugs',
        at: 5,
        bad: '  return $B.join();',
        call: "$F('hello world')",
        got: "'Hello,World'",
        want: "'Hello World'",
        wrong: ["return $B.join('');", 'return $B.toString();', "return $B + '';"],
        why: "join() with no argument separates with commas. Pass the space back: join(' ').",
      },
    ],
  },
  {
    names: { F: 'tally', A: 'items', B: 'counts', C: 'item' },
    purpose: 'should count how many times each item appears',
    src: ['function $F($A) {', '  const $B = {};', '  for (const $C of $A) {', '    $B[$C] = ($B[$C] || 0) + 1;', '  }', '  return $B;', '}'],
    tests: ["eq($F(['a', 'b', 'a']), { a: 2, b: 1 })", 'eq($F([]), {})', "eq($F(['x']), { x: 1 })"],
    bugs: [
      {
        d: 'medium',
        topic: 'type-errors',
        at: 3,
        bad: '    $B[$C] = $B[$C] + 1;',
        call: "$F(['a', 'b', 'a'])",
        got: '{ a: NaN, b: NaN }',
        want: '{ a: 2, b: 1 }',
        wrong: ['$B[$C] = $B[$C]++;', '$B[$C] += 1;', '$B[$C] = ($B[$C] && 0) + 1;'],
        why: 'A key not seen yet reads as undefined, and undefined + 1 is NaN. Default it to 0 first: (counts[item] || 0) + 1.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 3,
        bad: '    $B[$C] = ($B[$C] || 1) + 1;',
        call: "$F(['a', 'b', 'a'])",
        got: '{ a: 3, b: 2 }',
        want: '{ a: 2, b: 1 }',
        wrong: ['$B[$C] = ($B[$C] || 1);', '$B[$C] = ($B[$C] && 0) + 1;', '$B[$C] = $B[$C] || 0 + 1;'],
        why: 'A new item starts at 1 and then gets 1 more, so the first sighting counts twice. The default must be 0.',
      },
      {
        d: 'medium',
        topic: 'logic-errors',
        at: 2,
        bad: '  for (const $C in $A) {',
        call: "$F(['a', 'b', 'a'])",
        got: '{ 0: 1, 1: 1, 2: 1 }',
        want: '{ a: 2, b: 1 }',
        wrong: ['for (let $C in $A) {', 'for (var $C in $A) {', 'for (const $C in Object.keys($A)) {'],
        why: 'for...in over an array gives its indexes, so it counts "0", "1", "2". for...of gives the items.',
      },
    ],
  },
  {
    names: { F: 'dropNegatives', A: 'nums' },
    purpose: 'should remove every negative number from the array, in place',
    src: ['function $F($A) {', '  for (let i = $A.length - 1; i >= 0; i--) {', '    if ($A[i] < 0) {', '      $A.splice(i, 1);', '    }', '  }', '  return $A;', '}'],
    tests: ['eq($F([1, -2, -3, 4]), [1, 4])', 'eq($F([-1, -1]), [])', 'eq($F([5]), [5])', 'eq($F([]), [])'],
    bugs: [
      {
        d: 'hard',
        topic: 'mutation',
        at: 1,
        bad: '  for (let i = 0; i < $A.length; i++) {',
        call: '$F([1, -2, -3, 4])',
        got: '[1, -3, 4]',
        want: '[1, 4]',
        wrong: ['for (let i = 0; i <= $A.length; i++) {', 'for (let i = 1; i < $A.length; i++) {', 'for (let i = $A.length - 1; i > 0; i--) {'],
        why: 'Removing an element shifts the rest left, so going forward skips the one that slid into the gap. Walking backwards removes safely.',
      },
      {
        d: 'medium',
        topic: 'mutation',
        at: 3,
        bad: '      $A.splice(i);',
        call: '$F([1, -2, -3, 4])',
        got: '[1]',
        want: '[1, 4]',
        wrong: ['$A.splice(i, 0);', '$A.slice(i, 1);', 'delete $A[i];'],
        why: 'splice(i) with no count removes everything from i to the end. splice(i, 1) removes one element.',
      },
      {
        d: 'medium',
        topic: 'mutation',
        at: 3,
        bad: '      $A.slice(i, 1);',
        call: '$F([1, -2, -3, 4])',
        got: '[1, -2, -3, 4]',
        want: '[1, 4]',
        wrong: ['$A.slice(i);', '$A.splice(i, 0);', 'delete $A[i];'],
        why: 'slice() returns a copy and never changes the array. splice() is the one that removes in place.',
      },
    ],
  },
  {
    names: { F: 'factorial', A: 'n' },
    purpose: 'should return n! (with 0! = 1)',
    src: ['function $F($A) {', '  if ($A <= 1) {', '    return 1;', '  }', '  return $A * $F($A - 1);', '}'],
    tests: ['$F(0) === 1', '$F(1) === 1', '$F(5) === 120', '$F(3) === 6'],
    bugs: [
      {
        d: 'medium',
        topic: 'recursion',
        at: 1,
        bad: '  if ($A === 1) {',
        call: '$F(0)',
        got: 'raises RangeError',
        want: '1',
        wrong: ['if ($A > 1) {', 'if ($A === 2) {', 'if ($A !== 1) {'],
        why: 'From 0 the calls go -1, -2, ... and never hit 1, until the call stack overflows (RangeError: Maximum call stack size exceeded). The base case must catch every n <= 1.',
      },
      {
        d: 'medium',
        topic: 'recursion',
        at: 4,
        bad: '  return $A * $F($A);',
        call: '$F(3)',
        got: 'raises RangeError',
        want: '6',
        wrong: ['return $A * $F($A + 1);', 'return $F($A - 1);', 'return $A * ($A - 1);'],
        why: 'The recursive call must move towards the base case. Calling with the same n repeats forever until the stack overflows.',
      },
      {
        d: 'medium',
        topic: 'recursion',
        at: 4,
        bad: '  $A * $F($A - 1);',
        call: '$F(3)',
        got: 'undefined',
        want: '6',
        wrong: ['return $A * $F($A - 2);', 'return $A + $F($A - 1);', 'return $A * $A - 1;'],
        why: 'The product is computed and then thrown away: without `return`, the function gives back undefined.',
      },
    ],
  },
  {
    names: { F: 'fib', A: 'n', B: 'memo' },
    purpose: 'should return the nth Fibonacci number quickly, remembering results in memo',
    src: ['function $F($A, $B = {}) {', '  if ($A in $B) {', '    return $B[$A];', '  }', '  if ($A < 2) {', '    return $A;', '  }', '  $B[$A] = $F($A - 1, $B) + $F($A - 2, $B);', '  return $B[$A];', '}'],
    tests: ['$F(0) === 0', '$F(1) === 1', '$F(10) === 55', '$F(40) === 102334155'],
    bugs: [
      {
        d: 'hard',
        topic: 'performance',
        at: 7,
        bad: '  $B[$A] = $F($A - 1) + $F($A - 2);',
        call: '$F(40)',
        got: 'loops',
        want: '102334155',
        show: '$F(40) is far too slow to finish (it should return 102334155 at once)',
        wrong: ['$B[$A] = $F($A - 1, {}) + $F($A - 2, {});', '$B[$A] = $F($A - 1, $B) + $F($A - 2);', '$B[$A] = $F($A - 2, $B) + $F($A - 2, $B);'],
        why: 'Each call without memo gets a fresh default {}, so nothing is remembered and the work doubles at every level: hundreds of millions of calls for n = 40. Pass the same memo down.',
      },
    ],
  },
  {
    names: { F: 'sorted', A: 'nums', B: 'copy' },
    purpose: 'should return a sorted copy of the numbers, leaving the original alone',
    src: ['function $F($A) {', '  const $B = [...$A];', '  $B.sort((x, y) => x - y);', '  return $B;', '}'],
    tests: ['eq($F([10, 9, 1]), [1, 9, 10])', 'eq($F([3, 1, 2]), [1, 2, 3])', 'eq($F([]), [])', '(() => { const a = [2, 1]; $F(a); return eq(a, [2, 1]); })()'],
    bugs: [
      {
        d: 'medium',
        topic: 'logic-errors',
        at: 2,
        bad: '  $B.sort();',
        call: '$F([10, 9, 1])',
        got: '[1, 10, 9]',
        want: '[1, 9, 10]',
        wrong: ['$B.sort((x, y) => y - x);', '$B.sort().reverse();', '$B.sort((x, y) => (x < y ? 1 : -1));'],
        why: 'sort() with no compare function sorts as strings, and "10" comes before "9". Numbers need (x, y) => x - y.',
      },
      {
        d: 'medium',
        topic: 'mutation',
        at: 1,
        bad: '  const $B = $A;',
        call: '(() => { const a = [2, 1]; $F(a); return a; })()',
        got: '[1, 2]',
        want: '[2, 1]',
        show: "Calling $F(list) also sorts the caller's own list",
        wrong: ['const $B = $A.sort();', 'let $B = $A;', 'const $B = [$A];'],
        why: 'Assigning an array copies the reference, not the elements, and sort() works in place. [...nums] makes a real copy.',
      },
    ],
  },
  {
    names: { F: 'makeGetters', A: 'n', B: 'fns' },
    purpose: 'should return [0, 1, ..., n - 1], each value read through its own little function',
    src: ['function $F($A) {', '  const $B = [];', '  for (let i = 0; i < $A; i++) {', '    $B.push(() => i);', '  }', '  return $B.map((f) => f());', '}'],
    tests: ['eq($F(3), [0, 1, 2])', 'eq($F(0), [])', 'eq($F(1), [0])'],
    bugs: [
      {
        d: 'medium',
        topic: 'scope',
        at: 2,
        bad: '  for (var i = 0; i < $A; i++) {',
        call: '$F(3)',
        got: '[3, 3, 3]',
        want: '[0, 1, 2]',
        wrong: ['for (i = 0; i < $A; i++) {', 'for (var i = 0; i <= $A; i++) {', 'for (var i = 0; i < $A; ++i) {'],
        why: '`var` makes one i for the whole function, and every arrow reads it after the loop, when it is 3. `let` gives each pass its own i.',
      },
    ],
  },
  {
    names: { F: 'addAll', A: 'nums', B: 'acc' },
    purpose: 'should add every number to an accumulator object and return the total',
    src: ['function $F($A) {', '  const $B = {', '    total: 0,', '    add(n) {', '      this.total += n;', '    },', '  };', '  $A.forEach((n) => $B.add(n));', '  return $B.total;', '}'],
    tests: ['$F([1, 2, 3]) === 6', '$F([]) === 0', '$F([5]) === 5'],
    bugs: [
      {
        d: 'hard',
        topic: 'scope',
        at: 7,
        bad: '  $A.forEach($B.add);',
        call: '$F([1, 2, 3])',
        got: '0',
        want: '6',
        wrong: ['$A.forEach(this.add);', '$A.forEach($B.add, this);', '$A.forEach(($B).add);'],
        why: 'Passing acc.add hands over the bare function; forEach then calls it without acc as `this`, so it adds to the wrong object. Call it as a method: (n) => acc.add(n).',
      },
      {
        d: 'medium',
        topic: 'scope',
        at: 4,
        bad: '      total += n;',
        call: '$F([1, 2, 3])',
        got: 'raises ReferenceError',
        want: '6',
        wrong: ['this.total + n;', '$B.total + n;', 'total = this.total + n;'],
        why: 'Inside a method, a property is not a variable: plain `total` is not defined. Reach it through the object: this.total += n.',
      },
    ],
  },
  {
    names: { F: 'sameAnswer', A: 'given', B: 'expected', C: 'a', D: 'b' },
    purpose: 'should compare two answers, ignoring case and spaces at the ends',
    src: ['function $F($A, $B) {', '  const $C = $A.trim().toLowerCase();', '  const $D = $B.trim().toLowerCase();', '  return $C === $D;', '}'],
    tests: ["$F(' Yes', 'yes') === true", "$F('No', 'no ') === true", "$F('yes', 'no') === false"],
    bugs: [
      {
        d: 'medium',
        topic: 'string-bugs',
        at: 1,
        bad: '  const $C = $A.trim;',
        call: "$F(' Yes', 'yes')",
        got: 'false',
        want: 'true',
        wrong: ['const $C = $A.toLowerCase();', 'const $C = $A.trim().toLowerCase;', 'const $C = $A.trim().toUpperCase();'],
        why: 'Without parentheses, trim is the function itself, not its result, and a function never equals a string. Call it: trim().toLowerCase().',
      },
      {
        d: 'easy',
        topic: 'string-bugs',
        at: 1,
        bad: '  const $C = $A.toLowerCase();',
        call: "$F(' Yes', 'yes')",
        got: 'false',
        want: 'true',
        wrong: ['const $C = $A.trim();', 'const $C = $A.toUpperCase().trim();', 'const $C = $A.toLowerCase().trimEnd();'],
        why: 'The leading space stays, and " yes" is not "yes". Trim both ends and lowercase: trim().toLowerCase().',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 3,
        bad: '  return $C = $D;',
        call: "$F('yes', 'no')",
        got: 'raises TypeError',
        want: 'false',
        wrong: ['return $C !== $D;', 'return $C > $D;', 'return $D;'],
        why: 'A single = tries to assign $D to $C, and $C is a const, so it throws TypeError: Assignment to constant variable. Comparing needs ===.',
      },
    ],
  },
  {
    names: { F: 'parseList', A: 'csv', B: 'parts' },
    purpose: "should turn '1,2,3' into the numbers [1, 2, 3]",
    src: ['function $F($A) {', "  const $B = $A.split(',');", '  return $B.map((s) => Number(s));', '}'],
    tests: ["eq($F('1,2,3'), [1, 2, 3])", "eq($F('10,20'), [10, 20])", "eq($F('7'), [7])"],
    bugs: [
      {
        d: 'hard',
        topic: 'type-errors',
        at: 2,
        bad: '  return $B.map(parseInt);',
        call: "$F('1,2,3')",
        got: '[1, NaN, NaN]',
        want: '[1, 2, 3]',
        wrong: ['return $B.map(Number.parseInt);', 'return $B.map((s, i) => parseInt(s, i));', 'return $B.map((s) => +s[0]);'],
        why: 'map passes (value, index), and parseInt reads the index as the radix: parseInt("2", 1) and parseInt("3", 2) are NaN. Wrap it: (s) => Number(s).',
      },
      {
        d: 'easy',
        topic: 'string-bugs',
        at: 1,
        bad: "  const $B = $A.split('');",
        call: "$F('1,2,3')",
        got: '[1, NaN, 2, NaN, 3]',
        want: '[1, 2, 3]',
        wrong: ['const $B = $A.split();', "const $B = $A.split(' ');", 'const $B = [...$A];'],
        why: "split('') cuts between every character, commas included, and Number(',') is NaN. Split on the comma.",
      },
    ],
  },
  {
    names: { F: 'cartTotal', A: 'prices', B: 'sum', C: 'p' },
    purpose: 'should add up the prices, rounded to whole paise (2 decimal places)',
    src: ['function $F($A) {', '  let $B = 0;', '  for (const $C of $A) {', '    $B += $C;', '  }', '  return Math.round($B * 100) / 100;', '}'],
    tests: ['$F([0.1, 0.2]) === 0.3', '$F([1.5, 2.25]) === 3.75', '$F([]) === 0'],
    bugs: [
      {
        d: 'medium',
        topic: 'floats',
        at: 5,
        bad: '  return $B;',
        call: '$F([0.1, 0.2])',
        got: '0.30000000000000004',
        want: '0.3',
        wrong: ['return Math.round($B);', 'return $B.toFixed(2);', 'return Math.round($B) / 100;'],
        why: '0.1 and 0.2 have no exact binary form, so their sum is 0.30000000000000004. Round at the end (or count in paise). toFixed would return a string.',
      },
    ],
  },
  {
    names: { F: 'doubledPositives', A: 'nums' },
    purpose: 'should double every number greater than 0',
    src: ['function $F($A) {', '  return $A', '    .filter((x) => x > 0)', '    .map((x) => x * 2);', '}'],
    tests: ['eq($F([1, -2, 3]), [2, 6])', 'eq($F([0, 1]), [2])', 'eq($F([]), [])'],
    bugs: [
      {
        d: 'medium',
        topic: 'logic-errors',
        at: 3,
        bad: '    .map((x) => { x * 2; });',
        call: '$F([1, -2, 3])',
        got: '[undefined, undefined]',
        want: '[2, 6]',
        wrong: ['.map((x) => { x *= 2; });', '.forEach((x) => x * 2);', '.map((x) => x ** 2);'],
        why: 'With braces, an arrow function needs an explicit return; without one each call gives undefined. Drop the braces or write return x * 2.',
      },
      {
        d: 'easy',
        topic: 'edge-cases',
        at: 2,
        bad: '    .filter((x) => x >= 0)',
        call: '$F([0, 1])',
        got: '[0, 2]',
        want: '[2]',
        wrong: ['.filter((x) => x)', '.filter((x) => x > -1)', '.filter((x) => !x)'],
        why: '0 is not greater than 0, but >= lets it through. The boundary value is exactly where these bugs hide.',
      },
    ],
  },
  {
    names: { F: 'safeParse', A: 'text' },
    purpose: 'should return the parsed JSON, or null when the text is not valid JSON',
    src: ['function $F($A) {', '  try {', '    return JSON.parse($A);', '  } catch (e) {', '    return null;', '  }', '}'],
    tests: ["eq($F('{\"a\":1}'), { a: 1 })", "$F('oops') === null", "$F('5') === 5"],
    bugs: [
      {
        d: 'medium',
        topic: 'exceptions',
        at: 2,
        bad: '    JSON.parse($A);',
        call: "$F('5')",
        got: 'undefined',
        want: '5',
        wrong: ['return JSON.stringify($A);', 'return $A;', 'return Number($A);'],
        why: 'The value is parsed and then dropped: without `return` inside try, the function falls off the end and returns undefined.',
      },
      {
        d: 'medium',
        topic: 'exceptions',
        at: 4,
        bad: '    return e;',
        call: "$F('oops')",
        got: 'a SyntaxError object',
        want: 'null',
        wrong: ['throw e;', 'return e.message;', 'return undefined;'],
        why: 'Returning the caught error hands callers an Error object where they expect data or null. Decide the fallback in the catch: return null.',
      },
    ],
  },
  {
    names: { F: 'scaled', A: 'value', B: 'factor', C: 'f' },
    purpose: 'should multiply value by factor, using 10 only when no factor is given',
    src: ['function $F($A, $B) {', '  const $C = $B ?? 10;', '  return $A * $C;', '}'],
    tests: ['$F(2) === 20', '$F(2, 3) === 6', '$F(2, 0) === 0', '$F(5, null) === 50'],
    bugs: [
      {
        d: 'medium',
        topic: 'edge-cases',
        at: 1,
        bad: '  const $C = $B || 10;',
        call: '$F(2, 0)',
        got: '20',
        want: '0',
        wrong: ['const $C = $B && 10;', 'const $C = $B ? $B : 10;', 'const $C = $B === undefined ? 10 : $B;'],
        why: '|| replaces every falsy value, and 0 is falsy, so a factor of 0 becomes 10. ?? replaces only null and undefined.',
      },
    ],
  },
  {
    names: { F: 'lastN', A: 'items', B: 'n' },
    purpose: 'should return the last n items',
    src: ['function $F($A, $B) {', '  if ($B === 0) {', '    return [];', '  }', '  return $A.slice(-$B);', '}'],
    tests: ['eq($F([1, 2, 3, 4], 2), [3, 4])', 'eq($F([1, 2, 3, 4, 5], 2), [4, 5])', 'eq($F([1, 2, 3], 0), [])', 'eq($F([1, 2], 5), [1, 2])'],
    bugs: [
      {
        d: 'hard',
        topic: 'edge-cases',
        at: 1,
        bad: '  if ($B < 0) {',
        call: '$F([1, 2, 3], 0)',
        got: '[1, 2, 3]',
        want: '[]',
        wrong: ['if ($B > 0) {', 'if (!$A) {', 'if ($B === null) {'],
        why: '-0 is just 0, and slice(0) is the whole array. n = 0 needs its own case.',
      },
      {
        d: 'easy',
        topic: 'off-by-one',
        at: 4,
        bad: '  return $A.slice($B);',
        call: '$F([1, 2, 3, 4, 5], 2)',
        got: '[3, 4, 5]',
        want: '[4, 5]',
        wrong: ['return $A.slice($B - 1);', 'return $A.slice(0, $B);', 'return $A.slice(-$B - 1);'],
        why: 'slice(n) skips the first n items. A negative start counts from the end: slice(-n) is the last n.',
      },
    ],
  },
  {
    names: { F: 'sumValues', A: 'scores', B: 'total', C: 'v' },
    purpose: 'should add up the values of an object',
    src: ['function $F($A) {', '  let $B = 0;', '  for (const $C of Object.values($A)) {', '    $B += $C;', '  }', '  return $B;', '}'],
    tests: ['$F({ a: 1, b: 2 }) === 3', '$F({}) === 0', '$F({ x: 5 }) === 5'],
    bugs: [
      {
        d: 'easy',
        topic: 'type-errors',
        at: 2,
        bad: '  for (const $C of Object.keys($A)) {',
        call: '$F({ a: 1, b: 2 })',
        got: "'0ab'",
        want: '3',
        wrong: ['for (const $C in $A) {', 'for (const $C of Object.entries($A)) {', 'for (const $C of $A) {'],
        why: 'Object.keys gives the names, so the loop adds strings and 0 + "a" is "0a". Object.values gives the numbers.',
      },
    ],
  },
  {
    names: { F: 'pairsSumming', A: 'nums', B: 'target', C: 'count' },
    purpose: 'should count the pairs of different positions whose values add up to target',
    src: ['function $F($A, $B) {', '  let $C = 0;', '  for (let i = 0; i < $A.length; i++) {', '    for (let j = i + 1; j < $A.length; j++) {', '      if ($A[i] + $A[j] === $B) {', '        $C++;', '      }', '    }', '  }', '  return $C;', '}'],
    tests: ['$F([1, 2, 3, 4], 5) === 2', '$F([1, 1], 2) === 1', '$F([], 3) === 0', '$F([5], 10) === 0'],
    bugs: [
      {
        d: 'medium',
        topic: 'off-by-one',
        at: 3,
        bad: '    for (let j = 0; j < $A.length; j++) {',
        call: '$F([1, 2, 3, 4], 5)',
        got: '4',
        want: '2',
        wrong: ['for (let j = i; j < $A.length; j++) {', 'for (let j = 1; j < $A.length; j++) {', 'for (let j = i - 1; j < $A.length; j++) {'],
        why: 'Starting j at 0 counts every pair twice (1+4 and 4+1) and pairs a position with itself. Start just after i.',
      },
      {
        d: 'hard',
        topic: 'logic-errors',
        at: 3,
        bad: '    for (let j = i + 1; j < $A.length; i++) {',
        call: '$F([1, 2, 3, 4], 5)',
        got: 'loops',
        want: '2',
        wrong: ['for (let j = i + 1; j < $A.length; j--) {', 'for (let j = i + 1; i < $A.length; j++) {', 'for (let j = i + 1; j <= $A.length; i++) {'],
        why: 'The inner loop increments i instead of j, so j never moves and j < length stays true forever. Each loop must step its own variable.',
      },
    ],
  },
];

const fill = (s, names) => s.replace(/\$([A-Z])/g, (_, k) => names[k]);
const describe = (fn, call, got, want) => {
  if (got.startsWith('raises ')) return `${call} throws a ${got.slice(7)} instead of returning ${want}.`;
  if (got === 'loops') return `${call} never finishes; it should return ${want}.`;
  return `${call} returns ${got} instead of ${want}.`;
};

const BUG_RUNNER = `
const vm = require('vm');
function show(v) {
  if (typeof v === 'string') return "'" + v + "'";
  if (v === undefined) return 'undefined';
  if (Array.isArray(v)) return '[' + Array.from(v, show).join(', ') + ']';
  if (Object.prototype.toString.call(v) === '[object Error]') return 'a ' + v.name + ' object';
  if (typeof v === 'function') return 'a function';
  if (v && typeof v === 'object') {
    const ks = Object.keys(v);
    return ks.length ? '{ ' + ks.map((k) => k + ': ' + show(v[k])).join(', ') + ' }' : '{}';
  }
  return String(v);
}
function run(lines, expr) {
  const ctx = vm.createContext({ eq: (a, b) => JSON.stringify(a) === JSON.stringify(b) });
  try {
    vm.runInContext(lines.join('\\n'), ctx, { timeout: 1000 });
    return ['ok', vm.runInContext(expr, ctx, { timeout: 1000 })];
  } catch (e) {
    if (e && e.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') return ['loop', null];
    return ['raise', e && e.name];
  }
}
const shown = ([kind, v]) => (kind === 'ok' ? show(v) : kind === 'raise' ? 'raises ' + v : 'loops');
const passes = (lines) => TESTS.every((t) => { const r = run(lines, t); return r[0] === 'ok' && r[1] === true; });
const at = (lines, i, line) => [...lines.slice(0, i), line, ...lines.slice(i + 1)];
const problems = [];
const FIXED = at(SRC, AT, GOOD);
if (passes(SRC)) problems.push('the buggy code passes its tests');
if (!passes(FIXED)) problems.push('the fixed code fails its tests');
if (shown(run(SRC, CALL)) !== GOT) problems.push('buggy call gives ' + shown(run(SRC, CALL)));
if (shown(run(FIXED, CALL)) !== WANT) problems.push('fixed call gives ' + shown(run(FIXED, CALL)));
const indent = GOOD.slice(0, GOOD.length - GOOD.trimStart().length);
const fixes = CANDS.filter((c) => passes(at(SRC, AT, indent + c)));
if (JSON.stringify(fixes) !== JSON.stringify(CANDS.slice(0, 1))) problems.push('fixes that pass: ' + JSON.stringify(fixes));
console.log(problems.length ? problems.join('; ') : EXPECTED);
`;

function bugProof({ src, at, good, call, got, want, tests, cands, expected }) {
  const head = [
    `const SRC = ${lit(src)};`,
    `const AT = ${at};`,
    `const GOOD = ${lit(good)};`,
    `const CALL = ${lit(call)};`,
    `const GOT = ${lit(got)};`,
    `const WANT = ${lit(want)};`,
    `const TESTS = ${lit(tests)};`,
    `const CANDS = ${lit(cands)};`,
    `const EXPECTED = ${lit(expected)};`,
  ].join('\n');
  return { language: 'javascript', code: `${head}\n${BUG_RUNNER}` };
}

const SCENARIOS = PROGRAMS.flatMap((p) => p.bugs.map((b) => ({ p, b })));
/** Lines worth offering as "the buggy line": not lone braces. */
const meaningful = (line) => !/^[\s{}()[\];,]*$/.test(line);

function bugQuestion(kind, difficulty) {
  return T({
    id: `jsdbg-${kind}-${difficulty}`,
    difficulty,
    topic: 'logic-errors',
    max: 40,
    make(r) {
      const options = SCENARIOS.filter(({ p, b }) => b.d === difficulty && (kind === 'line' ? p.src.filter(meaningful).length >= 4 : b.wrong));
      const { p, b } = r.pick(options);
      const n = p.names;
      const src = p.src.map((l) => fill(l, n));
      src[b.at] = fill(b.bad, n);
      const good = fill(p.src[b.at], n);
      const call = fill(b.call, n);
      const failure = b.show ? `${fill(b.show, n)}.` : describe(n.F, call, b.got, b.want);
      const tests = p.tests.map((t) => fill(t, n));
      const purpose = `${n.F}() ${p.purpose}. ${failure}`;
      const base = { src, at: b.at, good, call, got: b.got, want: b.want, tests };
      if (kind === 'line') {
        const lineText = (i) => `Line ${i + 1}: ${src[i].trim()}`;
        const others = r.sample(
          src.map((_, i) => i).filter((i) => i !== b.at && meaningful(src[i])),
          3,
        );
        const expected = lineText(b.at);
        return {
          format: 'debugging',
          topic: b.topic,
          prompt: `${purpose} Which line has the bug?`,
          code: src.join('\n'),
          expected,
          distractors: others.map(lineText),
          explanation: `${fill(b.why, n)} Fix line ${b.at + 1}: ${good.trim()}`,
          verify: bugProof({ ...base, cands: [good.trim()], expected }),
        };
      }
      const wrong = r.sample(
        b.wrong.map((w) => fill(w, n)),
        3,
      );
      const expected = good.trim();
      return {
        format: 'debugging',
        topic: b.topic,
        prompt: `${purpose} Which replacement for line ${b.at + 1} fixes it?`,
        code: src.join('\n'),
        expected,
        distractors: wrong,
        explanation: `${fill(b.why, n)} Line ${b.at + 1} should be: ${expected}`,
        verify: bugProof({ ...base, cands: [expected, ...wrong], expected }),
      };
    },
  });
}

// ------------------------------------------------------------- what happens
/** Runs the shown code and prints an error's name instead of a stack trace. */
const catching = (code) => ({
  language: 'javascript',
  code: `try {\n${code}\n} catch (e) {\n  console.log(e.name);\n}`,
});
const HAPPENS = 'What happens when this runs?';
const ERRORS = ['TypeError', 'ReferenceError', 'RangeError', 'SyntaxError'];
const errs = (expected, likely) => [...likely, ...ERRORS].filter((e) => e !== expected);

const FRUITS = ['apple', 'pear', 'plum', 'kiwi', 'mango', 'fig', 'lime', 'grape'];
const NAMES = ['Ada', 'Linus', 'Grace', 'Alan', 'Barbara', 'Dennis', 'Margaret', 'Ken'];
const OBJS = [
  ['user', 'address', 'city'],
  ['order', 'shipping', 'pin'],
  ['config', 'db', 'host'],
  ['post', 'author', 'name'],
  ['team', 'lead', 'email'],
];

function happens(o) {
  return T({
    ...o,
    make(r) {
      const v = o.make(r);
      return v && { prompt: HAPPENS, ...v, verify: catching(v.code) };
    },
  });
}

const happening = [
  happens({
    id: 'jsdbg-undefined-prop',
    difficulty: 'easy',
    topic: 'error-messages',
    max: 20,
    make(r) {
      const [obj, inner, leaf] = r.pick(OBJS);
      const name = r.pick(NAMES);
      const kind = r.pick(['deep', 'deep', 'one', 'optional', 'length']);
      const head = `const ${obj} = { name: ${jsStr(name)} };\n`;
      if (kind === 'deep') {
        return {
          code: `${head}console.log(${obj}.${inner}.${leaf});`,
          expected: 'TypeError',
          distractors: ['undefined', 'null', 'ReferenceError'],
          explanation: `${obj}.${inner} is undefined (there is no such property), and reading .${leaf} of undefined throws TypeError: Cannot read properties of undefined. Use ${obj}.${inner}?.${leaf} if it may be missing.`,
        };
      }
      if (kind === 'one') {
        return {
          code: `${head}console.log(${obj}.${inner});`,
          expected: 'undefined',
          distractors: ['TypeError', 'null', 'ReferenceError'],
          explanation: `Reading a property that doesn't exist is not an error in JavaScript: it is simply undefined. The error only comes when you go one level deeper.`,
        };
      }
      if (kind === 'optional') {
        return {
          code: `${head}console.log(${obj}.${inner}?.${leaf});`,
          expected: 'undefined',
          distractors: ['TypeError', 'null', `${obj}.${inner}.${leaf}`],
          explanation: `?. stops at undefined or null and gives undefined instead of throwing.`,
        };
      }
      return {
        code: `${head}console.log(${obj}.name.length);`,
        expected: String(name.length),
        distractors: ['TypeError', 'undefined', name.length + 1],
        explanation: `${obj}.name is the string '${name}', which has ${name.length} characters.`,
      };
    },
  }),
  happens({
    id: 'jsdbg-index-past-end',
    difficulty: 'easy',
    topic: 'off-by-one',
    max: 20,
    make(r) {
      const n = r.int(3, 5);
      const xs = r.distinctInts(n, 1, 60);
      const name = r.pick(['scores', 'marks', 'ids', 'ages']);
      const kind = r.pick(['len', 'len', 'neg', 'at', 'last']);
      const head = `const ${name} = [${xs.join(', ')}];\n`;
      if (kind === 'len') {
        return {
          code: `${head}console.log(${name}[${name}.length]);`,
          expected: 'undefined',
          distractors: [xs[n - 1], 'RangeError', 'TypeError'],
          explanation: `The valid indexes are 0 to ${n - 1}. Index ${n} is one past the end, and JavaScript gives undefined there instead of an error, so the bug travels on silently.`,
        };
      }
      if (kind === 'neg') {
        return {
          code: `${head}console.log(${name}[-1]);`,
          expected: 'undefined',
          distractors: [xs[n - 1], xs[0], 'RangeError'],
          explanation: `Unlike Python, [-1] does not count from the end: it looks up a property called "-1", which doesn't exist. Use .at(-1) for the last item.`,
        };
      }
      if (kind === 'at') {
        return {
          code: `${head}console.log(${name}.at(-1));`,
          expected: String(xs[n - 1]),
          distractors: ['undefined', xs[0], 'TypeError'],
          explanation: `.at() accepts negative indexes: at(-1) is the last item, ${xs[n - 1]}.`,
        };
      }
      return {
        code: `${head}console.log(${name}[${name}.length - 1]);`,
        expected: String(xs[n - 1]),
        distractors: ['undefined', xs[n - 2], xs[0]],
        explanation: `length - 1 = ${n - 1} is the last valid index, holding ${xs[n - 1]}.`,
      };
    },
  }),
  happens({
    id: 'jsdbg-typo-name',
    difficulty: 'easy',
    topic: 'error-messages',
    max: 16,
    make(r) {
      const [good, typo] = r.pick([
        ['total', 'totl'],
        ['count', 'cuont'],
        ['price', 'prcie'],
        ['score', 'socre'],
        ['index', 'idx'],
        ['result', 'reslt'],
      ]);
      const v = r.int(2, 30);
      const d = r.int(1, 9);
      const kind = r.pick(['typo', 'typo', 'typeof', 'right']);
      const head = `const ${good} = ${v};\n`;
      if (kind === 'typo') {
        return {
          code: `${head}console.log(${typo} + ${d});`,
          expected: 'ReferenceError',
          distractors: ['NaN', String(v + d), 'undefined'],
          explanation: `${typo} was never declared, so reading it throws ReferenceError: ${typo} is not defined. The message names the exact variable: compare it with what you declared.`,
        };
      }
      if (kind === 'typeof') {
        return {
          code: `${head}console.log(typeof ${typo});`,
          expected: 'undefined',
          distractors: ['ReferenceError', 'number', 'object'],
          explanation: `typeof is the one place an undeclared name doesn't throw: it gives "undefined". Handy for feature checks, but it hides typos.`,
        };
      }
      return {
        code: `${head}console.log(${good} + ${d});`,
        expected: String(v + d),
        distractors: ['ReferenceError', `${v}${d}`, 'NaN'],
        explanation: `${good} is declared and is a number, so this is plain addition: ${v} + ${d} = ${v + d}.`,
      };
    },
  }),
  happens({
    id: 'jsdbg-tdz',
    difficulty: 'medium',
    topic: 'scope',
    max: 16,
    make(r) {
      const name = r.pick(['limit', 'level', 'speed', 'rate', 'size']);
      const v = r.int(2, 40);
      const kind = r.pick(['let', 'let', 'const', 'var', 'fn']);
      if (kind === 'fn') {
        const f = r.pick(['double', 'twice', 'grow']);
        return {
          code: `console.log(${f}(${v}));\nfunction ${f}(n) {\n  return n * 2;\n}`,
          expected: String(v * 2),
          distractors: ['ReferenceError', 'TypeError', 'undefined'],
          explanation: `Function declarations are hoisted with their body, so ${f} can be called before the line that defines it.`,
        };
      }
      const code = `console.log(${name});\n${kind} ${name} = ${v};`;
      if (kind === 'var') {
        return {
          code,
          expected: 'undefined',
          distractors: ['ReferenceError', String(v), 'TypeError'],
          explanation: `var declarations are hoisted but their value isn't: the name exists from the start of the scope with the value undefined until the assignment runs.`,
        };
      }
      return {
        code,
        expected: 'ReferenceError',
        distractors: ['undefined', String(v), 'TypeError'],
        explanation: `${kind} names exist from the start of the block but can't be read before their declaration line (the "temporal dead zone"): ReferenceError: Cannot access '${name}' before initialization.`,
      };
    },
  }),
  happens({
    id: 'jsdbg-const',
    difficulty: 'easy',
    topic: 'error-messages',
    max: 16,
    make(r) {
      const v = r.int(1, 20);
      const w = r.int(21, 40);
      const kind = r.pick(['reassign', 'reassign', 'push', 'prop']);
      if (kind === 'reassign') {
        const name = r.pick(['limit', 'max', 'total', 'lives']);
        return {
          code: `const ${name} = ${v};\n${name} = ${w};\nconsole.log(${name});`,
          expected: 'TypeError',
          distractors: [String(w), String(v), 'SyntaxError'],
          explanation: `A const binding can't be reassigned: TypeError: Assignment to constant variable. Use let for a value that changes.`,
        };
      }
      if (kind === 'push') {
        const n = r.int(1, 3);
        const xs = Array.from({ length: n }, (_, i) => v + i);
        return {
          code: `const xs = [${xs.join(', ')}];\nxs.push(${w});\nconsole.log(xs.length);`,
          expected: String(n + 1),
          distractors: ['TypeError', String(n), 'undefined'],
          explanation: `const stops reassigning the name, not changing the array it points to. push works, so the length is ${n + 1}.`,
        };
      }
      return {
        code: `const box = { size: ${v} };\nbox.size = ${w};\nconsole.log(box.size);`,
        expected: String(w),
        distractors: ['TypeError', String(v), 'undefined'],
        explanation: `The object itself is still changeable; only the name box can't point anywhere else. Object.freeze() would make it read-only.`,
      };
    },
  }),
  happens({
    id: 'jsdbg-not-a-function',
    difficulty: 'easy',
    topic: 'error-messages',
    max: 20,
    make(r) {
      const word = r.pick(['debug', 'react', 'node', 'error', 'stack', 'array', 'scope']);
      const kind = r.pick(['case', 'case', 'length-typo', 'push-string', 'right', 'length-call']);
      const head = `const word = ${jsStr(word)};\n`;
      if (kind === 'case') {
        return {
          code: `${head}console.log(word.toUppercase());`,
          expected: 'TypeError',
          distractors: [word.toUpperCase(), 'undefined', 'ReferenceError'],
          explanation: `The method is toUpperCase, with a capital C. word.toUppercase is undefined, and calling undefined throws TypeError: word.toUppercase is not a function.`,
        };
      }
      if (kind === 'length-typo') {
        return {
          code: `${head}console.log(word.lenght);`,
          expected: 'undefined',
          distractors: [String(word.length), 'TypeError', 'ReferenceError'],
          explanation: `A misspelt property is just a missing property: undefined, with no error. Typos in property names are some of the quietest bugs.`,
        };
      }
      if (kind === 'push-string') {
        return {
          code: `${head}word.push('!');\nconsole.log(word);`,
          expected: 'TypeError',
          distractors: [`${word}!`, word, 'undefined'],
          explanation: `push is an array method; strings don't have it, so word.push is undefined and calling it throws TypeError. Strings are joined with + or concat.`,
        };
      }
      if (kind === 'length-call') {
        return {
          code: `${head}console.log(word.length());`,
          expected: 'TypeError',
          distractors: [String(word.length), 'undefined', 'SyntaxError'],
          explanation: `length is a number, not a method. Calling a number throws TypeError: word.length is not a function.`,
        };
      }
      return {
        code: `${head}console.log(word.toUpperCase());`,
        expected: word.toUpperCase(),
        distractors: ['TypeError', word, 'undefined'],
        explanation: `toUpperCase() returns a new upper-case string.`,
      };
    },
  }),
  happens({
    id: 'jsdbg-range',
    difficulty: 'medium',
    topic: 'exceptions',
    max: 14,
    make(r) {
      const n = r.int(2, 6);
      const s = r.pick(['ab', 'xo', 'na', 'hey']);
      const kind = r.pick(['repeat-neg', 'repeat', 'array-neg', 'fixed']);
      if (kind === 'repeat-neg') {
        return {
          code: `console.log(${jsStr(s)}.repeat(-${n}));`,
          expected: 'RangeError',
          distractors: ["''", 'TypeError', s],
          explanation: `repeat() needs a count of 0 or more. A negative count throws RangeError: Invalid count value.`,
        };
      }
      if (kind === 'repeat') {
        return {
          code: `console.log(${jsStr(s)}.repeat(${n}));`,
          expected: s.repeat(n),
          distractors: ['RangeError', s.repeat(n - 1), `${s} `.repeat(n).trim()],
          explanation: `repeat(${n}) joins ${n} copies with nothing between them.`,
        };
      }
      if (kind === 'array-neg') {
        return {
          code: `const slots = new Array(-${n});\nconsole.log(slots.length);`,
          expected: 'RangeError',
          distractors: ['0', String(n), 'TypeError'],
          explanation: `An array length must be a whole number from 0 up. new Array(-${n}) throws RangeError: Invalid array length.`,
        };
      }
      const x = r.int(10, 99) + 0.5;
      return {
        code: `console.log((${x}).toFixed(101));`,
        expected: 'RangeError',
        distractors: [String(x), 'TypeError', `${x}0`],
        explanation: `toFixed() accepts 0 to 100 digits. 101 throws RangeError: toFixed() digits argument must be between 0 and 100.`,
      };
    },
  }),
  happens({
    id: 'jsdbg-json',
    difficulty: 'medium',
    topic: 'exceptions',
    max: 16,
    make(r) {
      const key = r.pick(['id', 'age', 'score', 'level']);
      const v = r.int(1, 99);
      const kind = r.pick(['single-quotes', 'trailing-comma', 'empty', 'good', 'undefined-value']);
      if (kind === 'single-quotes') {
        return {
          code: `const data = JSON.parse("{'${key}': ${v}}");\nconsole.log(data.${key});`,
          expected: 'SyntaxError',
          distractors: [String(v), 'undefined', 'TypeError'],
          explanation: `JSON is stricter than JavaScript: keys and strings need double quotes. Single quotes make JSON.parse throw SyntaxError.`,
        };
      }
      if (kind === 'trailing-comma') {
        return {
          code: `const data = JSON.parse('{"${key}": ${v},}');\nconsole.log(data.${key});`,
          expected: 'SyntaxError',
          distractors: [String(v), 'undefined', 'TypeError'],
          explanation: `JSON doesn't allow a trailing comma, even though JavaScript objects do. JSON.parse throws SyntaxError.`,
        };
      }
      if (kind === 'empty') {
        return {
          code: `const data = JSON.parse('');\nconsole.log(data);`,
          expected: 'SyntaxError',
          distractors: ['undefined', 'null', "''"],
          explanation: `An empty string is not valid JSON (an empty response body is a classic cause). JSON.parse throws SyntaxError: Unexpected end of JSON input.`,
        };
      }
      if (kind === 'undefined-value') {
        return {
          code: `console.log(JSON.stringify({ ${key}: undefined, ok: true }));`,
          expected: '{"ok":true}',
          distractors: [`{"${key}":undefined,"ok":true}`, `{"${key}":null,"ok":true}`, 'TypeError'],
          explanation: `JSON has no undefined, so stringify silently drops properties whose value is undefined. A missing field after a round trip often starts here.`,
        };
      }
      return {
        code: `const data = JSON.parse('{"${key}": ${v}}');\nconsole.log(data.${key} + 1);`,
        expected: String(v + 1),
        distractors: ['SyntaxError', `${v}1`, 'NaN'],
        explanation: `This is valid JSON and the number stays a number: ${v} + 1 = ${v + 1}.`,
      };
    },
  }),
  happens({
    id: 'jsdbg-stack-overflow',
    difficulty: 'medium',
    topic: 'recursion',
    max: 12,
    make(r) {
      const f = r.pick(['countdown', 'walk', 'depth', 'sumDown']);
      const n = r.int(3, 9);
      const kind = r.pick(['no-base', 'wrong-way', 'good']);
      const step = kind === 'wrong-way' ? `${f}(n + 1)` : `${f}(n - 1)`;
      const base = kind === 'no-base' ? '' : '  if (n === 0) return 0;\n';
      const code = `function ${f}(n) {\n${base}  return 1 + ${step};\n}\nconsole.log(${f}(${n}));`;
      if (kind === 'good') {
        return {
          code,
          expected: String(n),
          distractors: ['RangeError', String(n + 1), '0'],
          explanation: `Each call adds 1 and moves one step towards the base case, so ${f}(${n}) is ${n}.`,
        };
      }
      return {
        code,
        expected: 'RangeError',
        distractors: ['0', String(n), 'TypeError'],
        explanation:
          kind === 'no-base'
            ? `There is no base case, so the calls never stop until the call stack runs out: RangeError: Maximum call stack size exceeded.`
            : `The base case is n === 0, but n + 1 moves away from it, so it is never reached: RangeError: Maximum call stack size exceeded.`,
      };
    },
  }),
];

// --------------------------------------------------- what does the bug print
const printing = [
  T({
    id: 'jsdbg-plus-string',
    difficulty: 'easy',
    topic: 'type-errors',
    max: 24,
    make(r) {
      const a = r.int(2, 9);
      const b = r.int(2, 9);
      const c = r.int(1, 3);
      const kind = r.pick(['plus', 'minus', 'times', 'unary', 'chain']);
      if (kind === 'plus') {
        return {
          prompt: `qty comes from a form field. What does this print?`,
          code: `const qty = '${a}';\nconsole.log(qty + ${b});`,
          expected: `${a}${b}`,
          distractors: [a + b, 'NaN', 'TypeError'],
          explanation: `Form values are strings, and + with a string joins text: '${a}' + ${b} is '${a}${b}'. Convert first: Number(qty) + ${b}.`,
        };
      }
      if (kind === 'minus') {
        return {
          code: `const qty = '${a}';\nconsole.log(qty - ${b});`,
          expected: String(a - b),
          distractors: [`${a}${b}`, 'NaN', `${a}-${b}`],
          explanation: `- only works on numbers, so the string '${a}' is converted: ${a} - ${b} = ${a - b}. Only + prefers text.`,
        };
      }
      if (kind === 'times') {
        return {
          code: `console.log('${a}' * '${b}');`,
          expected: String(a * b),
          distractors: [`${a}${b}`, 'NaN', `${a}${a}`],
          explanation: `* converts both strings to numbers: ${a} * ${b} = ${a * b}.`,
        };
      }
      if (kind === 'unary') {
        return {
          code: `const qty = '${a}';\nconsole.log(+qty + ${b});`,
          expected: String(a + b),
          distractors: [`${a}${b}`, 'NaN', `+${a}${b}`],
          explanation: `Unary + turns '${a}' into the number ${a} before the addition, so this is ${a} + ${b} = ${a + b}.`,
        };
      }
      return {
        code: `console.log('${a}' + ${b} - ${c});`,
        expected: String(Number(`${a}${b}`) - c),
        distractors: [a + b - c, `${a}${b - c}`, 'NaN'],
        explanation: `Left to right: '${a}' + ${b} is the string '${a}${b}', then - converts it back to a number: ${a}${b} - ${c} = ${Number(`${a}${b}`) - c}.`,
      };
    },
  }),
  T({
    id: 'jsdbg-sort-default',
    difficulty: 'easy',
    topic: 'logic-errors',
    max: 20,
    make(r) {
      const xs = r.shuffle([r.int(2, 9), r.int(10, 19), r.int(20, 99), r.int(100, 300)]);
      const numeric = r.bool(0.3);
      const sorted = numeric ? [...xs].sort((a, b) => a - b) : [...xs].sort();
      const other = numeric ? [...xs].sort() : [...xs].sort((a, b) => a - b);
      if (sorted.join() === other.join()) return null;
      return {
        code: `const marks = [${xs.join(', ')}];\nmarks.sort(${numeric ? '(a, b) => a - b' : ''});\nconsole.log(marks.join(' '));`,
        expected: sorted.join(' '),
        distractors: [other.join(' '), [...other].reverse().join(' '), xs.join(' ')],
        explanation: numeric
          ? 'With a compare function, (a, b) => a - b, the numbers sort by value.'
          : 'With no compare function, sort() compares as strings, character by character, so "100" comes before "9". Pass (a, b) => a - b for numbers.',
      };
    },
  }),
  T({
    id: 'jsdbg-string-immutable',
    difficulty: 'easy',
    topic: 'string-bugs',
    max: 20,
    make(r) {
      const [w, x] = r.pick([
        ['cat', 'b'],
        ['dog', 'f'],
        ['rest', 'b'],
        ['mint', 'h'],
        ['sand', 'h'],
        ['bug', 'm'],
      ]);
      const kind = r.pick(['index', 'upper', 'replace', 'replace-first']);
      if (kind === 'index') {
        return {
          code: `let word = '${w}';\nword[0] = '${x}';\nconsole.log(word);`,
          expected: w,
          distractors: [x + w.slice(1), 'TypeError', x],
          explanation: `Strings can't be changed in place; assigning to word[0] is silently ignored. Make a new string: '${x}' + word.slice(1).`,
        };
      }
      if (kind === 'upper') {
        return {
          code: `let word = '${w}';\nword.toUpperCase();\nconsole.log(word);`,
          expected: w,
          distractors: [w.toUpperCase(), 'undefined', w[0].toUpperCase() + w.slice(1)],
          explanation: `toUpperCase() returns a new string and leaves word alone. The result was thrown away: word = word.toUpperCase().`,
        };
      }
      if (kind === 'replace') {
        return {
          code: `let word = '${w}';\nword = word.replace('${w[0]}', '${x}');\nconsole.log(word);`,
          expected: x + w.slice(1),
          distractors: [w, x, `${x}${w}`],
          explanation: `replace() returns a new string, and this time it is assigned back, so word becomes '${x + w.slice(1)}'.`,
        };
      }
      const s = r.pick(['a-b-c', 'x-y-z', '1-2-3', 'up-to-date']);
      return {
        code: `console.log('${s}'.replace('-', '+'));`,
        expected: s.replace('-', '+'),
        distractors: [s.replaceAll('-', '+'), s, s.split('-').join('')],
        explanation: `With a string pattern, replace() changes only the first match. Use replaceAll('-', '+') (or a /-/g regex) for all of them.`,
      };
    },
  }),
  T({
    id: 'jsdbg-assign-in-if',
    difficulty: 'easy',
    topic: 'logic-errors',
    max: 16,
    make(r) {
      const v = r.int(0, 9);
      const w = r.int(1, 9);
      if (v === w) return null;
      const kind = r.pick(['assign', 'assign', 'strict', 'zero']);
      if (kind === 'zero') {
        return {
          code: `let n = ${w};\nif (n = 0) {\n  console.log('zero');\n} else {\n  console.log('n is', n);\n}`,
          expected: 'n is 0',
          distractors: ['zero', `n is ${w}`, 'SyntaxError'],
          explanation: `n = 0 assigns 0 to n and the condition is 0, which is falsy, so the else branch runs, and n is now 0. Comparing needs ===.`,
        };
      }
      const cond = kind === 'assign' ? `n = ${w}` : `n === ${w}`;
      const out = kind === 'assign' ? `match ${w}` : `no match ${v}`;
      return {
        code: `let n = ${v};\nif (${cond}) {\n  console.log('match', n);\n} else {\n  console.log('no match', n);\n}`,
        expected: out,
        distractors: kind === 'assign' ? [`no match ${v}`, `match ${v}`, `no match ${w}`] : [`match ${w}`, `match ${v}`, `no match ${w}`],
        explanation:
          kind === 'assign'
            ? `A single = assigns: n becomes ${w}, and the condition is ${w}, which is truthy. So it always "matches", and n has changed. Use ===.`
            : `=== compares without changing n: ${v} is not ${w}.`,
      };
    },
  }),
  T({
    id: 'jsdbg-loop-bounds',
    difficulty: 'easy',
    topic: 'off-by-one',
    max: 20,
    make(r) {
      const a = r.int(0, 3);
      const b = a + r.int(3, 7);
      const kind = r.pick(['lt', 'le', 'last']);
      if (kind === 'last') {
        return {
          code: `let last;\nfor (let i = ${a}; i < ${b}; i++) {\n  last = i;\n}\nconsole.log(last);`,
          expected: String(b - 1),
          distractors: [b, b - 2, a],
          explanation: `i < ${b} stops before ${b}, so the last value the body sees is ${b - 1}.`,
        };
      }
      const op = kind === 'lt' ? '<' : '<=';
      const count = kind === 'lt' ? b - a : b - a + 1;
      return {
        prompt: `How many times does this loop run?`,
        code: `let count = 0;\nfor (let i = ${a}; i ${op} ${b}; i++) {\n  count++;\n}\nconsole.log(count);`,
        expected: String(count),
        distractors: [count + 1, count - 1, b],
        explanation:
          kind === 'lt'
            ? `From ${a} up to but not including ${b}: ${b} - ${a} = ${count} times.`
            : `<= includes ${b}, so it runs ${b} - ${a} + 1 = ${count} times. Off-by-one bugs live in exactly this choice.`,
      };
    },
  }),
  T({
    id: 'jsdbg-equality',
    difficulty: 'medium',
    topic: 'type-errors',
    max: 18,
    make(r) {
      const n = r.int(1, 9);
      const cases = [
        [`'${n}' == ${n}`, 'true', `== converts the string to a number first, so '${n}' == ${n} is true.`],
        [`'${n}' === ${n}`, 'false', `=== never converts: a string is never equal to a number.`],
        ['null == undefined', 'true', 'null and undefined are loosely equal to each other (and to nothing else).'],
        ['null === undefined', 'false', 'They are different types, so === says false.'],
        ['NaN === NaN', 'false', 'NaN is not equal to anything, itself included. Use Number.isNaN(x).'],
        [`0 == ''`, 'true', `== converts '' to the number 0, so they are loosely equal. A classic reason to use ===.`],
        [`[${n}] == ${n}`, 'true', `The array becomes the string '${n}', then the number ${n}.`],
        ['[] === []', 'false', 'Two array literals are two different objects; === compares references, not contents.'],
      ];
      const [expr, out, why] = r.pick(cases);
      return {
        code: `console.log(${expr});`,
        expected: out,
        distractors: [out === 'true' ? 'false' : 'true', 'TypeError', 'undefined'],
        explanation: why,
      };
    },
  }),
  T({
    id: 'jsdbg-number-parse',
    difficulty: 'medium',
    topic: 'type-errors',
    max: 18,
    make(r) {
      const n = r.int(2, 99);
      const unit = r.pick(['px', 'kg', 'cm', 'rs']);
      const kind = r.pick(['Number', 'parseInt', 'parseFloat', 'empty', 'space']);
      if (kind === 'Number') {
        return { code: `console.log(Number('${n}${unit}'));`, expected: 'NaN', distractors: [String(n), '0', 'TypeError'], explanation: `Number() needs the whole string to be a number; '${n}${unit}' isn't, so it is NaN.` };
      }
      if (kind === 'parseInt') {
        return { code: `console.log(parseInt('${n}${unit}'));`, expected: String(n), distractors: ['NaN', '0', `${n}${unit}`], explanation: `parseInt reads digits from the start and stops at the first non-digit, so it gives ${n}.` };
      }
      if (kind === 'parseFloat') {
        const x = `${n}.5`;
        return { code: `console.log(parseInt('${x}${unit}'));`, expected: String(n), distractors: [x, 'NaN', String(n + 1)], explanation: `parseInt stops at the dot, so the decimal part is lost: ${n}. parseFloat would give ${x}.` };
      }
      if (kind === 'empty') {
        return { code: `console.log(Number(''));`, expected: '0', distractors: ['NaN', 'undefined', "''"], explanation: `An empty string converts to 0, not NaN, so an empty form field can quietly become a real 0.` };
      }
      return { code: `console.log(Number(' ${n} '));`, expected: String(n), distractors: ['NaN', '0', `' ${n} '`], explanation: `Number() ignores spaces at the ends, so ' ${n} ' is ${n}.` };
    },
  }),
  T({
    id: 'jsdbg-reference-copy',
    difficulty: 'medium',
    topic: 'mutation',
    max: 20,
    make(r) {
      const xs = r.distinctInts(r.int(2, 3), 1, 20);
      const v = r.int(21, 40);
      const kind = r.pick(['alias', 'spread', 'shallow', 'slice']);
      if (kind !== 'shallow') {
        const copy = { alias: 'a', spread: '[...a]', slice: 'a.slice()' }[kind];
        const shared = kind === 'alias';
        return {
          code: `const a = [${xs.join(', ')}];\nconst b = ${copy};\nb.push(${v});\nconsole.log(a.length);`,
          expected: String(shared ? xs.length + 1 : xs.length),
          distractors: [shared ? xs.length : xs.length + 1, 'undefined', xs.length + 2],
          explanation: shared
            ? 'b = a copies the reference: both names point to one array, so pushing through b changes a too.'
            : `${copy} makes a new array, so pushing to b leaves a with ${xs.length} items.`,
        };
      }
      const name = r.pick(NAMES);
      const other = r.pick(NAMES.filter((x) => x !== name));
      return {
        code: `const a = { name: '${name}', tags: ['new'] };\nconst b = { ...a };\nb.name = '${other}';\nb.tags.push('copied');\nconsole.log(a.name, a.tags.length);`,
        expected: `${name} 2`,
        distractors: [`${name} 1`, `${other} 2`, `${other} 1`],
        explanation: `Spread makes a shallow copy: name is copied, but tags is the same array in both. structuredClone(a) copies nested objects too.`,
      };
    },
  }),
  T({
    id: 'jsdbg-typeof',
    difficulty: 'medium',
    topic: 'type-errors',
    max: 7,
    make(r) {
      const cases = [
        ['typeof null', 'object', 'A famous historical quirk: typeof null is "object". Check for null with === null.'],
        ['typeof []', 'object', 'Arrays are objects to typeof. Use Array.isArray() to tell them apart.'],
        ['Array.isArray([])', 'true', 'Array.isArray is the reliable array check.'],
        ['typeof NaN', 'number', 'NaN ("not a number") is, confusingly, a number value.'],
        ['typeof undefined', 'undefined', 'undefined has its own type.'],
        ['typeof function () {}', 'function', 'Functions are objects, but typeof reports them as "function".'],
        ["typeof '5'", 'string', 'Quotes make it a string, whatever it looks like.'],
      ];
      const [expr, out, why] = r.pick(cases);
      return {
        code: `console.log(${expr});`,
        expected: out,
        distractors: ['object', 'null', 'array', 'number', 'undefined', 'true', 'false'].filter((x) => x !== out),
        explanation: why,
      };
    },
  }),
  T({
    id: 'jsdbg-closure-counter',
    difficulty: 'medium',
    topic: 'scope',
    max: 14,
    make(r) {
      const a = r.int(2, 4);
      const b = r.int(1, 3);
      const shared = r.bool();
      const calls = `${'x();\n'.repeat(a)}${'y();\n'.repeat(b)}`;
      const code = shared
        ? `let count = 0;\nfunction makeCounter() {\n  return () => ++count;\n}\nconst x = makeCounter();\nconst y = makeCounter();\n${calls}console.log(x(), y());`
        : `function makeCounter() {\n  let count = 0;\n  return () => ++count;\n}\nconst x = makeCounter();\nconst y = makeCounter();\n${calls}console.log(x(), y());`;
      const out = shared ? `${a + b + 1} ${a + b + 2}` : `${a + 1} ${b + 1}`;
      const alt = shared ? `${a + 1} ${b + 1}` : `${a + b + 1} ${a + b + 2}`;
      return {
        code,
        expected: out,
        distractors: [alt, `${a} ${b}`, `1 1`],
        explanation: shared
          ? 'count lives outside makeCounter, so both counters share it: every call from either adds to the same number.'
          : 'Each call to makeCounter creates its own count, captured by its own arrow function, so x and y count separately.',
      };
    },
  }),
  T({
    id: 'jsdbg-event-loop-order',
    difficulty: 'medium',
    topic: 'async-bugs',
    multiline: true,
    max: 16,
    make(r) {
      const [a, b, c, d] = r.sample(['A', 'B', 'C', 'D', 'E', 'F'], 4);
      const kind = r.pick(['classic', 'two-then', 'timeout-first']);
      if (kind === 'classic') {
        return {
          code: `console.log('${a}');\nsetTimeout(() => console.log('${b}'), 0);\nPromise.resolve().then(() => console.log('${c}'));\nconsole.log('${d}');`,
          expected: `${a} ${d} ${c} ${b}`,
          distractors: [`${a} ${b} ${c} ${d}`, `${a} ${d} ${b} ${c}`, `${a} ${c} ${d} ${b}`],
          explanation: 'Plain code runs first, then promise callbacks (microtasks), and only then timers, even with a 0 ms delay.',
        };
      }
      if (kind === 'two-then') {
        return {
          code: `setTimeout(() => console.log('${a}'), 0);\nPromise.resolve().then(() => console.log('${b}')).then(() => console.log('${c}'));\nconsole.log('${d}');`,
          expected: `${d} ${b} ${c} ${a}`,
          distractors: [`${d} ${a} ${b} ${c}`, `${a} ${b} ${c} ${d}`, `${d} ${b} ${a} ${c}`],
          explanation: 'Synchronous code first; then the whole chain of promise callbacks drains before the timer gets a turn.',
        };
      }
      return {
        code: `setTimeout(() => console.log('${a}'), 0);\nconsole.log('${b}');\nsetTimeout(() => console.log('${c}'), 0);\nconsole.log('${d}');`,
        expected: `${b} ${d} ${a} ${c}`,
        distractors: [`${a} ${b} ${c} ${d}`, `${b} ${d} ${c} ${a}`, `${b} ${a} ${d} ${c}`],
        explanation: 'Timers wait until the current code finishes, then run in the order they were scheduled.',
      };
    },
  }),
  T({
    id: 'jsdbg-var-timeout',
    difficulty: 'hard',
    topic: 'async-bugs',
    multiline: true,
    max: 6,
    make(r) {
      const n = r.int(2, 4);
      const kind = r.pick(['var', 'var', 'let']);
      const seq = Array.from({ length: n }, (_, i) => i).join(' ');
      const same = Array.from({ length: n }, () => n).join(' ');
      return {
        code: `for (${kind} i = 0; i < ${n}; i++) {\n  setTimeout(() => console.log(i), 0);\n}`,
        expected: kind === 'var' ? same : seq,
        distractors: kind === 'var' ? [seq, Array.from({ length: n }, () => n - 1).join(' '), 'undefined'] : [same, Array.from({ length: n }, (_, i) => i + 1).join(' '), 'undefined'],
        explanation:
          kind === 'var'
            ? `The callbacks run after the loop has finished, and var gives one shared i, which is ${n} by then. With let, each pass gets its own i.`
            : 'let creates a fresh i for every pass, so each callback remembers its own value even though it runs after the loop.',
      };
    },
  }),
  T({
    id: 'jsdbg-missing-await',
    difficulty: 'hard',
    topic: 'async-bugs',
    max: 14,
    make(r) {
      const f = r.pick(['getScore', 'fetchCount', 'loadLevel', 'readTotal']);
      const v = r.int(2, 50);
      const d = r.int(1, 9);
      const kind = r.pick(['concat', 'typeof', 'awaited', 'then']);
      const head = `async function ${f}() {\n  return ${v};\n}\n`;
      if (kind === 'concat') {
        return {
          code: `${head}const s = ${f}();\nconsole.log(s + ${d});`,
          expected: `[object Promise]${d}`,
          distractors: [String(v + d), `${v}${d}`, 'NaN'],
          explanation: `An async function always returns a Promise. Without await, s is the Promise itself, and + turns it into the text "[object Promise]".`,
        };
      }
      if (kind === 'typeof') {
        return {
          code: `${head}const s = ${f}();\nconsole.log(typeof s);`,
          expected: 'object',
          distractors: ['number', 'promise', 'undefined'],
          explanation: `s is a Promise object, not the number: typeof gives "object". The value is only available after await (or in .then).`,
        };
      }
      if (kind === 'then') {
        return {
          code: `${head}${f}().then((s) => console.log(s + ${d}));`,
          expected: String(v + d),
          distractors: [`[object Promise]${d}`, `${v}${d}`, 'undefined'],
          explanation: `.then receives the resolved value, ${v}, so this adds numbers: ${v + d}.`,
        };
      }
      return {
        code: `${head}async function main() {\n  const s = await ${f}();\n  console.log(s + ${d});\n}\nmain();`,
        expected: String(v + d),
        distractors: [`[object Promise]${d}`, `${v}${d}`, 'NaN'],
        explanation: `await unwraps the Promise, so s is the number ${v}.`,
      };
    },
  }),
  T({
    id: 'jsdbg-foreach-async',
    difficulty: 'hard',
    topic: 'async-bugs',
    multiline: true,
    max: 10,
    make(r) {
      const xs = r.distinctInts(r.int(2, 4), 1, 9);
      const sum = xs.reduce((a, b) => a + b, 0);
      const fixed = r.bool(0.35);
      const loop = fixed
        ? `  for (const x of [${xs.join(', ')}]) {\n    total += await Promise.resolve(x);\n  }`
        : `  [${xs.join(', ')}].forEach(async (x) => {\n    total += await Promise.resolve(x);\n  });`;
      const last = xs[xs.length - 1];
      return {
        code: `let total = 0;\nasync function main() {\n${loop}\n  console.log('total', total);\n}\nmain().then(() => console.log('later', total));`,
        expected: fixed ? `total ${sum} later ${sum}` : `total 0 later ${last}`,
        distractors: fixed ? [`total 0 later ${sum}`, `total 0 later ${last}`, 'total 0 later 0'] : [`total 0 later ${sum}`, `total ${sum} later ${sum}`, 'total 0 later 0'],
        explanation: fixed
          ? 'for...of with await finishes each step before the next, so every += reads the total left by the step before, and the sum is complete when it prints.'
          : `Two bugs. forEach doesn't wait for async callbacks, so 'total' prints 0. And total += await x reads total (still 0) before waiting, so every callback writes 0 + x and the last one wins: ${last}. A lost update. Use for...of with await, or add up the results of Promise.all.`,
      };
    },
  }),
  T({
    id: 'jsdbg-this-lost',
    difficulty: 'hard',
    topic: 'scope',
    max: 12,
    make(r) {
      const [obj, prop] = r.pick([
        ['timer', 'seconds'],
        ['cart', 'items'],
        ['player', 'lives'],
        ['account', 'balance'],
      ]);
      const v = r.int(2, 60);
      const kind = r.pick(['detached', 'detached', 'bound', 'method', 'arrow-method']);
      const head = `const ${obj} = {\n  ${prop}: ${v},\n  get() {\n    return this === ${obj} ? this.${prop} : 'lost';\n  },\n};\n`;
      if (kind === 'detached') {
        return {
          code: `${head}const read = ${obj}.get;\nconsole.log(read());`,
          expected: 'lost',
          distractors: [String(v), 'undefined', 'TypeError'],
          explanation: `Copying the method into a variable drops the object: called as read(), this is not ${obj} any more. The same happens when you pass ${obj}.get as a callback.`,
        };
      }
      if (kind === 'bound') {
        return {
          code: `${head}const read = ${obj}.get.bind(${obj});\nconsole.log(read());`,
          expected: String(v),
          distractors: ['lost', 'undefined', 'TypeError'],
          explanation: `bind(${obj}) fixes this to ${obj} for every later call.`,
        };
      }
      if (kind === 'arrow-method') {
        return {
          code: `${head}const read = () => ${obj}.get();\nconsole.log(read());`,
          expected: String(v),
          distractors: ['lost', 'undefined', 'TypeError'],
          explanation: `The arrow function calls get as a method of ${obj}, so this is ${obj}.`,
        };
      }
      return {
        code: `${head}console.log(${obj}.get());`,
        expected: String(v),
        distractors: ['lost', 'undefined', 'TypeError'],
        explanation: `Called as ${obj}.get(), this is the object before the dot.`,
      };
    },
  }),
  T({
    id: 'jsdbg-map-parseint',
    difficulty: 'hard',
    topic: 'type-errors',
    max: 10,
    make(r) {
      const n = r.int(3, 4);
      const vals = Array.from({ length: n }, () => String(r.int(1, 12)));
      const out = vals.map((s, i) => parseInt(s, i));
      const fixed = r.bool(0.3);
      const allNaN = vals.map(() => 'NaN').join(' ');
      const firstOnly = [vals[0], ...vals.slice(1).map(() => 'NaN')].join(' ');
      return {
        code: `const parts = [${vals.map(jsStr).join(', ')}];\nconsole.log(parts.map(${fixed ? 'Number' : 'parseInt'}).join(' '));`,
        expected: fixed ? vals.join(' ') : out.join(' '),
        distractors: fixed ? [out.join(' '), allNaN, firstOnly] : [vals.join(' '), allNaN, firstOnly, `${vals[0]} NaN`],
        explanation: fixed
          ? 'Number takes only the value, so each string converts cleanly.'
          : 'map calls parseInt(value, index), and the index becomes the radix: radix 0 means 10, radix 1 is invalid (NaN), and radix 2 only accepts the digits 0 and 1. Use map(Number) or map((s) => parseInt(s, 10)).',
      };
    },
  }),
  T({
    id: 'jsdbg-float',
    difficulty: 'hard',
    topic: 'floats',
    max: 5,
    make(r) {
      const kind = r.pick(['sum-eq', 'sum-print', 'fixed', 'epsilon', 'safe-int']);
      if (kind === 'sum-eq') {
        return {
          code: `let x = 0;\nfor (let i = 0; i < 10; i++) {\n  x += 0.1;\n}\nconsole.log(x === 1);`,
          expected: 'false',
          distractors: ['true', 'NaN', 'undefined'],
          explanation: '0.1 is stored as a tiny bit off, and ten of those add up to 0.9999999999999999, not 1. Never compare floats with ===.',
        };
      }
      if (kind === 'sum-print') {
        return {
          code: `console.log(0.1 + 0.2);`,
          expected: '0.30000000000000004',
          distractors: ['0.3', '0.30', '0.2999999999999999'],
          explanation: 'Neither 0.1 nor 0.2 has an exact binary form, and their rounding errors add up to a visible 4 at the end.',
        };
      }
      if (kind === 'fixed') {
        return {
          code: `console.log((0.1 + 0.2).toFixed(2));`,
          expected: '0.30',
          distractors: ['0.3', '0.30000000000000004', '0.31'],
          explanation: 'toFixed(2) rounds to 2 decimals for display and returns a string: "0.30".',
        };
      }
      if (kind === 'epsilon') {
        return {
          code: `const a = 0.1 + 0.2;\nconsole.log(Math.abs(a - 0.3) < Number.EPSILON);`,
          expected: 'true',
          distractors: ['false', 'NaN', '0.30000000000000004'],
          explanation: 'Comparing with a small tolerance is the right way to test floats for "equal".',
        };
      }
      return {
        code: `console.log(2 ** 53 + 1 === 2 ** 53);`,
        expected: 'true',
        distractors: ['false', 'NaN', 'RangeError'],
        explanation: 'Above Number.MAX_SAFE_INTEGER (2^53 - 1) not every whole number fits, so adding 1 rounds back to the same value. Use BigInt for big IDs.',
      };
    },
  }),
  T({
    id: 'jsdbg-array-gotchas',
    difficulty: 'hard',
    topic: 'edge-cases',
    max: 14,
    make(r) {
      const xs = r.distinctInts(3, 1, 9);
      const cases = [
        [`const xs = [${xs.join(', ')}];\ndelete xs[0];\nconsole.log(xs.length);`, '3', ['2', 'undefined', 'TypeError'], 'delete leaves a hole; the length stays 3. Use splice(0, 1) to really remove.'],
        [`const xs = [${xs.join(', ')}];\nxs.length = 1;\nconsole.log(xs.join(','));`, String(xs[0]), [xs.join(','), xs.slice(1).join(','), 'TypeError'], 'Setting length shorter cuts the array: everything from index 1 is gone.'],
        ['console.log([NaN].indexOf(NaN));', '-1', ['0', 'true', 'NaN'], 'indexOf uses ===, and NaN === NaN is false, so it is never found.'],
        ['console.log([NaN].includes(NaN));', 'true', ['false', '-1', '0'], 'includes treats NaN as equal to NaN (SameValueZero), unlike indexOf.'],
        [`const m = {};\nm[1] = 'a';\nm['1'] = 'b';\nconsole.log(Object.keys(m).length);`, '1', ['2', '0', 'undefined'], 'Object keys are strings, so 1 and "1" are the same key: the second write replaces the first. A Map keeps them apart.'],
        [`const xs = [${xs.join(', ')}];\nconsole.log(xs.indexOf(${xs[0]}) ? 'found' : 'missing');`, 'missing', ['found', 'TypeError', '0'], 'The item is at index 0, and 0 is falsy, so it reports "missing". Compare with !== -1, or use includes().'],
        [`const xs = [${xs.join(', ')}];\nconsole.log(xs.indexOf(${xs[0] + 10}) ? 'found' : 'missing');`, 'found', ['missing', 'TypeError', '-1'], 'The item is missing, so indexOf gives -1, and -1 is truthy: it reports "found". Compare with !== -1, or use includes().'],
      ];
      const [code, out, wrong, why] = r.pick(cases);
      return { code, expected: out, distractors: wrong, explanation: why };
    },
  }),
  T({
    id: 'jsdbg-finally',
    difficulty: 'hard',
    topic: 'exceptions',
    multiline: true,
    max: 12,
    make(r) {
      const [a, b] = r.sample(['start', 'step', 'next', 'done', 'oops', 'load'], 2);
      const kind = r.pick(['finally-return', 'order', 'rethrow']);
      if (kind === 'finally-return') {
        const v = r.int(1, 9);
        const w = r.int(10, 19);
        return {
          code: `function pick() {\n  try {\n    return ${v};\n  } finally {\n    return ${w};\n  }\n}\nconsole.log(pick());`,
          expected: String(w),
          distractors: [String(v), `${v} ${w}`, 'undefined'],
          explanation: 'finally always runs, and a return inside finally replaces the one from try. Avoid returning from finally: it also swallows errors.',
        };
      }
      if (kind === 'order') {
        return {
          code: `try {\n  console.log('${a}');\n  null.x;\n  console.log('${b}');\n} catch (e) {\n  console.log(e.name);\n} finally {\n  console.log('end');\n}`,
          expected: `${a} TypeError end`,
          distractors: [`${a} ${b} end`, `${a} ${b} TypeError end`, `TypeError end`],
          explanation: `null.x throws TypeError, so the rest of the try block (the '${b}' line) is skipped; catch runs, then finally.`,
        };
      }
      return {
        code: `function load() {\n  try {\n    JSON.parse('{');\n  } catch (e) {\n    console.log('${a}');\n    throw e;\n  }\n}\ntry {\n  load();\n} catch (e) {\n  console.log(e.name);\n}`,
        expected: `${a} SyntaxError`,
        distractors: [a, 'SyntaxError', `${a} TypeError`],
        explanation: 'The inner catch logs and re-throws the same error, so the outer catch receives the original SyntaxError.',
      };
    },
  }),
];

export const jsDebug = [
  bugQuestion('line', 'easy'),
  bugQuestion('fix', 'easy'),
  bugQuestion('line', 'medium'),
  bugQuestion('fix', 'medium'),
  bugQuestion('line', 'hard'),
  bugQuestion('fix', 'hard'),
  ...happening,
  ...printing,
];
