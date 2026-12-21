// Debugging arena, Python path, set 1. Three kinds of question:
//
//   1. Find the bug: a short function, a failing test, and "which line is
//      wrong?" or "which replacement fixes it?". The proof runs the code for
//      real: the shown code fails its tests, the right line (or the right fix)
//      makes every test pass, every wrong fix still fails, and the failing
//      call really does what the prompt says. A step budget turns an infinite
//      loop into a failure instead of a hang.
//   2. What happens: a snippet that may raise. The proof runs it inside
//      try/except and prints the exception's name, so "IndexError" is checked
//      by Python, not by us.
//   3. What does this buggy code print: the classic traps (aliasing, removing
//      while iterating, `or` that is always true), run as shown.
import { pyFloat, pyList } from '../lib.js';

const T = (o) => ({ arena: 'debugging', language: 'python', set: 'b1', ...o });
const pyStr = (s) => `'${s}'`;
const pyStrs = (xs) => `[${xs.map(pyStr).join(', ')}]`;
const lit = (s) => JSON.stringify(s); // a JSON string literal is a valid Python one for ASCII text
const litList = (xs) => `[${xs.map(lit).join(', ')}]`;

export const PY_DEBUG_QUOTA = Object.freeze({ easy: 300, medium: 180, hard: 120 });

// ------------------------------------------------------------- find the bug
/**
 * Each program is correct as written. A bug replaces one line. `$X` tokens
 * are names, filled from `names`, so the code reads naturally. `tests` are
 * Python expressions that must all be True for correct code. A bug's `call`
 * is the failing example shown in the prompt: `got` is what the buggy code
 * does (a repr, `raises Name`, or `loops`), `want` the right repr. `wrong`
 * are plausible fixes for the same line that must all still fail.
 */
const PROGRAMS = [
  {
    names: { F: 'largest', A: 'nums', B: 'best', C: 'n' },
    purpose: 'should return the largest number in the list',
    src: ['def $F($A):', '    $B = $A[0]', '    for $C in $A[1:]:', '        if $C > $B:', '            $B = $C', '    return $B'],
    tests: ['$F([3, 8, 5]) == 8', '$F([-4, -9]) == -4', '$F([7]) == 7', '$F([1, 2, 3]) == 3', '$F([5, 5, 1]) == 5'],
    bugs: [
      {
        d: 'easy',
        topic: 'edge-cases',
        at: 1,
        bad: '    $B = 0',
        call: '$F([-4, -9])',
        got: '0',
        want: '-4',
        wrong: ['$B = 1', '$B = -1', '$B = None'],
        why: 'Starting at 0 assumes some number is bigger than 0. With only negatives nothing beats it, so 0 comes back. Start from the first element instead.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 3,
        bad: '        if $C < $B:',
        call: '$F([3, 8, 5])',
        got: '3',
        want: '8',
        wrong: ['if $C <= $B:', 'if $B > $C:', 'if $C != $B:'],
        why: 'The comparison is backwards: it only replaces the best with smaller numbers, so the first element (or a smaller one) survives.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 5,
        bad: '    return $C',
        call: '$F([3, 8, 5])',
        got: '5',
        want: '8',
        wrong: ['return $A[-1]', 'return $A[0]', 'return $C - 1'],
        why: 'It returns the loop variable, which is simply the last element looked at, instead of the best one found.',
      },
    ],
  },
  {
    names: { F: 'sum_to', A: 'n', B: 'total', C: 'i' },
    purpose: 'should return 1 + 2 + ... + n',
    src: ['def $F($A):', '    $B = 0', '    for $C in range(1, $A + 1):', '        $B += $C', '    return $B'],
    tests: ['$F(4) == 10', '$F(1) == 1', '$F(0) == 0', '$F(10) == 55'],
    bugs: [
      {
        d: 'easy',
        topic: 'off-by-one',
        at: 2,
        bad: '    for $C in range(1, $A):',
        call: '$F(4)',
        got: '6',
        want: '10',
        wrong: ['for $C in range($A):', 'for $C in range(0, $A):', 'for $C in range(1, $A - 1):'],
        why: 'range stops before its end value, so range(1, n) never reaches n. It needs n + 1 to include n.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 3,
        bad: '        $B = $C',
        call: '$F(4)',
        got: '4',
        want: '10',
        wrong: ['$B += 1', '$B = $C + 1', '$B = $B + 1'],
        why: 'Assigning instead of adding throws the running total away every time round, leaving only the last number.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 1,
        bad: '    $B = 1',
        call: '$F(4)',
        got: '11',
        want: '10',
        wrong: ['$B = -1', '$B = $A', '$B = 2'],
        why: 'A sum must start at 0, the value that changes nothing. Starting at 1 adds an extra 1 to every answer.',
      },
    ],
  },
  {
    names: { F: 'count_vowels', A: 'word', B: 'count', C: 'ch' },
    purpose: 'should count the vowels in a lowercase word',
    src: ['def $F($A):', '    $B = 0', '    for $C in $A:', "        if $C in 'aeiou':", '            $B += 1', '    return $B'],
    tests: ["$F('idea') == 3", "$F('sky') == 0", "$F('banana') == 3", "$F('') == 0"],
    bugs: [
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 3,
        bad: "        if $C == 'aeiou':",
        call: "$F('idea')",
        got: '0',
        want: '3',
        wrong: ["if 'aeiou' in $C:", "if $C == 'a' or 'e' or 'i' or 'o' or 'u':", "if $C != 'aeiou':"],
        why: "One letter is never equal to the whole string 'aeiou'. `in` checks whether the letter is one of the characters.",
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 5,
        bad: '        return $B',
        call: "$F('idea')",
        got: '1',
        want: '3',
        why: 'The return is indented inside the loop, so the function stops after the first letter. Dedent it so it runs after the loop.',
      },
      {
        d: 'easy',
        topic: 'type-errors',
        at: 4,
        bad: '            $B += $C',
        call: "$F('idea')",
        got: 'raises TypeError',
        want: '3',
        wrong: ['$B += int($C)', '$B += len($A)', '$B = $B + str(1)'],
        why: 'It adds the letter itself to a number: int + str is a TypeError. Each vowel should add 1.',
      },
    ],
  },
  {
    names: { F: 'average', A: 'scores' },
    purpose: 'should return the mean of the list, or 0 for an empty list',
    src: ['def $F($A):', '    if not $A:', '        return 0', '    return sum($A) / len($A)'],
    tests: ['$F([1, 2]) == 1.5', '$F([]) == 0', '$F([4, 4, 4]) == 4.0', '$F([10, 0, 5]) == 5.0'],
    bugs: [
      {
        d: 'easy',
        topic: 'type-errors',
        at: 3,
        bad: '    return sum($A) // len($A)',
        call: '$F([1, 2])',
        got: '1',
        want: '1.5',
        wrong: ['return sum($A) % len($A)', 'return int(sum($A) / len($A))', 'return round(sum($A) / len($A))'],
        why: '// is floor division: it drops the fraction. / keeps it.',
      },
      {
        d: 'medium',
        topic: 'edge-cases',
        at: 1,
        bad: '    if $A:',
        call: '$F([])',
        got: 'raises ZeroDivisionError',
        want: '0',
        wrong: ['if $A is None:', 'if len($A) > 0:', 'if $A == None:'],
        why: 'The guard is inverted: it returns 0 for every non-empty list and lets the empty one fall through to divide by len([]) == 0.',
      },
    ],
  },
  {
    names: { F: 'find', A: 'items', B: 'target', C: 'i' },
    purpose: 'should return the index of target in the list, or -1 if it is missing',
    src: ['def $F($A, $B):', '    for $C in range(len($A)):', '        if $A[$C] == $B:', '            return $C', '    return -1'],
    tests: ['$F([4, 7, 9], 7) == 1', '$F([4, 7, 9], 4) == 0', '$F([4, 7, 9], 9) == 2', '$F([4, 7, 9], 5) == -1', '$F([], 1) == -1'],
    bugs: [
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 4,
        bad: '        return -1',
        call: '$F([4, 7, 9], 7)',
        got: '-1',
        want: '1',
        why: 'return -1 sits inside the loop, so the function gives up after checking only the first item. It belongs after the loop.',
      },
      {
        d: 'easy',
        topic: 'off-by-one',
        at: 1,
        bad: '    for $C in range(1, len($A)):',
        call: '$F([4, 7, 9], 4)',
        got: '-1',
        want: '0',
        wrong: ['for $C in range(len($A) - 1):', 'for $C in range(1, len($A) + 1):', 'for $C in range(len($A) + 1):'],
        why: 'Indexes start at 0. range(1, ...) skips the first item, so a target at index 0 is never found.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 3,
        bad: '            return $A[$C]',
        call: '$F([4, 7, 9], 9)',
        got: '9',
        want: '2',
        wrong: ['return $B', 'return $C + 1', 'return len($A)'],
        why: 'It returns the value it found, which is just the target again. The caller asked for its position, the index.',
      },
    ],
  },
  {
    names: { F: 'factorial', A: 'n', B: 'result', C: 'k' },
    purpose: 'should return n! (1 * 2 * ... * n, and 1 for 0)',
    src: ['def $F($A):', '    $B = 1', '    for $C in range(2, $A + 1):', '        $B *= $C', '    return $B'],
    tests: ['$F(4) == 24', '$F(0) == 1', '$F(1) == 1', '$F(5) == 120'],
    bugs: [
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 1,
        bad: '    $B = 0',
        call: '$F(4)',
        got: '0',
        want: '24',
        wrong: ['$B = $A', '$B = 2', '$B = -1'],
        why: 'Anything times 0 is 0. A product must start at 1.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 3,
        bad: '        $B += $C',
        call: '$F(4)',
        got: '10',
        want: '24',
        wrong: ['$B = $C * $C', '$B += $C * $C', '$B *= $A'],
        why: 'It adds where it should multiply: 1 + 2 + 3 + 4 is 10, not 4! = 24.',
      },
      {
        d: 'easy',
        topic: 'off-by-one',
        at: 2,
        bad: '    for $C in range(2, $A):',
        call: '$F(4)',
        got: '6',
        want: '24',
        wrong: ['for $C in range(1, $A):', 'for $C in range($A):', 'for $C in range(2, $A - 1):'],
        why: 'range(2, n) stops at n - 1, so the last factor is missing. range(2, n + 1) includes n.',
      },
    ],
  },
  {
    names: { F: 'label', A: 'n' },
    purpose: "should return 'Fizz' for multiples of 3, 'Buzz' for multiples of 5, 'FizzBuzz' for both, and the number as a string otherwise",
    src: ['def $F($A):', '    if $A % 15 == 0:', "        return 'FizzBuzz'", '    if $A % 3 == 0:', "        return 'Fizz'", '    if $A % 5 == 0:', "        return 'Buzz'", '    return str($A)'],
    tests: ["$F(3) == 'Fizz'", "$F(5) == 'Buzz'", "$F(15) == 'FizzBuzz'", "$F(7) == '7'", "$F(10) == 'Buzz'", "$F(30) == 'FizzBuzz'"],
    bugs: [
      {
        d: 'medium',
        topic: 'logic-errors',
        at: 1,
        bad: '    if $A % 3 == 0 or $A % 5 == 0:',
        call: '$F(3)',
        got: "'FizzBuzz'",
        want: "'Fizz'",
        wrong: ['if $A % 3 == 0:', 'if $A % 5 == 0:', 'if $A % 15 == 1:'],
        why: '`or` is true for a multiple of either number. FizzBuzz needs both: a multiple of 15.',
      },
      {
        d: 'easy',
        topic: 'type-errors',
        at: 7,
        bad: '    return $A',
        call: '$F(7)',
        got: '7',
        want: "'7'",
        wrong: ['return int($A)', "return '$A'", 'return $A + 0'],
        why: "It returns the number 7, not the string '7', and 7 == '7' is False in Python. str(n) converts it.",
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 6,
        bad: "        return 'Fizz'",
        call: '$F(10)',
        got: "'Fizz'",
        want: "'Buzz'",
        why: "A copy-paste slip: the multiple-of-5 branch returns 'Fizz'. Two lines look the same, but only one of them is under the % 5 check.",
      },
    ],
  },
  {
    names: { F: 'unique', A: 'items', B: 'seen', C: 'out', D: 'x' },
    purpose: 'should drop repeats and keep the first copy of each item, in order',
    src: ['def $F($A):', '    $B = set()', '    $C = []', '    for $D in $A:', '        if $D not in $B:', '            $B.add($D)', '            $C.append($D)', '    return $C'],
    tests: ['$F([2, 2, 3]) == [2, 3]', '$F([3, 1, 3]) == [3, 1]', '$F([]) == []', '$F([5, 4, 5, 4]) == [5, 4]'],
    bugs: [
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 4,
        bad: '        if $D in $B:',
        call: '$F([2, 2, 3])',
        got: '[]',
        want: '[2, 3]',
        wrong: ['if $D in $C:', 'if $D != $B:', 'if $D in $A:'],
        why: 'The check is inverted. The set starts empty, so `x in seen` is never true and nothing is ever added.',
      },
      {
        d: 'medium',
        topic: 'type-errors',
        at: 5,
        bad: '            $B.add($C)',
        call: '$F([2, 2, 3])',
        got: 'raises TypeError',
        want: '[2, 3]',
        wrong: ['$B.append($D)', '$B.add($A)', '$B.add([$D])'],
        why: 'It adds the output list to the set. Lists are mutable, so they are unhashable and a set refuses them with a TypeError. Add the item.',
      },
      {
        d: 'medium',
        topic: 'type-errors',
        at: 7,
        bad: '    return $B',
        call: '$F([3, 1, 3])',
        got: '{1, 3}',
        want: '[3, 1]',
        wrong: ['return list($B)', 'return sorted($B)', 'return $A'],
        why: 'It returns the set, which has no order. The list built alongside it is the one that kept first-seen order.',
      },
    ],
  },
  {
    names: { F: 'clamp', A: 'x', B: 'lo', C: 'hi' },
    purpose: 'should keep x inside the range lo..hi',
    src: ['def $F($A, $B, $C):', '    if $A < $B:', '        return $B', '    if $A > $C:', '        return $C', '    return $A'],
    tests: ['$F(5, 0, 10) == 5', '$F(-3, 0, 10) == 0', '$F(15, 0, 10) == 10', '$F(15, 5, 10) == 10', '$F(0, 0, 10) == 0', '$F(10, 0, 10) == 10'],
    bugs: [
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 3,
        bad: '    if $A > $B:',
        call: '$F(5, 0, 10)',
        got: '10',
        want: '5',
        wrong: ['if $A >= $B:', 'if $A < $C:', 'if $B > $C:'],
        why: 'It compares x with lo where it means hi, so every value above lo is pushed to hi.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 4,
        bad: '        return $B',
        call: '$F(15, 0, 10)',
        got: '0',
        want: '10',
        wrong: ['return $A', 'return $C + 1', 'return max($A, $C)'],
        why: 'A value above the range should become hi, but this branch returns lo.',
      },
    ],
  },
  {
    names: { F: 'running_totals', A: 'nums', B: 'out', C: 'total', D: 'x' },
    purpose: 'should return the running totals, so [1, 2, 3] gives [1, 3, 6]',
    src: ['def $F($A):', '    $B = []', '    $C = 0', '    for $D in $A:', '        $C += $D', '        $B.append($C)', '    return $B'],
    tests: ['$F([1, 2, 3]) == [1, 3, 6]', '$F([]) == []', '$F([5, -5, 2]) == [5, 0, 2]'],
    bugs: [
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 5,
        bad: '        $B.append($D)',
        call: '$F([1, 2, 3])',
        got: '[1, 2, 3]',
        want: '[1, 3, 6]',
        wrong: ['$B.append($C + $D)', '$B.append(sum($B))', '$B.append($D + 1)'],
        why: 'It appends each number instead of the total so far, so the output is just a copy of the input.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 5,
        bad: '    $B.append($C)',
        call: '$F([1, 2, 3])',
        got: '[6]',
        want: '[1, 3, 6]',
        why: 'The append is dedented out of the loop, so it runs once, after the loop, with the final total.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 6,
        bad: '        return $B',
        call: '$F([1, 2, 3])',
        got: '[1]',
        want: '[1, 3, 6]',
        why: 'The return is inside the loop, so the function ends after the first number.',
      },
    ],
  },
  {
    names: { F: 'to_fahrenheit', A: 'c' },
    purpose: 'should convert Celsius to Fahrenheit (F = C * 9/5 + 32)',
    src: ['def $F($A):', '    return $A * 9 / 5 + 32'],
    tests: ['$F(100) == 212.0', '$F(0) == 32.0', '$F(-40) == -40.0', '$F(10) == 50.0'],
    bugs: [
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 1,
        bad: '    return $A * 9 / (5 + 32)',
        call: '$F(0)',
        got: '0.0',
        want: '32.0',
        wrong: ['return ($A + 32) * 9 / 5', 'return $A * 5 / 9 + 32', 'return $A + 32 * 9 / 5'],
        why: 'The brackets make it divide by 37. The formula is multiply by 9/5, then add 32.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 1,
        bad: '    return ($A - 32) * 5 / 9',
        call: '$F(100)',
        got: '37.77777777777778',
        want: '212.0',
        wrong: ['return ($A + 32) * 9 / 5', 'return $A * 5 / 9 + 32', 'return $A + 32 * 9 / 5'],
        why: 'That is the Fahrenheit-to-Celsius formula, the opposite direction.',
      },
    ],
  },
  {
    names: { F: 'is_leap', A: 'year' },
    purpose: 'should say whether a year is a leap year (every 4 years, except centuries, except every 400 years)',
    src: ['def $F($A):', '    if $A % 400 == 0:', '        return True', '    if $A % 100 == 0:', '        return False', '    return $A % 4 == 0'],
    tests: ['$F(2024) == True', '$F(1900) == False', '$F(2000) == True', '$F(2023) == False', '$F(2100) == False', '$F(2020) == True'],
    bugs: [
      {
        d: 'medium',
        topic: 'logic-errors',
        at: 4,
        bad: '        return True',
        call: '$F(1900)',
        got: 'True',
        want: 'False',
        why: 'Centuries that are not multiples of 400 (1900, 2100) are not leap years, so this branch must return False.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 5,
        bad: '    return $A % 4 == 1',
        call: '$F(2024)',
        got: 'False',
        want: 'True',
        wrong: ['return $A % 4 != 0', 'return $A / 4 == 0', 'return $A // 4 == 0'],
        why: 'A multiple of 4 leaves remainder 0, not 1.',
      },
      {
        d: 'medium',
        topic: 'logic-errors',
        at: 3,
        bad: '    if $A % 100 == 1:',
        call: '$F(1900)',
        got: 'True',
        want: 'False',
        wrong: ['if $A % 100 != 0:', 'if $A // 100 == 0:', 'if $A % 10 == 0:'],
        why: 'A century leaves remainder 0 when divided by 100. With == 1 the century rule never fires.',
      },
    ],
  },
  {
    names: { F: 'search', A: 'xs', B: 'target', C: 'lo', D: 'hi', E: 'mid' },
    purpose: 'is a binary search: it should return the index of target in the sorted list, or -1',
    src: [
      'def $F($A, $B):',
      '    $C, $D = 0, len($A) - 1',
      '    while $C <= $D:',
      '        $E = ($C + $D) // 2',
      '        if $A[$E] == $B:',
      '            return $E',
      '        if $A[$E] < $B:',
      '            $C = $E + 1',
      '        else:',
      '            $D = $E - 1',
      '    return -1',
    ],
    tests: [
      '$F([1, 3, 5], 5) == 2',
      '$F([1, 3, 5], 1) == 0',
      '$F([1, 3, 5], 3) == 1',
      '$F([1, 3, 5], 4) == -1',
      '$F([1, 3], 0) == -1',
      '$F([], 7) == -1',
      '$F([1, 3, 5, 7, 9], 7) == 3',
      '$F([1, 3, 5, 7, 9], 10) == -1',
    ],
    bugs: [
      {
        d: 'medium',
        topic: 'off-by-one',
        at: 2,
        bad: '    while $C < $D:',
        call: '$F([1, 3, 5], 5)',
        got: '-1',
        want: '2',
        wrong: ['while $C < $D - 1:', 'while $C + 1 < $D:', 'while $D > $C:'],
        why: 'When lo == hi one candidate is still left. `<` stops before checking it; `<=` checks it.',
      },
      {
        d: 'medium',
        topic: 'type-errors',
        at: 3,
        bad: '        $E = ($C + $D) / 2',
        call: '$F([1, 3, 5], 5)',
        got: 'raises TypeError',
        want: '2',
        wrong: ['$E = ($C + $D) * 2', '$E = $C + $D // 2', '$E = int($C + $D / 2)'],
        why: '/ always gives a float, and a list index must be an int. // divides and keeps it whole.',
      },
      {
        d: 'hard',
        topic: 'off-by-one',
        at: 7,
        bad: '            $C = $E - 1',
        call: '$F([1, 3, 5], 5)',
        got: 'loops',
        want: '2',
        wrong: ['$C = $E', '$C = $E + 2', '$D = $E + 1'],
        why: 'The target is right of mid, so lo must move past mid. Moving it left means the range never shrinks and the loop never ends.',
      },
      {
        d: 'hard',
        topic: 'off-by-one',
        at: 9,
        bad: '            $D = $E',
        call: '$F([1, 3], 0)',
        got: 'loops',
        want: '-1',
        why: 'mid has already been ruled out, so hi must be mid - 1. With hi = mid the range can stop shrinking and the loop spins forever.',
      },
    ],
  },
  {
    names: { F: 'word_counts', A: 'text', B: 'counts', C: 'w' },
    purpose: 'should count how often each word appears',
    src: ['def $F($A):', '    $B = {}', '    for $C in $A.split():', '        $B[$C] = $B.get($C, 0) + 1', '    return $B'],
    tests: ["$F('a b a') == {'a': 2, 'b': 1}", "$F('to  be') == {'to': 1, 'be': 1}", "$F('') == {}", "$F('x') == {'x': 1}"],
    bugs: [
      {
        d: 'medium',
        topic: 'error-messages',
        at: 3,
        bad: '        $B[$C] = $B[$C] + 1',
        call: "$F('a b a')",
        got: 'raises KeyError',
        want: "{'a': 2, 'b': 1}",
        wrong: ['$B[$C] = $B.get($C) + 1', '$B[$C] += 1', '$B[$C] = 1'],
        why: "Reading counts[w] for a word not seen yet is a KeyError. get(w, 0) gives 0 the first time.",
      },
      {
        d: 'easy',
        topic: 'off-by-one',
        at: 3,
        bad: '        $B[$C] = $B.get($C, 1) + 1',
        call: "$F('a b a')",
        got: "{'a': 3, 'b': 2}",
        want: "{'a': 2, 'b': 1}",
        wrong: ['$B[$C] = $B.get($C, 1)', '$B[$C] = $B.get($C) or 1', '$B[$C] = 1'],
        why: "The default is what a new word starts from before the + 1. Starting at 1 counts every word once too often.",
      },
      {
        d: 'medium',
        topic: 'edge-cases',
        at: 2,
        bad: "    for $C in $A.split(' '):",
        call: "$F('to  be')",
        got: "{'to': 1, '': 1, 'be': 1}",
        want: "{'to': 1, 'be': 1}",
        wrong: ['for $C in $A:', "for $C in $A.split(','):", "for $C in $A.split(' ', 1):"],
        why: "split(' ') cuts at every single space, so two spaces in a row leave an empty word. split() with no argument splits on runs of whitespace.",
      },
    ],
  },
  {
    names: { F: 'reverse', A: 's', B: 'out', C: 'ch' },
    purpose: 'should return the string reversed',
    src: ['def $F($A):', "    $B = ''", '    for $C in $A:', '        $B = $C + $B', '    return $B'],
    tests: ["$F('abc') == 'cba'", "$F('') == ''", "$F('ab') == 'ba'"],
    bugs: [
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 3,
        bad: '        $B = $B + $C',
        call: "$F('abc')",
        got: "'abc'",
        want: "'cba'",
        wrong: ['$B += $C', '$B = $C', '$B = $B + $C[::-1]'],
        why: 'Adding each character to the end rebuilds the string in its original order. Putting it in front reverses it.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 4,
        bad: '        return $B',
        call: "$F('abc')",
        got: "'a'",
        want: "'cba'",
        why: 'The return is inside the loop, so it returns after the first character.',
      },
      {
        d: 'easy',
        topic: 'type-errors',
        at: 1,
        bad: '    $B = []',
        call: "$F('abc')",
        got: 'raises TypeError',
        want: "'cba'",
        wrong: ['$B = None', '$B = 0', "$B = ' '"],
        why: "str + list is a TypeError. The result is a string, so it must start as the empty string ''.",
      },
    ],
  },
  {
    names: { F: 'is_sorted', A: 'xs', B: 'i' },
    purpose: 'should say whether the list is in ascending order',
    src: ['def $F($A):', '    for $B in range(len($A) - 1):', '        if $A[$B] > $A[$B + 1]:', '            return False', '    return True'],
    tests: ['$F([1, 2, 3]) == True', '$F([1, 3, 2]) == False', '$F([1, 1, 2]) == True', '$F([]) == True', '$F([5]) == True', '$F([2, 1]) == False'],
    bugs: [
      {
        d: 'easy',
        topic: 'off-by-one',
        at: 1,
        bad: '    for $B in range(len($A)):',
        call: '$F([1, 2, 3])',
        got: 'raises IndexError',
        want: 'True',
        wrong: ['for $B in range(1, len($A)):', 'for $B in range(len($A) + 1):', 'for $B in range(len($A) - 2):'],
        why: 'Each step reads xs[i + 1]. On the last index that is one past the end: IndexError. There are only len - 1 neighbouring pairs.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 2,
        bad: '        if $A[$B] < $A[$B + 1]:',
        call: '$F([1, 2, 3])',
        got: 'False',
        want: 'True',
        wrong: ['if $A[$B] >= $A[$B + 1]:', 'if $A[$B] > $A[$B - 1]:', 'if $A[$B + 1] > $A[$B]:'],
        why: 'The list is out of order when an item is bigger than the next one. This condition flags the normal, ascending case.',
      },
      {
        d: 'medium',
        topic: 'logic-errors',
        at: 4,
        bad: '        return True',
        call: '$F([1, 3, 2])',
        got: 'True',
        want: 'False',
        why: 'return True is inside the loop, so the function answers after the first pair. Only after checking every pair can it say True.',
      },
    ],
  },
  {
    names: { F: 'grade', A: 'score' },
    purpose: "should give 'A' for 90 and up, 'B' for 75 and up, 'C' for 50 and up, else 'F'",
    src: ['def $F($A):', '    if $A >= 90:', "        return 'A'", '    elif $A >= 75:', "        return 'B'", '    elif $A >= 50:', "        return 'C'", "    return 'F'"],
    tests: ["$F(90) == 'A'", "$F(95) == 'A'", "$F(80) == 'B'", "$F(75) == 'B'", "$F(60) == 'C'", "$F(50) == 'C'", "$F(20) == 'F'"],
    bugs: [
      {
        d: 'easy',
        topic: 'off-by-one',
        at: 1,
        bad: '    if $A > 90:',
        call: '$F(90)',
        got: "'B'",
        want: "'A'",
        wrong: ['if $A >= 91:', 'if $A == 90:', 'if $A > 91:'],
        why: "'90 and up' includes 90. > leaves the boundary out; >= keeps it.",
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 3,
        bad: '    elif $A <= 75:',
        call: '$F(80)',
        got: "'C'",
        want: "'B'",
        wrong: ['elif $A < 75:', 'elif $A > 50:', 'elif $A >= 90:'],
        why: 'The comparison points the wrong way: scores of 75 and up must take this branch.',
      },
      {
        d: 'easy',
        topic: 'logic-errors',
        at: 7,
        bad: "    return 'C'",
        call: '$F(20)',
        got: "'C'",
        want: "'F'",
        why: "The fall-through return gives 'C' again, so nobody ever fails. It should return 'F'.",
      },
    ],
  },
  {
    names: { F: 'merge', A: 'a', B: 'b', C: 'i', D: 'j', E: 'out' },
    purpose: 'should merge two sorted lists into one sorted list',
    src: [
      'def $F($A, $B):',
      '    $C, $D, $E = 0, 0, []',
      '    while $C < len($A) and $D < len($B):',
      '        if $A[$C] <= $B[$D]:',
      '            $E.append($A[$C])',
      '            $C += 1',
      '        else:',
      '            $E.append($B[$D])',
      '            $D += 1',
      '    $E += $A[$C:] + $B[$D:]',
      '    return $E',
    ],
    tests: ['$F([1, 2], [3, 4]) == [1, 2, 3, 4]', '$F([1, 3], [2, 4]) == [1, 2, 3, 4]', '$F([], [5]) == [5]', '$F([1], [2, 3]) == [1, 2, 3]', '$F([2, 2], [2]) == [2, 2, 2]', '$F([5, 6], [1]) == [1, 5, 6]'],
    bugs: [
      {
        d: 'medium',
        topic: 'edge-cases',
        at: 9,
        bad: '    $E += $A[$C:]',
        call: '$F([1, 2], [3, 4])',
        got: '[1, 2]',
        want: '[1, 2, 3, 4]',
        wrong: ['$E += $B[$D:]', '$E.append($A[$C:] + $B[$D:])', '$E += $A + $B'],
        why: 'When the loop ends one list still has items left, and it can be either one. Only the leftovers of a are copied, so b\'s are lost.',
      },
      {
        d: 'medium',
        topic: 'error-messages',
        at: 2,
        bad: '    while $C < len($A) or $D < len($B):',
        call: '$F([1], [2, 3])',
        got: 'raises IndexError',
        want: '[1, 2, 3]',
        wrong: ['while $C <= len($A) and $D <= len($B):', 'while $C < len($A):', 'while $C + $D < len($A) + len($B):'],
        why: 'With `or` the loop keeps going after one list is used up, then reads past its end: IndexError. Compare only while both have items, then copy the rest.',
      },
      {
        d: 'hard',
        topic: 'logic-errors',
        at: 5,
        bad: '            $D += 1',
        call: '$F([1, 2], [3, 4])',
        got: '[1, 1, 1, 2]',
        want: '[1, 2, 3, 4]',
        why: 'After taking a[i] it advances j, the pointer into the other list. i never moves, so a[i] is taken again and again. Copy-paste from the else branch.',
      },
    ],
  },
  {
    names: { F: 'digit_sum', A: 'n' },
    purpose: 'should add up the digits of n recursively, so 123 gives 6',
    src: ['def $F($A):', '    if $A < 10:', '        return $A', '    return $A % 10 + $F($A // 10)'],
    tests: ['$F(123) == 6', '$F(5) == 5', '$F(10) == 1', '$F(0) == 0', '$F(9999) == 36'],
    bugs: [
      {
        d: 'medium',
        topic: 'recursion',
        at: 3,
        bad: '    return $A % 10 + $F($A / 10)',
        call: '$F(10)',
        got: '1.0',
        want: '1',
        wrong: ['return $A % 10 + $F($A % 10)', 'return $A // 10 + $F($A % 10)', 'return $A + $F($A // 10)'],
        why: '/ gives a float, so the digits become fractions (123 / 10 is 12.3) and the sum comes out as a float. // drops the last digit cleanly.',
      },
      {
        d: 'medium',
        topic: 'recursion',
        at: 1,
        bad: '    if $A < 0:',
        call: '$F(123)',
        got: 'raises RecursionError',
        want: '6',
        wrong: ['if $A == 10:', 'if $A <= 10:', 'if $A > 10:'],
        why: 'n // 10 shrinks to 0 and stays there, and 0 < 0 is never true. With no reachable base case it recurses until Python stops it with RecursionError.',
      },
      {
        d: 'medium',
        topic: 'recursion',
        at: 2,
        bad: '        return 0',
        call: '$F(123)',
        got: '5',
        want: '6',
        wrong: ['return 1', 'return $A // 10', 'return 10 - $A'],
        why: 'The base case is the last remaining digit, and it counts too. Returning 0 drops the leading digit.',
      },
    ],
  },
  {
    names: { F: 'median', A: 'data', B: 'ordered' },
    purpose: 'should return the middle value of an odd-length list without changing the list',
    src: ['def $F($A):', '    $B = $A.copy()', '    $B.sort()', '    return $B[len($B) // 2]'],
    tests: ['$F([3, 1, 2]) == 2', '$F([5, 1, 4, 2, 3]) == 3', '(lambda d: ($F(d), d))([3, 1, 2]) == (2, [3, 1, 2])', '$F([7]) == 7'],
    bugs: [
      {
        d: 'medium',
        topic: 'mutation',
        at: 1,
        bad: '    $B = $A',
        call: '(lambda d: ($F(d), d))([3, 1, 2])',
        got: '(2, [1, 2, 3])',
        want: '(2, [3, 1, 2])',
        wrong: ['$B = $A.sort()', '$B = [$A]', '$B = $A or []'],
        show: "The median is right, but the caller's list comes back sorted",
        why: "`ordered = data` makes a second name for the same list, so sort() reorders the caller's data. copy() makes a new list to sort.",
      },
      {
        d: 'easy',
        topic: 'type-errors',
        at: 3,
        bad: '    return $B[len($B) / 2]',
        call: '$F([3, 1, 2])',
        got: 'raises TypeError',
        want: '2',
        wrong: ['return $B[len($B) % 2]', 'return $B[len($B) - 2]', 'return $B[len($B)] // 2'],
        why: '/ gives a float (1.5), and list indexes must be ints. // gives the whole-number middle index.',
      },
    ],
  },
  {
    names: { F: 'add_item', A: 'item', B: 'bag' },
    purpose: 'should add item to bag, or to a new empty list when no bag is given',
    src: ['def $F($A, $B=None):', '    if $B is None:', '        $B = []', '    $B.append($A)', '    return $B'],
    tests: ['($F(1), $F(2))[1] == [2]', '$F(3, [0]) == [0, 3]', '$F(4) == [4]', '(lambda b: ($F(3, b), b))([]) == ([3], [3])'],
    bugs: [
      {
        d: 'medium',
        topic: 'mutation',
        at: 0,
        bad: 'def $F($A, $B=[]):',
        call: '($F(1), $F(2))[1]',
        got: '[1, 2]',
        want: '[2]',
        wrong: ['def $F($A, $B=list()):', 'def $F($A, $B=[] * 1):', 'def $F($A, $B=()):'],
        show: 'Calling $F(1) and then $F(2) returns [1, 2] from the second call instead of [2]',
        why: 'A default value is built once, when def runs, and shared by every call. With [] (or list()) the same list keeps growing. Default to None and make a new list inside.',
      },
      {
        d: 'medium',
        topic: 'edge-cases',
        at: 1,
        bad: '    if not $B:',
        call: '(lambda b: ($F(3, b), b))([])',
        got: '([3], [])',
        want: '([3], [3])',
        show: 'Passing your own empty list leaves that list empty: the item goes into a different list',
        why: "`not bag` is also true for an empty list the caller passed in, so it is swapped for a new one and the caller's list never gets the item. Test for None, the 'nothing given' value.",
      },
    ],
  },
  {
    names: { F: 'chunks', A: 'items', B: 'size', C: 'out', D: 'start' },
    purpose: 'should split the list into pieces of the given size, with a shorter last piece if needed',
    src: ['def $F($A, $B):', '    $C = []', '    for $D in range(0, len($A), $B):', '        $C.append($A[$D:$D + $B])', '    return $C'],
    tests: ['$F([1, 2, 3, 4, 5], 2) == [[1, 2], [3, 4], [5]]', '$F([1, 2, 3, 4], 2) == [[1, 2], [3, 4]]', '$F([], 3) == []', '$F([1, 2, 3], 5) == [[1, 2, 3]]'],
    bugs: [
      {
        d: 'hard',
        topic: 'off-by-one',
        at: 2,
        bad: '    for $D in range(0, len($A) - $B, $B):',
        call: '$F([1, 2, 3, 4, 5], 2)',
        got: '[[1, 2], [3, 4]]',
        want: '[[1, 2], [3, 4], [5]]',
        wrong: ['for $D in range(0, len($A) - 1, $B):', 'for $D in range(1, len($A), $B):', 'for $D in range(0, len($A) + $B, $B):'],
        why: 'Subtracting size stops the starts too early, so the last piece (full or short) is dropped. Slicing past the end is safe in Python, so starts can run all the way to len(items).',
      },
      {
        d: 'hard',
        topic: 'off-by-one',
        at: 3,
        bad: '        $C.append($A[$D:$B])',
        call: '$F([1, 2, 3, 4], 2)',
        got: '[[1, 2], []]',
        want: '[[1, 2], [3, 4]]',
        wrong: ['$C.append($A[$D:$D + $B - 1])', '$C.append($A[$D:$D * $B])', '$C.append($A[$D + $B])'],
        why: 'A slice end is a position, not a length. [start:size] only works for the first piece; later pieces need [start:start + size].',
      },
      {
        d: 'hard',
        topic: 'off-by-one',
        at: 3,
        bad: '        $C.append($A[$D:$D + $B + 1])',
        call: '$F([1, 2, 3, 4], 2)',
        got: '[[1, 2, 3], [3, 4]]',
        want: '[[1, 2], [3, 4]]',
        wrong: ['$C.append($A[$D + 1:$D + $B + 1])', '$C.append($A[$D:$B + 1])', '$C.append($A[$D - 1:$D + $B])'],
        why: 'The slice end is already exclusive, so start + size gives exactly size items. The + 1 makes the pieces overlap.',
      },
    ],
  },
  {
    names: { F: 'rotate', A: 'xs', B: 'k' },
    purpose: 'should rotate the list k steps to the right, so rotating [1, 2, 3, 4, 5] by 2 gives [4, 5, 1, 2, 3]',
    src: ['def $F($A, $B):', '    if not $A:', '        return $A', '    $B = $B % len($A)', '    return $A[-$B:] + $A[:-$B]'],
    tests: [
      '$F([1, 2, 3, 4, 5], 2) == [4, 5, 1, 2, 3]',
      '$F([1, 2, 3, 4, 5], 12) == [4, 5, 1, 2, 3]',
      '$F([1, 2, 3, 4, 5], 7) == [4, 5, 1, 2, 3]',
      '$F([1, 2], 1) == [2, 1]',
      '$F([], 3) == []',
      '$F([1, 2, 3], 0) == [1, 2, 3]',
      '$F([1, 2, 3], 3) == [1, 2, 3]',
    ],
    bugs: [
      {
        d: 'hard',
        topic: 'edge-cases',
        at: 3,
        bad: '    $B = len($A) % $B',
        call: '$F([1, 2, 3, 4, 5], 7)',
        got: '[1, 2, 3, 4, 5]',
        want: '[4, 5, 1, 2, 3]',
        wrong: ['$B = $B // len($A)', '$B = min($B, len($A))', '$B = abs($B - len($A))'],
        why: 'The operands are swapped. k % len(xs) reduces any k to a step count below the length; len % k does not (and is a ZeroDivisionError for k = 0).',
      },
      {
        d: 'hard',
        topic: 'logic-errors',
        at: 4,
        bad: '    return $A[$B:] + $A[:$B]',
        call: '$F([1, 2, 3, 4, 5], 2)',
        got: '[3, 4, 5, 1, 2]',
        want: '[4, 5, 1, 2, 3]',
        wrong: ['return $A[-$B:] + $A[:$B]', 'return $A[:-$B] + $A[-$B:]', 'return $A[$B:] + $A[:-$B]'],
        why: 'That rotates left. Rotating right moves the last k items to the front: xs[-k:] + xs[:-k].',
      },
      {
        d: 'medium',
        topic: 'edge-cases',
        at: 1,
        bad: '    if $A:',
        call: '$F([1, 2], 1)',
        got: '[1, 2]',
        want: '[2, 1]',
        wrong: ['if $A == None:', 'if len($A) == 1:', 'if $B == 0:'],
        why: 'The guard is inverted: it returns every non-empty list unchanged and sends the empty one on to k % 0, a ZeroDivisionError.',
      },
    ],
  },
  {
    names: { F: 'flatten', A: 'nested', B: 'out', C: 'item' },
    purpose: 'should flatten lists inside lists to any depth',
    src: ['def $F($A):', '    $B = []', '    for $C in $A:', '        if isinstance($C, list):', '            $B.extend($F($C))', '        else:', '            $B.append($C)', '    return $B'],
    tests: ['$F([1, [2, [3]]]) == [1, 2, 3]', '$F([]) == []', '$F([[1, 2], [], [3, [4, [5]]]]) == [1, 2, 3, 4, 5]', '$F([7]) == [7]'],
    bugs: [
      {
        d: 'hard',
        topic: 'recursion',
        at: 4,
        bad: '            $B.append($F($C))',
        call: '$F([1, [2, [3]]])',
        got: '[1, [2, [3]]]',
        want: '[1, 2, 3]',
        wrong: ['$B.extend($C)', '$B += [$F($C)]', '$B.append($C)'],
        why: 'append() adds the flattened sub-list as one item, so the nesting comes straight back. extend() adds its items one by one.',
      },
      {
        d: 'hard',
        topic: 'recursion',
        at: 4,
        bad: '            $B.extend($C)',
        call: '$F([1, [2, [3]]])',
        got: '[1, 2, [3]]',
        want: '[1, 2, 3]',
        wrong: ['$B.append($F($C))', '$B.extend([$C])', '$B = $F($C)'],
        why: 'extend() removes one level only. Deeper lists need the recursive call: extend(flatten(item)).',
      },
      {
        d: 'hard',
        topic: 'type-errors',
        at: 3,
        bad: '        if isinstance($C, int):',
        call: '$F([1, [2, [3]]])',
        got: 'raises TypeError',
        want: '[1, 2, 3]',
        wrong: ['if $C is list:', 'if type($C) == int:', "if isinstance($C, 'list'):"],
        why: 'The check is the wrong way round: ints are sent into the recursive call, and looping over an int is a TypeError. Recurse into lists.',
      },
    ],
  },
  {
    names: { F: 'most_common', A: 'words', B: 'counts', C: 'w' },
    purpose: 'should return the word that appears most often',
    src: ['def $F($A):', '    $B = {}', '    for $C in $A:', '        $B[$C] = $B.get($C, 0) + 1', '    return max($B, key=$B.get)'],
    tests: ["$F(['a', 'b', 'a']) == 'a'", "$F(['x']) == 'x'", "$F(['ab', 'c', 'c']) == 'c'", "$F(['b', 'a', 'b', 'a', 'b']) == 'b'"],
    bugs: [
      {
        d: 'medium',
        topic: 'logic-errors',
        at: 4,
        bad: '    return max($B)',
        call: "$F(['a', 'b', 'a'])",
        got: "'b'",
        want: "'a'",
        wrong: ['return max($B.values())', 'return max($B, key=len)', 'return max($B.items())'],
        why: "max() of a dict compares its keys, so it returns the alphabetically last word. key=counts.get compares by count instead.",
      },
      {
        d: 'medium',
        topic: 'logic-errors',
        at: 4,
        bad: '    return max($B.values())',
        call: "$F(['a', 'b', 'a'])",
        got: '2',
        want: "'a'",
        wrong: ['return max($B)', 'return $B[max($B)]', 'return max($B.keys())'],
        why: 'It returns the highest count, not the word that has it. max(counts, key=counts.get) returns the key.',
      },
    ],
  },
  {
    names: { F: 'balanced', A: 'text', B: 'stack', C: 'pairs', D: 'ch' },
    purpose: 'should say whether every ( and [ in the text is closed in the right order',
    src: [
      'def $F($A):',
      '    $B = []',
      "    $C = {')': '(', ']': '['}",
      '    for $D in $A:',
      "        if $D in '([':",
      '            $B.append($D)',
      "        elif $D in ')]':",
      '            if not $B or $B.pop() != $C[$D]:',
      '                return False',
      '    return not $B',
    ],
    tests: ["$F('()') == True", "$F('([])') == True", "$F('((') == False", "$F(')') == False", "$F('(]') == False", "$F('') == True", "$F('a(b)c') == True"],
    bugs: [
      {
        d: 'hard',
        topic: 'edge-cases',
        at: 9,
        bad: '    return True',
        call: "$F('((')",
        got: 'True',
        want: 'False',
        wrong: ['return len($B) > 0', 'return $B', 'return bool($B)'],
        why: 'Brackets still open at the end mean the text is unbalanced. The answer is True only when the stack is empty.',
      },
      {
        d: 'hard',
        topic: 'error-messages',
        at: 7,
        bad: '            if $B.pop() != $C[$D]:',
        call: "$F(')')",
        got: 'raises IndexError',
        want: 'False',
        wrong: ['if $B and $B.pop() != $C[$D]:', 'if $B[-1] != $C[$D]:', 'if not $B and $B.pop() != $C[$D]:'],
        why: 'A closing bracket with nothing open means popping an empty list: IndexError: pop from empty list. Check `not stack` first; `or` stops before the pop.',
      },
      {
        d: 'hard',
        topic: 'logic-errors',
        at: 7,
        bad: '            if not $B or $B[-1] != $C[$D]:',
        call: "$F('()')",
        got: 'False',
        want: 'True',
        wrong: ['if not $B or $B[0] != $C[$D]:', 'if $B or $B.pop() != $C[$D]:', 'if not $B and $B.pop() != $C[$D]:'],
        why: 'stack[-1] only peeks. The matched opening bracket is never removed, so the stack is not empty at the end. pop() takes it off.',
      },
    ],
  },
  {
    names: { F: 'total_valid', A: 'values', B: 'total', C: 'v' },
    purpose: 'should add up the strings that are whole numbers and skip the rest',
    src: ['def $F($A):', '    $B = 0', '    for $C in $A:', '        try:', '            $B += int($C)', '        except ValueError:', '            continue', '    return $B'],
    tests: ["$F(['1', 'x', '2']) == 3", '$F([]) == 0', "$F(['10', '-4']) == 6", "$F(['a', 'b']) == 0", "$F(['7']) == 7"],
    bugs: [
      {
        d: 'hard',
        topic: 'exceptions',
        at: 6,
        bad: '            break',
        call: "$F(['1', 'x', '2'])",
        got: '1',
        want: '3',
        wrong: ['return $B', 'raise', '$B = 0'],
        why: 'break leaves the whole loop at the first bad value, so everything after it is skipped too. continue skips just that one value.',
      },
      {
        d: 'hard',
        topic: 'exceptions',
        at: 5,
        bad: '        except TypeError:',
        call: "$F(['1', 'x', '2'])",
        got: 'raises ValueError',
        want: '3',
        wrong: ['except IndexError:', 'except KeyError:', 'except ZeroDivisionError:'],
        why: "int('x') raises ValueError, not TypeError, so the except clause never matches and the error escapes. Catch the exception that is actually raised.",
      },
      {
        d: 'medium',
        topic: 'logic-errors',
        at: 4,
        bad: '            $B = int($C)',
        call: "$F(['1', 'x', '2'])",
        got: '2',
        want: '3',
        wrong: ['$B += $C', '$B = $B + $C', '$B += len($C)'],
        why: 'Plain = replaces the total with each number instead of adding to it.',
      },
    ],
  },
  {
    names: { F: 'transpose', A: 'grid', B: 'out', C: 'r', D: 'c' },
    purpose: 'should swap rows and columns, so row r, column c moves to row c, column r',
    src: [
      'def $F($A):',
      '    $B = [[0] * len($A) for _ in range(len($A[0]))]',
      '    for $C in range(len($A)):',
      '        for $D in range(len($A[0])):',
      '            $B[$D][$C] = $A[$C][$D]',
      '    return $B',
    ],
    tests: ['$F([[1, 2], [3, 4]]) == [[1, 3], [2, 4]]', '$F([[1, 2, 3]]) == [[1], [2], [3]]', '$F([[1], [2]]) == [[1, 2]]', '$F([[5]]) == [[5]]'],
    bugs: [
      {
        d: 'hard',
        topic: 'mutation',
        at: 1,
        bad: '    $B = [[0] * len($A)] * len($A[0])',
        call: '$F([[1, 2], [3, 4]])',
        got: '[[2, 4], [2, 4]]',
        want: '[[1, 3], [2, 4]]',
        wrong: ['$B = [[0] * len($A[0])] * len($A)', '$B = [[0] * len($A[0]) for _ in range(len($A))]', '$B = [[0] * len($A)] * 2'],
        why: '[[0] * n] * m repeats one inner list m times: every row is the same object, so writing to one row writes to all. Build each row separately with a comprehension.',
      },
      {
        d: 'hard',
        topic: 'logic-errors',
        at: 4,
        bad: '            $B[$C][$D] = $A[$C][$D]',
        call: '$F([[1, 2, 3]])',
        got: 'raises IndexError',
        want: '[[1], [2], [3]]',
        wrong: ['$B[$C][$D] = $A[$D][$C]', '$B[$D][$C] = $A[$D][$C]', '$B[$D][$D] = $A[$C][$C]'],
        why: 'It copies each cell to the same position instead of the swapped one. On a non-square grid the output has a different shape, so it even runs off the end.',
      },
      {
        d: 'hard',
        topic: 'edge-cases',
        at: 2,
        bad: '    for $C in range(len($A[0])):',
        call: '$F([[1, 2, 3]])',
        got: 'raises IndexError',
        want: '[[1], [2], [3]]',
        wrong: ['for $C in range(len($A) - 1):', 'for $C in range(len($B)):', 'for $C in range(len($A[0]) - 1):'],
        why: 'r walks the rows, so it must run to len(grid). Using the column count works for square grids only, which is why tests need a non-square case.',
      },
    ],
  },
  {
    names: { F: 'count_matches', A: 'text', B: 'pat', C: 'count', D: 'i' },
    purpose: 'should count where pat appears in text, overlaps included',
    src: ['def $F($A, $B):', '    $C = 0', '    for $D in range(len($A) - len($B) + 1):', '        if $A[$D:$D + len($B)] == $B:', '            $C += 1', '    return $C'],
    tests: ["$F('abab', 'ab') == 2", "$F('aaaa', 'aa') == 3", "$F('aba', 'a') == 2", "$F('abc', 'd') == 0", "$F('ab', 'abc') == 0"],
    bugs: [
      {
        d: 'hard',
        topic: 'off-by-one',
        at: 2,
        bad: '    for $D in range(len($A) - len($B)):',
        call: "$F('abab', 'ab')",
        got: '1',
        want: '2',
        wrong: ['for $D in range(len($A) - 1):', 'for $D in range(1, len($A) - len($B) + 1):', 'for $D in range(len($A) - len($B) - 1):'],
        why: 'The last place pat can start is len(text) - len(pat), and range stops before its end, so it needs the + 1.',
      },
      {
        d: 'hard',
        topic: 'off-by-one',
        at: 3,
        bad: '        if $A[$D:len($B)] == $B:',
        call: "$F('abab', 'ab')",
        got: '1',
        want: '2',
        wrong: ['if $A[$D:$D + len($B) - 1] == $B:', 'if $A[$D] == $B:', 'if $B in $A:'],
        why: 'The slice end must move with the start: [i:i + len(pat)]. A fixed end of len(pat) only ever matches at position 0.',
      },
      {
        d: 'medium',
        topic: 'logic-errors',
        at: 4,
        bad: '            $C = $C + len($B)',
        call: "$F('abab', 'ab')",
        got: '4',
        want: '2',
        wrong: ['$C += 2', '$C = $D', '$C += len($A)'],
        why: 'Each match should add 1 to the count, not the pattern length.',
      },
    ],
  },
];

const fill = (s, names) => s.replace(/\$([A-Z])/g, (_, k) => names[k]);
const describe = (fn, call, got, want) => {
  if (got.startsWith('raises ')) return `${call} raises ${got.slice(7)} instead of returning ${want}.`;
  if (got === 'loops') return `${call} never finishes; it should return ${want}.`;
  return `${call} returns ${got} instead of ${want}.`;
};

const BUG_RUNNER = `import sys

class Budget(Exception):
    pass

def run(lines, expr):
    steps = [0]
    def tr(frame, event, arg):
        steps[0] += 1
        if steps[0] > 200000:
            raise Budget()
        return tr
    ns = {}
    sys.settrace(tr)
    try:
        exec('\\n'.join(lines), ns)
        return ('ok', eval(expr, ns))
    except Budget:
        return ('loop', None)
    except Exception as e:
        return ('raise', type(e).__name__)
    finally:
        sys.settrace(None)

def shown(kind, v):
    if kind == 'ok':
        return repr(v)
    if kind == 'raise':
        return 'raises ' + v
    return 'loops'

def passes(lines):
    return all(run(lines, t) == ('ok', True) for t in TESTS)

def at(lines, i, line):
    return lines[:i] + [line] + lines[i + 1:]

problems = []
FIXED = at(SRC, AT, GOOD)
if passes(SRC):
    problems.append('the buggy code passes its tests')
if not passes(FIXED):
    problems.append('the fixed code fails its tests')
if shown(*run(SRC, CALL)) != GOT:
    problems.append('buggy call gives ' + shown(*run(SRC, CALL)))
if shown(*run(FIXED, CALL)) != WANT:
    problems.append('fixed call gives ' + shown(*run(FIXED, CALL)))
indent = GOOD[:len(GOOD) - len(GOOD.lstrip())]
fixes = [c for c in CANDS if passes(at(SRC, AT, indent + c))]
if fixes != CANDS[:1]:
    problems.append('fixes that pass: %r' % fixes)
print('; '.join(problems) if problems else EXPECTED)
`;

/** The proof for one bug: see BUG_RUNNER. `cands` lists the right fix first. */
function bugProof({ src, at, good, call, got, want, tests, cands, expected }) {
  const head = [
    `SRC = ${litList(src)}`,
    `AT = ${at}`,
    `GOOD = ${lit(good)}`,
    `CALL = ${lit(call)}`,
    `GOT = ${lit(got)}`,
    `WANT = ${lit(want)}`,
    `TESTS = ${litList(tests)}`,
    `CANDS = ${litList(cands)}`,
    `EXPECTED = ${lit(expected)}`,
  ].join('\n');
  return { language: 'python', code: `${head}\n${BUG_RUNNER}` };
}

const SCENARIOS = PROGRAMS.flatMap((p) => p.bugs.map((b) => ({ p, b })));

function bugQuestion(kind, difficulty) {
  return T({
    id: `pydbg-${kind}-${difficulty}`,
    difficulty,
    topic: 'logic-errors',
    max: 40,
    make(r) {
      const options = SCENARIOS.filter(({ p, b }) => b.d === difficulty && (kind === 'line' ? p.src.length >= 4 : b.wrong));
      const { p, b } = r.pick(options);
      const n = p.names;
      const src = p.src.map((l) => fill(l, n));
      src[b.at] = fill(b.bad, n);
      const good = fill(p.src[b.at], n);
      const call = fill(b.call, n);
      const fn = n.F;
      const failure = b.show ? `${fill(b.show, n)}.` : describe(fn, call, b.got, b.want);
      const tests = p.tests.map((t) => fill(t, n));
      const purpose = `${fn}() ${p.purpose}. ${failure}`;
      const base = { src, at: b.at, good, call, got: b.got, want: b.want, tests };
      if (kind === 'line') {
        const lineText = (i) => `Line ${i + 1}: ${src[i].trim()}`;
        const others = r.sample(
          src.map((_, i) => i).filter((i) => i !== b.at),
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
          explanation: `${b.why} Fix line ${b.at + 1}: ${good.trim()}`,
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
        explanation: `${b.why} Line ${b.at + 1} should be: ${expected}`,
        verify: bugProof({ ...base, cands: [expected, ...wrong], expected }),
      };
    },
  });
}

// ------------------------------------------------------------- what happens
/** Runs the shown code and prints an exception's name instead of a traceback. */
const catching = (code) => ({
  language: 'python',
  code: `try:\n${code
    .split('\n')
    .map((l) => (l ? `    ${l}` : l))
    .join('\n')}\nexcept Exception as e:\n    print(type(e).__name__)`,
});
const HAPPENS = 'What happens when this runs?';
const ERRORS = ['IndexError', 'KeyError', 'TypeError', 'ValueError', 'NameError', 'AttributeError', 'ZeroDivisionError'];
const errs = (r, expected, likely) => [...likely, ...r.shuffle(ERRORS)].filter((e) => e !== expected);

const FRUITS = ['apple', 'pear', 'plum', 'kiwi', 'mango', 'fig', 'lime', 'grape'];
const NAMES = ['ada', 'linus', 'grace', 'alan', 'barbara', 'dennis', 'margaret', 'ken'];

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
    id: 'pydbg-index',
    difficulty: 'easy',
    topic: 'error-messages',
    max: 16,
    make(r) {
      const n = r.int(3, 5);
      const xs = r.distinctInts(n, 1, 60);
      const kind = r.pick(['len', 'len', 'last', 'neg', 'minus1']);
      const k = { len: n, last: n - 1, neg: -1, minus1: -n }[kind];
      const name = r.pick(['scores', 'marks', 'ids', 'ages']);
      const code = `${name} = ${pyList(xs)}\nprint(${name}[${k}])`;
      if (kind === 'len') {
        return {
          code,
          expected: 'IndexError',
          distractors: [xs[n - 1], xs[0], 'None', 'KeyError'],
          explanation: `The list has ${n} items, so the valid indexes are 0 to ${n - 1}. Index ${n} is one past the end: IndexError: list index out of range.`,
        };
      }
      const v = xs[(k + n) % n];
      return {
        code,
        expected: String(v),
        distractors: ['IndexError', xs[(k + n + 1) % n], xs[(k + n - 1 + n) % n], 'None'],
        explanation:
          k < 0
            ? `Negative indexes count from the end: [-1] is the last item and [-${n}] the first. ${v} is at [${k}].`
            : `Index ${k} is the last valid one (the list has ${n} items, indexes 0 to ${n - 1}), so it prints ${v}.`,
      };
    },
  }),
  happens({
    id: 'pydbg-dict-key',
    difficulty: 'easy',
    topic: 'error-messages',
    max: 16,
    make(r) {
      const [a, b, missing] = r.sample(FRUITS, 3);
      const va = r.int(1, 9);
      const vb = r.int(1, 9);
      const kind = r.pick(['bracket', 'bracket', 'get', 'get-default', 'present']);
      const head = `stock = {${pyStr(a)}: ${va}, ${pyStr(b)}: ${vb}}\n`;
      const d = r.int(1, 5);
      if (kind === 'bracket') {
        return {
          code: `${head}print(stock[${pyStr(missing)}])`,
          expected: 'KeyError',
          distractors: ['None', '0', 'IndexError'],
          explanation: `'${missing}' is not a key, and d[key] raises KeyError for a missing key. d.get(key) would return None instead.`,
        };
      }
      if (kind === 'get') {
        return {
          code: `${head}print(stock.get(${pyStr(missing)}))`,
          expected: 'None',
          distractors: ['KeyError', '0', 'False'],
          explanation: `get() never raises: for a missing key it returns its default, which is None when you don't give one.`,
        };
      }
      if (kind === 'get-default') {
        return {
          code: `${head}print(stock.get(${pyStr(missing)}, ${d}) + 1)`,
          expected: String(d + 1),
          distractors: ['KeyError', 'TypeError', d, '1'],
          explanation: `'${missing}' is missing, so get() returns the default ${d}, and ${d} + 1 is ${d + 1}.`,
        };
      }
      return {
        code: `${head}print(stock[${pyStr(b)}])`,
        expected: String(vb),
        distractors: ['KeyError', va, 'None'],
        explanation: `'${b}' is a key, so stock['${b}'] is ${vb}.`,
      };
    },
  }),
  happens({
    id: 'pydbg-str-plus-int',
    difficulty: 'easy',
    topic: 'type-errors',
    max: 16,
    make(r) {
      const v = r.int(2, 99);
      const word = r.pick(['Score', 'Level', 'Lives', 'Coins', 'Rank']);
      const name = word.toLowerCase();
      const kind = r.pick(['plus', 'plus', 'str', 'fstring', 'comma']);
      const head = `${name} = ${v}\n`;
      const shown = `${word}: ${v}`;
      if (kind === 'plus') {
        return {
          code: `${head}print('${word}: ' + ${name})`,
          expected: 'TypeError',
          distractors: [shown, `${word}:${v}`, 'ValueError'],
          explanation: `Python won't add a str and an int: TypeError: can only concatenate str (not "int") to str. Convert with str(${name}) or use an f-string.`,
        };
      }
      const code = { str: `print('${word}: ' + str(${name}))`, fstring: `print(f'${word}: {${name}}')`, comma: `print('${word}:', ${name})` }[kind];
      return {
        code: head + code,
        expected: shown,
        distractors: ['TypeError', `${word}:${v}`, `${word}: ${name}`],
        explanation:
          kind === 'comma'
            ? 'print() converts each argument to text itself and puts one space between them.'
            : kind === 'str'
              ? 'str() turns the number into text first, so the + joins two strings.'
              : 'An f-string formats the value inside the braces as text.',
      };
    },
  }),
  happens({
    id: 'pydbg-int-parse',
    difficulty: 'easy',
    topic: 'type-errors',
    max: 18,
    make(r) {
      const n = r.int(2, 60);
      const cases = [
        { s: `'${n}'`, out: String(n + 1), why: `int('${n}') is ${n}, plus 1 is ${n + 1}.` },
        { s: `'${n}.5'`, out: 'ValueError', why: `int() of a string only accepts a whole number. '${n}.5' raises ValueError: invalid literal for int(). int(float('${n}.5')) would work.` },
        { s: `' ${n} '`, out: String(n + 1), why: `int() ignores spaces around the digits, so int(' ${n} ') is ${n}.` },
        { s: `'${n}a'`, out: 'ValueError', why: `'${n}a' isn't a number, so int() raises ValueError.` },
        { s: "''", out: 'ValueError', why: "An empty string isn't a number: int('') raises ValueError. Check for empty input first." },
        { s: `${n}.9`, out: String(n + 1), why: `int() of a float cuts the fraction off (it doesn't round), so int(${n}.9) is ${n}.` },
      ];
      const c = r.pick(cases);
      const name = r.pick(['raw', 'text', 'answer', 'value']);
      return {
        code: `${name} = ${c.s}\nprint(int(${name}) + 1)`,
        expected: c.out,
        distractors: c.out === 'ValueError' ? ['TypeError', String(n + 1), String(n)] : ['ValueError', 'TypeError', String(n + 2), String(n)],
        explanation: c.why,
      };
    },
  }),
  happens({
    id: 'pydbg-zero-div',
    difficulty: 'easy',
    topic: 'error-messages',
    max: 14,
    make(r) {
      const a = r.int(3, 9);
      const b = r.bool(0.6) ? a : r.int(1, a - 1);
      const total = (a - b) * r.int(2, 9) || r.int(10, 40);
      const code = `total = ${total}\nplayed = ${a}\nwon = ${b}\nprint(total // (played - won))`;
      if (a === b) {
        return {
          code,
          expected: 'ZeroDivisionError',
          distractors: ['0', String(total), 'ValueError'],
          explanation: `played - won is ${a} - ${b} = 0, and dividing by zero raises ZeroDivisionError. Guard it with if played - won: ...`,
        };
      }
      return {
        code,
        expected: String(Math.floor(total / (a - b))),
        distractors: ['ZeroDivisionError', (total / (a - b)).toFixed(1), Math.floor(total / a), Math.floor(total / (a - b)) + 1],
        explanation: `played - won is ${a - b}, so it prints ${total} // ${a - b} = ${Math.floor(total / (a - b))}.`,
      };
    },
  }),
  happens({
    id: 'pydbg-attribute',
    difficulty: 'easy',
    topic: 'error-messages',
    max: 16,
    make(r) {
      const name = r.pick(NAMES);
      const xs = r.distinctInts(3, 1, 9);
      const v = r.int(10, 30);
      const cases = [
        { code: `name = '${name}'\nprint(name.uppercase())`, out: 'AttributeError', ok: name.toUpperCase(), why: "Strings have no method called uppercase(); the one you want is upper(). A misspelt method name is an AttributeError: 'str' object has no attribute 'uppercase'." },
        { code: `name = '${name}'\nprint(name.upper())`, out: name.toUpperCase(), ok: name, why: 'upper() returns an upper-case copy of the string.' },
        { code: `nums = ${pyList(xs)}\nnums.add(${v})\nprint(nums)`, out: 'AttributeError', ok: pyList([...xs, v]), why: 'add() is a set method. Lists use append(): AttributeError: \'list\' object has no attribute \'add\'.' },
        { code: `nums = ${pyList(xs)}\nnums.append(${v})\nprint(nums)`, out: pyList([...xs, v]), ok: pyList(xs), why: 'append() adds the value to the end of the list.' },
        { code: `name = '${name}'\nname.append('!')\nprint(name)`, out: 'AttributeError', ok: `${name}!`, why: "Strings can't be changed in place, so they have no append(). Build a new one: name = name + '!'." },
      ];
      const c = r.pick(cases);
      return {
        code: c.code,
        expected: c.out,
        distractors: c.out === 'AttributeError' ? [c.ok, 'NameError', 'TypeError'] : ['AttributeError', c.ok, 'None'],
        explanation: c.why,
      };
    },
  }),
  happens({
    id: 'pydbg-tuple-assign',
    difficulty: 'easy',
    topic: 'type-errors',
    max: 12,
    make(r) {
      const xs = r.distinctInts(3, 1, 9);
      const v = r.int(10, 50);
      const i = r.int(0, 2);
      const tuple = r.bool(0.6);
      const changed = xs.map((x, j) => (j === i ? v : x));
      const code = tuple ? `point = (${xs.join(', ')})\npoint[${i}] = ${v}\nprint(point)` : `point = ${pyList(xs)}\npoint[${i}] = ${v}\nprint(point)`;
      if (tuple) {
        return {
          code,
          expected: 'TypeError',
          distractors: [`(${changed.join(', ')})`, `(${xs.join(', ')})`, 'IndexError'],
          explanation: "Tuples are immutable: TypeError: 'tuple' object does not support item assignment. Use a list, or build a new tuple.",
        };
      }
      return {
        code,
        expected: pyList(changed),
        distractors: ['TypeError', pyList(xs), `(${changed.join(', ')})`],
        explanation: `Lists can be changed in place, so index ${i} becomes ${v}.`,
      };
    },
  }),
  happens({
    id: 'pydbg-sort-none',
    difficulty: 'medium',
    topic: 'type-errors',
    max: 14,
    make(r) {
      const xs = r.distinctInts(4, 1, 50);
      const lo = Math.min(...xs);
      const kind = r.pick(['sort-index', 'sort-index', 'sort-print', 'sorted', 'in-place']);
      const head = `nums = ${pyList(xs)}\n`;
      if (kind === 'sort-index') {
        return {
          code: `${head}result = nums.sort()\nprint(result[0])`,
          expected: 'TypeError',
          distractors: [lo, xs[0], 'IndexError'],
          explanation: "list.sort() sorts in place and returns None, so result is None and None[0] is a TypeError: 'NoneType' object is not subscriptable. Use sorted(nums) for a new list.",
        };
      }
      if (kind === 'sort-print') {
        return {
          code: `${head}result = nums.sort()\nprint(result)`,
          expected: 'None',
          distractors: [pyList([...xs].sort((a, b) => a - b)), pyList(xs), 'TypeError'],
          explanation: 'sort() changes the list itself and returns None, so result holds None.',
        };
      }
      if (kind === 'sorted') {
        return {
          code: `${head}result = sorted(nums)\nprint(result[0])`,
          expected: String(lo),
          distractors: ['TypeError', xs[0], Math.max(...xs)],
          explanation: `sorted() returns a new sorted list, so result[0] is the smallest number, ${lo}.`,
        };
      }
      return {
        code: `${head}nums.sort()\nprint(nums[0])`,
        expected: String(lo),
        distractors: ['TypeError', xs[0], 'None'],
        explanation: `sort() reorders nums itself, so afterwards nums[0] is the smallest, ${lo}.`,
      };
    },
  }),
  happens({
    id: 'pydbg-name-branch',
    difficulty: 'medium',
    topic: 'scope',
    max: 14,
    make(r) {
      const limit = r.int(5, 20) * 5;
      const v = r.bool(0.6) ? r.int(1, limit) : r.int(limit + 1, limit + 50);
      const word = r.pick(['big', 'high', 'large', 'over']);
      const code = `size = ${v}\nif size > ${limit}:\n    label = '${word}'\nprint(label)`;
      if (v <= limit) {
        return {
          code,
          expected: 'NameError',
          distractors: [word, 'None', 'UnboundLocalError'],
          explanation: `${v} > ${limit} is False, so the line that creates label never runs. Using a name that was never assigned is a NameError. Give it a default before the if.`,
        };
      }
      return {
        code,
        expected: word,
        distractors: ['NameError', 'None', 'True'],
        explanation: `${v} > ${limit}, so label is assigned before it is printed.`,
      };
    },
  }),
  happens({
    id: 'pydbg-unbound-local',
    difficulty: 'medium',
    topic: 'scope',
    max: 14,
    make(r) {
      const name = r.pick(['count', 'total', 'hits', 'score']);
      const start = r.int(0, 9);
      const step = r.int(1, 5);
      const kind = r.pick(['assign', 'assign', 'global', 'read']);
      const body = {
        assign: `    ${name} += ${step}\n    return ${name}`,
        global: `    global ${name}\n    ${name} += ${step}\n    return ${name}`,
        read: `    return ${name} + ${step}`,
      }[kind];
      const code = `${name} = ${start}\n\ndef bump():\n${body}\n\nprint(bump())`;
      if (kind === 'assign') {
        return {
          code,
          expected: 'UnboundLocalError',
          distractors: [start + step, 'NameError', start],
          explanation: `Assigning to ${name} anywhere in a function makes it local to that whole function. ${name} += ${step} then reads the local before it has a value: UnboundLocalError. Declare global ${name}, or better, pass the value in and return it.`,
        };
      }
      return {
        code,
        expected: String(start + step),
        distractors: ['UnboundLocalError', 'NameError', start],
        explanation:
          kind === 'global'
            ? `global ${name} tells Python to use the module-level variable, so += updates it.`
            : `The function only reads ${name}, never assigns it, so Python finds the global one.`,
      };
    },
  }),
  happens({
    id: 'pydbg-missing-value',
    difficulty: 'medium',
    topic: 'error-messages',
    max: 14,
    make(r) {
      const xs = r.distinctInts(3, 1, 9);
      const miss = r.int(10, 20);
      const s = r.pick(['debug', 'python', 'tracer', 'kernel']);
      const ch = r.pick(['z', 'q', 'x'].filter((c) => !s.includes(c)));
      const cases = [
        { code: `nums = ${pyList(xs)}\nnums.remove(${miss})\nprint(nums)`, out: 'ValueError', alt: pyList(xs), why: 'remove() raises ValueError when the value is not in the list. Check with `in` first.' },
        { code: `nums = ${pyList(xs)}\nprint(nums.index(${miss}))`, out: 'ValueError', alt: '-1', why: 'list.index() raises ValueError for a missing value. Lists have no find() that returns -1.' },
        { code: `word = '${s}'\nprint(word.find('${ch}'))`, out: '-1', alt: 'ValueError', why: "str.find() returns -1 when the text isn't there. str.index() would raise ValueError instead." },
        { code: `word = '${s}'\nprint(word.index('${ch}'))`, out: 'ValueError', alt: '-1', why: "str.index() raises ValueError when the text isn't there; find() is the one that returns -1." },
        { code: `nums = ${pyList(xs)}\nprint(max([n for n in nums if n > ${miss}]))`, out: 'ValueError', alt: 'None', why: 'Nothing passes the filter, so max() gets an empty list and raises ValueError: max() arg is an empty sequence. max(..., default=0) avoids it.' },
      ];
      const c = r.pick(cases);
      return {
        code: c.code,
        expected: c.out,
        distractors: [c.alt, ...errs(r, c.out, ['IndexError', 'KeyError', 'None'])],
        explanation: c.why,
      };
    },
  }),
  happens({
    id: 'pydbg-unpack',
    difficulty: 'medium',
    topic: 'error-messages',
    max: 12,
    make(r) {
      const xs = r.distinctInts(3, 1, 9);
      const kind = r.pick(['too-many', 'too-many', 'star', 'exact']);
      if (kind === 'too-many') {
        return {
          code: `a, b = ${pyList(xs)}\nprint(a + b)`,
          expected: 'ValueError',
          distractors: [xs[0] + xs[1], 'TypeError', 'IndexError'],
          explanation: 'Unpacking needs exactly one name per item. Three values into two names: ValueError: too many values to unpack.',
        };
      }
      if (kind === 'star') {
        return {
          code: `a, *rest = ${pyList(xs)}\nprint(rest)`,
          expected: pyList(xs.slice(1)),
          distractors: ['ValueError', String(xs[1]), pyList(xs)],
          explanation: 'A starred name collects whatever is left over into a list.',
        };
      }
      return {
        code: `a, b, c = ${pyList(xs)}\nprint(a + c)`,
        expected: String(xs[0] + xs[2]),
        distractors: ['ValueError', xs[0] + xs[1], xs[1] + xs[2]],
        explanation: `Three values, three names: a is ${xs[0]} and c is ${xs[2]}.`,
      };
    },
  }),
  happens({
    id: 'pydbg-shadow-builtin',
    difficulty: 'medium',
    topic: 'scope',
    max: 12,
    make(r) {
      const xs = r.distinctInts(3, 1, 9);
      const ys = r.distinctInts(2, 1, 9);
      const shadow = r.bool(0.65);
      const fn = r.pick(['sum', 'max']);
      const init = fn === 'sum' ? '0' : xs[0];
      const update = fn === 'sum' ? `    ${shadow ? fn : 'acc'} += n` : `    if n > ${shadow ? fn : 'acc'}:\n        ${shadow ? fn : 'acc'} = n`;
      const v = shadow ? fn : 'acc';
      const code = `${v} = ${init}\nfor n in ${pyList(xs)}:\n${update}\nprint(${fn}(${pyList(ys)}))`;
      const ok = fn === 'sum' ? ys[0] + ys[1] : Math.max(...ys);
      if (shadow) {
        return {
          code,
          expected: 'TypeError',
          distractors: [ok, fn === 'sum' ? xs.reduce((a, b) => a + b, 0) : Math.max(...xs), 'NameError'],
          explanation: `Naming a variable ${fn} hides the built-in function, so ${fn}(...) tries to call a number: TypeError: 'int' object is not callable. Pick another name (total, best).`,
        };
      }
      return {
        code,
        expected: String(ok),
        distractors: ['TypeError', fn === 'sum' ? xs.reduce((a, b) => a + b, 0) : Math.max(...xs), 'NameError'],
        explanation: `The loop uses its own name, acc, so the built-in ${fn}() still works.`,
      };
    },
  }),
  happens({
    id: 'pydbg-no-return',
    difficulty: 'medium',
    topic: 'edge-cases',
    max: 12,
    make(r) {
      const k = r.int(2, 5);
      const v = r.int(2, 12);
      const add = r.int(1, 9);
      const fn = r.pick(['double', 'scale', 'boost']);
      const kind = r.pick(['add', 'add', 'print', 'fixed']);
      const body = kind === 'fixed' ? `    return x * ${k}` : `    x * ${k}`;
      const tail = kind === 'print' ? `print(${fn}(${v}))` : `print(${fn}(${v}) + ${add})`;
      const code = `def ${fn}(x):\n${body}\n\n${tail}`;
      if (kind === 'add') {
        return {
          code,
          expected: 'TypeError',
          distractors: [v * k + add, v + add, 'None'],
          explanation: `The function computes x * ${k} but never returns it, so it returns None, and None + ${add} is a TypeError. Add return.`,
        };
      }
      if (kind === 'print') {
        return {
          code,
          expected: 'None',
          distractors: [v * k, v, 'TypeError'],
          explanation: 'A function without a return statement returns None. The multiplication happens and is thrown away.',
        };
      }
      return {
        code,
        expected: String(v * k + add),
        distractors: ['TypeError', 'None', v + add],
        explanation: `It returns ${v} * ${k} = ${v * k}, and adding ${add} gives ${v * k + add}.`,
      };
    },
  }),
  happens({
    id: 'pydbg-recursion-error',
    difficulty: 'hard',
    topic: 'recursion',
    max: 12,
    make(r) {
      const step = r.pick([2, 3]);
      const n = r.int(4, 20);
      const fn = r.pick(['countdown', 'unwind', 'drain']);
      const code = `def ${fn}(n):\n    if n == 0:\n        return 'done'\n    return ${fn}(n - ${step})\n\nprint(${fn}(${n}))`;
      const reaches = n % step === 0;
      return {
        code,
        expected: reaches ? 'done' : 'RecursionError',
        distractors: reaches ? ['RecursionError', 'None', '0'] : ['done', 'None', 'ValueError'],
        explanation: reaches
          ? `${n} is a multiple of ${step}, so n steps down to exactly 0 and the base case returns 'done'.`
          : `${n} is not a multiple of ${step}, so n jumps over 0 and goes negative forever. The base case n == 0 is never reached and Python stops it with RecursionError. Use n <= 0.`,
      };
    },
  }),
  happens({
    id: 'pydbg-dict-mutate',
    difficulty: 'hard',
    topic: 'mutation',
    max: 12,
    make(r) {
      const keys = r.sample(['a', 'b', 'c', 'd', 'e'], 3).sort();
      const vals = r.distinctInts(3, 1, 9);
      const kill = r.int(0, 2);
      const copy = r.bool(0.4);
      const dict = `{${keys.map((k, i) => `${pyStr(k)}: ${vals[i]}`).join(', ')}}`;
      const left = `{${keys
        .map((k, i) => [k, i])
        .filter(([, i]) => i !== kill)
        .map(([k, i]) => `${pyStr(k)}: ${vals[i]}`)
        .join(', ')}}`;
      const code = `d = ${dict}\nfor k in ${copy ? 'list(d)' : 'd'}:\n    if d[k] == ${vals[kill]}:\n        del d[k]\nprint(d)`;
      if (copy) {
        return {
          code,
          expected: left,
          distractors: ['RuntimeError', dict, 'KeyError'],
          explanation: 'list(d) takes a snapshot of the keys first, so deleting from d during the loop is safe.',
        };
      }
      return {
        code,
        expected: 'RuntimeError',
        distractors: [left, dict, 'KeyError'],
        explanation: "A dict can't change size while you iterate over it: RuntimeError: dictionary changed size during iteration. Loop over list(d) instead.",
      };
    },
  }),
  happens({
    id: 'pydbg-input-text',
    difficulty: 'easy',
    topic: 'type-errors',
    max: 16,
    make(r) {
      const v = r.int(12, 60);
      const add = r.int(1, 5);
      const name = r.pick(['age', 'count', 'year', 'level']);
      const kind = r.pick(['plus', 'plus', 'int', 'times']);
      const head = `${name} = '${v}'  # what input() returned\n`;
      if (kind === 'plus') {
        return {
          code: `${head}print(${name} + ${add})`,
          expected: 'TypeError',
          distractors: [v + add, `${v}${add}`, 'ValueError'],
          explanation: `input() always returns a string, and str + int is a TypeError. Convert first: int(${name}) + ${add}.`,
        };
      }
      if (kind === 'int') {
        return {
          code: `${head}print(int(${name}) + ${add})`,
          expected: String(v + add),
          distractors: ['TypeError', `${v}${add}`, v],
          explanation: `int() turns the text '${v}' into the number ${v}, so the sum is ${v + add}.`,
        };
      }
      return {
        code: `${head}print(${name} * 2)`,
        expected: `${v}${v}`,
        distractors: [v * 2, 'TypeError', `${v} ${v}`],
        explanation: `A string times a number repeats it, so '${v}' * 2 is '${v}${v}', not ${v * 2}. A classic bug when input() isn't converted.`,
      };
    },
  }),
  T({
    id: 'pydbg-syntax',
    difficulty: 'easy',
    topic: 'error-messages',
    max: 16,
    make(r) {
      const v = r.int(2, 30);
      const name = r.pick(['score', 'total', 'count', 'speed']);
      const word = r.pick(['ready', 'done', 'go', 'win']);
      const cases = [
        { code: `${name} = ${v}\nif ${name} > 10\n    print('${word}')`, out: 'SyntaxError', why: 'The if line is missing its colon. Python reports a SyntaxError before running anything, pointing at that line.' },
        { code: `${name} = ${v}\nif ${name} = 10:\n    print('${word}')`, out: 'SyntaxError', why: '= assigns; comparing needs ==. Assignment is not allowed inside an if condition, so this is a SyntaxError.' },
        { code: `${name} = ${v}\nprint('${word}'`, out: 'SyntaxError', why: "The bracket opened by print( is never closed: SyntaxError: '(' was never closed." },
        { code: `${name} = ${v}\nif ${name} > 1:\nprint('${word}')`, out: 'IndentationError', why: 'The body of an if must be indented. IndentationError is the kind of SyntaxError Python raises for this.' },
        { code: `${name} = ${v}\nprint('${word})`, out: 'SyntaxError', why: 'The string is never closed: SyntaxError: unterminated string literal.' },
        { code: `${name} = ${v}\nif ${name} > 1:\n    print('${word}')`, out: v > 1 ? word : 'nothing', why: 'This one is fine: a colon, an indented body and closed brackets.' },
      ];
      const c = r.pick(cases.filter((x) => x.out !== 'nothing'));
      return {
        prompt: HAPPENS,
        code: c.code,
        expected: c.out,
        distractors: c.out === 'SyntaxError' ? ['NameError', word, 'IndentationError', 'TypeError'] : c.out === 'IndentationError' ? ['SyntaxError', word, 'NameError'] : ['SyntaxError', 'IndentationError', 'NameError'],
        explanation: c.why,
        // The whole program is compiled first, as `python main.py` would, so a
        // syntax error is caught before any line runs.
        verify: { language: 'python', code: `SRC = ${lit(c.code)}\ntry:\n    exec(compile(SRC, 'main.py', 'exec'))\nexcept Exception as e:\n    print(type(e).__name__)` },
      };
    },
  }),
  happens({
    id: 'pydbg-case-sensitive',
    difficulty: 'easy',
    topic: 'string-bugs',
    max: 14,
    make(r) {
      const s = r.pick(NAMES);
      const cap = s[0].toUpperCase() + s.slice(1);
      const kind = r.pick(['name', 'eq', 'lower', 'in']);
      if (kind === 'name') {
        return {
          code: `User = '${cap}'\nprint(user)`,
          expected: 'NameError',
          distractors: [cap, s, 'None'],
          explanation: "Names are case-sensitive: User and user are different variables, and user was never defined. NameError: name 'user' is not defined.",
        };
      }
      if (kind === 'eq') {
        return {
          code: `typed = '${cap}'\nprint(typed == '${s}')`,
          expected: 'False',
          distractors: ['True', 'TypeError', s],
          explanation: `String comparison is exact, so '${cap}' and '${s}' differ by one capital letter. Compare typed.lower() == '${s}' to ignore case.`,
        };
      }
      if (kind === 'lower') {
        return {
          code: `typed = '${cap}'\nprint(typed.lower() == '${s}')`,
          expected: 'True',
          distractors: ['False', 'TypeError', cap],
          explanation: 'lower() makes both sides the same case before comparing.',
        };
      }
      return {
        code: `names = ['${s}', 'zed']\nprint('${cap}' in names)`,
        expected: 'False',
        distractors: ['True', 'ValueError', '0'],
        explanation: `in looks for an exactly equal item, and '${cap}' is not equal to '${s}'.`,
      };
    },
  }),
  T({
    id: 'pydbg-except-order',
    difficulty: 'hard',
    topic: 'exceptions',
    max: 14,
    make(r) {
      const raisers = [
        { code: "int('x')", type: 'ValueError' },
        { code: "{}['k']", type: 'KeyError' },
        { code: '[][0]', type: 'IndexError' },
        { code: '1 / 0', type: 'ZeroDivisionError' },
      ];
      const raiser = r.pick(raisers);
      const other = r.pick(raisers.filter((x) => x !== raiser));
      const kind = r.pick(['general-first', 'specific-first', 'mismatch']);
      const [first, second] = {
        'general-first': ['Exception', raiser.type],
        'specific-first': [raiser.type, 'Exception'],
        mismatch: [other.type, 'Exception'],
      }[kind];
      const say = (t) => (t === 'Exception' ? 'general' : t.replace('Error', '').toLowerCase());
      const code = `try:\n    value = ${raiser.code}\nexcept ${first}:\n    print('${say(first)}')\nexcept ${second}:\n    print('${say(second)}')`;
      const out = kind === 'specific-first' ? say(raiser.type) : 'general';
      return {
        code,
        expected: out,
        distractors: [out === 'general' ? say(raiser.type) : 'general', `general ${say(raiser.type)}`, raiser.type, say(other.type)],
        explanation:
          kind === 'general-first'
            ? `except clauses are tried top to bottom and the first match wins. ${raiser.type} is an Exception, so the general clause catches it and the specific one below can never run. Put specific clauses first.`
            : kind === 'specific-first'
              ? `${raiser.code} raises ${raiser.type}, which matches the first clause, so only that one runs.`
              : `${raiser.code} raises ${raiser.type}, not ${other.type}, so the first clause doesn't match and the general one catches it.`,
      };
    },
  }),
  T({
    id: 'pydbg-class-attr',
    difficulty: 'hard',
    topic: 'mutation',
    max: 14,
    make(r) {
      const cls = r.pick(['Cart', 'Team', 'Inbox', 'Bag']);
      const field = r.pick(['items', 'members', 'notes']);
      const v = r.int(1, 9);
      const fixed = r.bool(0.4);
      const body = fixed ? `    def __init__(self):\n        self.${field} = []\n\n` : `    ${field} = []\n\n`;
      const code = `class ${cls}:\n${body}    def add(self, x):\n        self.${field}.append(x)\n\na = ${cls}()\nb = ${cls}()\na.add(${v})\nprint(b.${field})`;
      return {
        code,
        expected: fixed ? '[]' : `[${v}]`,
        distractors: fixed ? [`[${v}]`, 'None', 'AttributeError'] : ['[]', 'None', 'AttributeError'],
        explanation: fixed
          ? 'Each object gets its own list in __init__, so adding to a leaves b empty.'
          : `${field} = [] in the class body is a class attribute: one list shared by every ${cls}. self.${field}.append changes that shared list, so b sees a's item. Create the list in __init__.`,
      };
    },
  }),
];

// --------------------------------------------------- what does the bug print
const printing = [
  T({
    id: 'pydbg-or-always-true',
    difficulty: 'easy',
    topic: 'logic-errors',
    max: 16,
    make(r) {
      const [a, b, c] = r.sample(['red', 'blue', 'green', 'black', 'white', 'pink'], 3);
      const [yes, no] = r.pick([
        ['warm', 'other'],
        ['match', 'no match'],
        ['yes', 'no'],
      ]);
      const kind = r.pick(['or-string', 'or-string', 'in', 'or-both']);
      const cond = { 'or-string': `color == ${pyStr(a)} or ${pyStr(b)}`, in: `color in (${pyStr(a)}, ${pyStr(b)})`, 'or-both': `color == ${pyStr(a)} or color == ${pyStr(b)}` }[kind];
      const code = `color = ${pyStr(c)}\nif ${cond}:\n    print(${pyStr(yes)})\nelse:\n    print(${pyStr(no)})`;
      const out = kind === 'or-string' ? yes : no;
      return {
        code,
        expected: out,
        distractors: [out === yes ? no : yes, 'TypeError', 'False'],
        explanation:
          kind === 'or-string'
            ? `This reads as (color == '${a}') or '${b}'. The left side is False, so the result is '${b}', a non-empty string, which is truthy. The condition is always true. Write color in ('${a}', '${b}').`
            : `'${c}' is neither '${a}' nor '${b}', so the condition is False.`,
      };
    },
  }),
  T({
    id: 'pydbg-range-off-by-one',
    difficulty: 'easy',
    topic: 'off-by-one',
    max: 18,
    make(r) {
      const a = r.int(0, 3);
      const b = a + r.int(3, 7);
      const kind = r.pick(['len', 'list', 'last']);
      const xs = [];
      for (let i = a; i < b; i++) xs.push(i);
      if (kind === 'len') {
        return {
          prompt: `This loop was meant to run for ${a} through ${b}. How many times does it run?`,
          code: `count = 0\nfor i in range(${a}, ${b}):\n    count += 1\nprint(count)`,
          expected: String(b - a),
          distractors: [b - a + 1, b, b - a - 1],
          explanation: `range(${a}, ${b}) stops before ${b}: it runs ${b} - ${a} = ${b - a} times. To include ${b}, use range(${a}, ${b + 1}).`,
        };
      }
      if (kind === 'list') {
        return {
          code: `print(list(range(${a}, ${b})))`,
          expected: pyList(xs),
          distractors: [pyList([...xs, b]), pyList(xs.slice(1).concat(b)), pyList(xs.slice(1))],
          explanation: `range includes its start (${a}) and excludes its end (${b}).`,
        };
      }
      return {
        code: `last = None\nfor i in range(${a}, ${b}):\n    last = i\nprint(last)`,
        expected: String(b - 1),
        distractors: [b, b - 2, a],
        explanation: `The last value range(${a}, ${b}) gives is ${b - 1}, one less than the end.`,
      };
    },
  }),
  T({
    id: 'pydbg-slice-off-by-one',
    difficulty: 'easy',
    topic: 'off-by-one',
    max: 18,
    make(r) {
      const s = r.pick(['debugger', 'breakpoint', 'traceback', 'exception', 'variable', 'function', 'iterator']);
      const k = r.int(2, 4);
      const kind = r.pick(['head', 'tail', 'last', 'drop-last']);
      const cases = {
        head: { code: `print(word[0:${k}])`, out: s.slice(0, k), alts: [s.slice(0, k + 1), s.slice(1, k + 1), s.slice(0, k - 1)], why: `word[0:${k}] takes indexes 0 to ${k - 1}: ${k} characters. The end index is not included.` },
        tail: { code: `print(word[${k}:])`, out: s.slice(k), alts: [s.slice(k - 1), s.slice(k + 1), s.slice(0, k)], why: `word[${k}:] starts at index ${k} (the ${k + 1}th character) and runs to the end.` },
        last: { code: 'print(word[len(word) - 1])', out: s.at(-1), alts: ['IndexError', s.at(-2), s[0]], why: 'The last index is len(word) - 1, because indexes start at 0. word[-1] says the same thing more simply.' },
        'drop-last': { code: 'print(word[:-1])', out: s.slice(0, -1), alts: [s.at(-1), s.slice(1), s], why: '[:-1] means everything except the last character.' },
      };
      const c = cases[kind];
      return {
        code: `word = '${s}'\n${c.code}`,
        expected: c.out,
        distractors: c.alts,
        explanation: c.why,
      };
    },
  }),
  T({
    id: 'pydbg-alias',
    difficulty: 'easy',
    topic: 'mutation',
    max: 16,
    make(r) {
      const xs = r.distinctInts(3, 1, 9);
      const v = r.int(10, 40);
      const kind = r.pick(['alias', 'alias', 'slice', 'plus']);
      const make = { alias: 'b = a\nb.append', slice: 'b = a[:]\nb.append', plus: 'b = a + []\nb.append' }[kind];
      const code = `a = ${pyList(xs)}\n${make}(${v})\nprint(a)`;
      const changed = pyList([...xs, v]);
      return {
        code,
        expected: kind === 'alias' ? changed : pyList(xs),
        distractors: kind === 'alias' ? [pyList(xs), 'None', `[${v}]`] : [changed, 'None', `[${v}]`],
        explanation:
          kind === 'alias'
            ? 'b = a does not copy the list; it gives the same list a second name. Appending through b changes a too. Copy with a[:] or a.copy().'
            : 'This makes a new list, so changing b leaves a alone.',
      };
    },
  }),
  T({
    id: 'pydbg-str-immutable',
    difficulty: 'easy',
    topic: 'string-bugs',
    max: 16,
    make(r) {
      const s = r.pick(NAMES);
      const kind = r.pick(['upper', 'upper', 'replace', 'assigned', 'strip']);
      const cases = {
        upper: { code: 'name.upper()', out: s, alt: s.toUpperCase(), why: 'Strings never change in place. upper() returns a new string, which is thrown away here; name still holds the original. Write name = name.upper().' },
        replace: { code: "name.replace('a', '@')", out: s, alt: s.replaceAll('a', '@'), why: 'replace() returns a new string and leaves name unchanged. Assign the result back.' },
        assigned: { code: 'name = name.upper()', out: s.toUpperCase(), alt: s, why: 'The new upper-case string is stored back in name.' },
        strip: { code: `name = '  ' + name\nname.strip()`, out: `  ${s}`, alt: s, why: 'strip() returns a trimmed copy; without assigning it, name keeps its spaces.' },
      };
      const c = cases[kind];
      if (kind === 'replace' && !s.includes('a')) return null;
      return {
        prompt: kind === 'strip' ? 'What does this print? (Spaces matter.)' : undefined,
        code: `name = '${s}'\n${c.code}\nprint(${kind === 'strip' ? 'repr(name)' : 'name'})`,
        expected: kind === 'strip' ? `'  ${s}'` : c.out,
        distractors: kind === 'strip' ? [`'${s}'`, `' ${s}'`, 'None'] : [c.alt, 'None', s.toUpperCase() === c.out ? s : s[0].toUpperCase() + s.slice(1)],
        explanation: c.why,
      };
    },
  }),
  T({
    id: 'pydbg-remove-while-iterating',
    difficulty: 'medium',
    topic: 'mutation',
    max: 16,
    make(r) {
      const n = r.int(4, 6);
      const xs = r.distinctInts(n, 1, 30);
      const even = r.bool();
      const test = (x) => (even ? x % 2 === 0 : x % 2 === 1);
      // Two matches side by side: the second is always the one skipped.
      const p = r.int(0, n - 2);
      for (const i of [p, p + 1]) if (!test(xs[i])) xs[i] += 1;
      if (new Set(xs).size !== n) return null;
      // Python's list iterator walks an index; remove() shifts the rest left under it.
      const a = [...xs];
      for (let i = 0; i < a.length; i++) {
        if (test(a[i])) {
          a.splice(i, 1);
          i--; // undo for the splice…
          i++; // …but the iterator still moves on, skipping the next item
        }
      }
      const intended = xs.filter((x) => !test(x));
      if (pyList(a) === pyList(intended)) return null;
      return {
        prompt: `This should remove every ${even ? 'even' : 'odd'} number. What does it actually print?`,
        code: `nums = ${pyList(xs)}\nfor n in nums:\n    if n % 2 == ${even ? 0 : 1}:\n        nums.remove(n)\nprint(nums)`,
        expected: pyList(a),
        distractors: [pyList(intended), pyList(xs), 'RuntimeError'],
        explanation: `Removing an item shifts everything after it one place left, but the loop still moves on to the next index, so the item right after each removed one is skipped. Build a new list instead: [n for n in nums if n % 2 != ${even ? 0 : 1}].`,
      };
    },
  }),
  T({
    id: 'pydbg-float-equal',
    difficulty: 'medium',
    topic: 'floats',
    max: 14,
    make(r) {
      const pairs = [
        [0.1, 0.2],
        [0.1, 0.7],
        [0.2, 0.4],
        [0.3, 0.6],
        [0.7, 0.1],
        [0.4, 0.2],
        [1.1, 2.2],
      ];
      const [x, y] = r.pick(pairs);
      const want = Math.round((x + y) * 10) / 10;
      const kind = r.pick(['eq', 'eq', 'print', 'round']);
      if (kind === 'print') {
        const out = pyFloat(x + y);
        if (out === pyFloat(want)) return null;
        return {
          code: `print(${x} + ${y})`,
          expected: out,
          distractors: [pyFloat(want), 'True', `${pyFloat(want)}0001`],
          explanation: `${x} and ${y} can't be stored exactly in binary, so their sum is a tiny bit off: ${out}.`,
        };
      }
      const exact = x + y === want;
      if (kind === 'eq') {
        if (exact) return null;
        return {
          code: `print(${x} + ${y} == ${want})`,
          expected: 'False',
          distractors: ['True', pyFloat(want), 'TypeError'],
          explanation: `${x} + ${y} is really ${pyFloat(x + y)}, so it is not exactly equal to ${want}. Compare floats with math.isclose(), or round first.`,
        };
      }
      return {
        code: `print(round(${x} + ${y}, 2) == ${want})`,
        expected: 'True',
        distractors: ['False', pyFloat(want), 'TypeError'],
        explanation: `Rounding to 2 places removes the tiny binary error, so the comparison is True.`,
      };
    },
  }),
  T({
    id: 'pydbg-string-numbers',
    difficulty: 'medium',
    topic: 'string-bugs',
    max: 14,
    make(r) {
      const a = r.int(2, 9);
      const b = r.int(10, 99);
      const kind = r.pick(['lt', 'max', 'sorted', 'plus']);
      if (kind === 'lt') {
        return {
          code: `print('${b}' < '${a}')`,
          expected: String(b) < String(a) ? 'True' : 'False',
          distractors: [String(b) < String(a) ? 'False' : 'True', 'TypeError', 'None'],
          explanation: `Strings compare character by character, like a dictionary: '${String(b)[0]}' vs '${a}' decides it. Numbers stored as text sort wrongly; convert with int() first.`,
        };
      }
      if (kind === 'max') {
        const out = String(b) > String(a) ? b : a;
        return {
          code: `print(max(['${a}', '${b}']))`,
          expected: String(out),
          distractors: [String(out === b ? a : b), 'TypeError', `['${a}', '${b}']`],
          explanation: `max() on strings compares them as text, so '${out}' wins (first characters '${String(a)[0]}' vs '${String(b)[0]}'). Use max(..., key=int) or convert first.`,
        };
      }
      if (kind === 'sorted') {
        const xs = [String(b), String(a), String(b * 10 + r.int(0, 9))];
        const sorted = [...xs].sort();
        const numeric = [...xs].sort((p, q) => Number(p) - Number(q));
        if (pyStrs(sorted) === pyStrs(numeric)) return null;
        return {
          code: `print(sorted(${pyStrs(xs)}))`,
          expected: pyStrs(sorted),
          distractors: [pyStrs(numeric), pyStrs(xs), 'TypeError'],
          explanation: 'Text sorts character by character, so a longer number can come before a shorter one. sorted(xs, key=int) sorts them as numbers.',
        };
      }
      return {
        code: `x = '${a}'\ny = '${b}'\nprint(x + y)`,
        expected: `${a}${b}`,
        distractors: [String(a + b), 'TypeError', `${a} ${b}`],
        explanation: 'Both are strings, so + joins them instead of adding. input() always returns a string; convert with int() before doing arithmetic.',
      };
    },
  }),
  T({
    id: 'pydbg-floor-negative',
    difficulty: 'medium',
    topic: 'floats',
    max: 14,
    make(r) {
      const a = r.int(5, 29);
      const b = r.int(2, 4);
      if (a % b === 0) return null;
      const kind = r.pick(['floordiv', 'int-div', 'mod']);
      const floor = Math.floor(-a / b);
      const trunc = Math.trunc(-a / b);
      const mod = ((-a % b) + b) % b;
      if (kind === 'floordiv') {
        return {
          code: `print(-${a} // ${b})`,
          expected: String(floor),
          distractors: [trunc, -floor, pyFloat(-a / b)],
          explanation: `// rounds down, toward minus infinity, not toward zero. -${a} / ${b} is ${pyFloat(-a / b)}, and rounding down gives ${floor}.`,
        };
      }
      if (kind === 'int-div') {
        return {
          code: `print(int(-${a} / ${b}))`,
          expected: String(trunc),
          distractors: [floor, -trunc, pyFloat(-a / b)],
          explanation: `int() cuts the fraction off, toward zero, so int(${pyFloat(-a / b)}) is ${trunc}. That differs from -${a} // ${b}, which is ${floor}.`,
        };
      }
      return {
        code: `print(-${a} % ${b})`,
        expected: String(mod),
        distractors: [-(a % b), a % b, 0],
        explanation: `In Python the result of % has the sign of the divisor, so -${a} % ${b} is ${mod} (because ${floor} * ${b} + ${mod} = -${a}). In C, Java or JavaScript it would be ${-(a % b)}.`,
      };
    },
  }),
  T({
    id: 'pydbg-falsy-zero',
    difficulty: 'medium',
    topic: 'edge-cases',
    max: 12,
    make(r) {
      const fn = r.pick(['describe', 'show', 'report']);
      const what = r.pick(['items', 'points', 'tickets', 'errors']);
      const v = r.bool(0.6) ? 0 : r.int(1, 9);
      const fixed = r.bool(0.35);
      const cond = fixed ? 'count is None' : 'not count';
      const code = `def ${fn}(count=None):\n    if ${cond}:\n        return 'missing'\n    return f'{count} ${what}'\n\nprint(${fn}(${v}))`;
      const out = !fixed && v === 0 ? 'missing' : `${v} ${what}`;
      return {
        code,
        expected: out,
        distractors: [out === 'missing' ? `0 ${what}` : 'missing', 'None', `count ${what}`],
        explanation:
          !fixed && v === 0
            ? "0 is falsy, so `not count` treats a real count of zero as if nothing was passed. Test `count is None` when only None means 'missing'."
            : fixed
              ? `\`count is None\` is only true when nothing was passed, so ${v} is reported as a real value.`
              : `${v} is truthy, so it skips the 'missing' branch.`,
      };
    },
  }),
  T({
    id: 'pydbg-finally',
    difficulty: 'hard',
    topic: 'exceptions',
    multiline: true,
    max: 12,
    make(r) {
      const [a, b] = r.sample(['try', 'done', 'ok', 'saved', 'body'], 2);
      const word = r.pick(['cleanup', 'closing', 'finally ran']);
      const override = r.bool(0.4);
      const code = `def run():\n    try:\n        return '${a}'\n    finally:\n        print('${word}')${override ? `\n        return '${b}'` : ''}\n\nprint(run())`;
      return {
        code,
        expected: `${word} ${override ? b : a}`,
        distractors: override ? [`${word} ${a}`, `${b} ${word}`, b] : [a, `${a} ${word}`, word],
        explanation: override
          ? `finally always runs before the function leaves, and a return inside finally replaces the one from try, so '${a}' is lost. That silently swallows results and even exceptions: avoid return in finally.`
          : `The return value '${a}' is ready, but finally runs first and prints '${word}'. Then the caller prints '${a}'.`,
      };
    },
  }),
  T({
    id: 'pydbg-swallowed',
    difficulty: 'hard',
    topic: 'exceptions',
    max: 14,
    make(r) {
      const inputs = [
        { s: String(r.int(2, 40)), v: null },
        { s: r.pick(['x', 'n/a', 'ten', '']), v: 0 },
        { s: `${r.int(1, 9)}.0`, v: 0 },
        { s: ` ${r.int(1, 9)}`, v: null },
        { s: `-${r.int(1, 9)}`, v: null },
      ];
      for (const i of inputs) if (i.v === null) i.v = parseInt(i.s.trim(), 10);
      const chosen = r.sample(inputs, 3);
      const total = chosen.reduce((n, i) => n + i.v, 0);
      const naive = chosen.reduce((n, i) => n + (Number.isNaN(Number(i.s)) || i.s === '' ? 0 : Math.trunc(Number(i.s))), 0);
      return {
        code: `def parse(s):\n    try:\n        return int(s)\n    except ValueError:\n        return 0\n\nprint(${chosen.map((i) => `parse('${i.s}')`).join(' + ')})`,
        expected: String(total),
        distractors: [naive, 'ValueError', total + 1, chosen.length],
        explanation: `int() accepts a whole number with an optional sign and spaces around it, so this adds up to ${total}. Decimals like '3.0', words and '' raise ValueError, which is quietly turned into 0. Returning a default without a word hides bad input: log it, or let it fail.`,
      };
    },
  }),
  T({
    id: 'pydbg-shallow-copy',
    difficulty: 'hard',
    topic: 'mutation',
    max: 12,
    make(r) {
      const a = r.distinctInts(2, 1, 9);
      const b = r.distinctInts(2, 1, 9);
      const v = r.int(10, 50);
      const kind = r.pick(['inner', 'inner', 'outer', 'deep']);
      const grid = `[${pyList(a)}, ${pyList(b)}]`;
      const changedInner = `[${pyList([v, a[1]])}, ${pyList(b)}]`;
      const head = kind === 'deep' ? `import copy\ngrid = ${grid}\nclone = copy.deepcopy(grid)\n` : `grid = ${grid}\nclone = grid.copy()\n`;
      const change = kind === 'outer' ? `clone[0] = [${v}, ${v}]` : `clone[0][0] = ${v}`;
      const out = kind === 'inner' ? changedInner : grid;
      return {
        code: `${head}${change}\nprint(grid)`,
        expected: out,
        distractors: [out === grid ? changedInner : grid, `[[${v}, ${v}], ${pyList(b)}]`, 'None'],
        explanation:
          kind === 'inner'
            ? 'copy() is shallow: the outer list is new, but both lists still hold the same inner lists. Changing clone[0][0] changes grid[0][0]. copy.deepcopy() copies the inner lists too.'
            : kind === 'outer'
              ? 'Replacing clone[0] with a new list only changes the copy; grid still points to its own inner list.'
              : 'deepcopy() copies the inner lists too, so the two grids share nothing.',
      };
    },
  }),
  T({
    id: 'pydbg-fromkeys-shared',
    difficulty: 'hard',
    topic: 'mutation',
    max: 12,
    make(r) {
      const keys = r.sample(['a', 'b', 'c', 'x', 'y'], 2).sort();
      const v = r.int(1, 9);
      const fixed = r.bool(0.35);
      const make = fixed ? `{k: [] for k in ${pyStrs(keys)}}` : `dict.fromkeys(${pyStrs(keys)}, [])`;
      const shared = `{${keys.map((k) => `${pyStr(k)}: [${v}]`).join(', ')}}`;
      const own = `{${pyStr(keys[0])}: [${v}], ${pyStr(keys[1])}: []}`;
      return {
        code: `groups = ${make}\ngroups[${pyStr(keys[0])}].append(${v})\nprint(groups)`,
        expected: fixed ? own : shared,
        distractors: [fixed ? shared : own, `{${pyStr(keys[0])}: [${v}]}`, 'TypeError'],
        explanation: fixed
          ? 'The comprehension runs [] once per key, so every key gets its own list.'
          : "fromkeys() puts the very same list object under every key, so appending through one key shows up under all of them. Use {k: [] for k in keys}.",
      };
    },
  }),
];

export const pythonDebug = [
  bugQuestion('line', 'easy'),
  bugQuestion('fix', 'easy'),
  bugQuestion('line', 'medium'),
  bugQuestion('fix', 'medium'),
  bugQuestion('line', 'hard'),
  bugQuestion('fix', 'hard'),
  ...happening,
  ...printing,
];
