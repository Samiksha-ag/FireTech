// Debugging notes, part 1: reading errors, logic, types, habits, edge cases, state, scope, exceptions, numbers and text.
export default {
  'error-messages': {
    icon: '🚨',
    title: 'Reading error messages',
    summary: 'An error message is a clue, not an insult. It tells you what went wrong, where, and often why.',
    sections: [
      {
        heading: 'Read from the bottom (Python) or top (JS)',
        text: 'A traceback lists the chain of calls. In Python the last line is the actual error and the line just above shows where it happened. In JavaScript the first line is the error and the lines under it show the call chain. Find the first line that is in your own code.',
        example: 'A doctor\'s report: skip the long list of tests and look at the diagnosis line first, then check which test showed it.',
        code: 'Traceback (most recent call last):\n  File "app.py", line 12, in <module>\n    total = add_marks(scores)\n  File "app.py", line 4, in add_marks\n    return s + m\nTypeError: unsupported operand type(s) for +: \'int\' and \'str\'',
      },
      {
        heading: 'The usual suspects',
        text: [
          '`NameError` / `ReferenceError`: a name that does not exist (typo, or used before it was defined).',
          '`TypeError`: the wrong kind of value (adding a number to text, calling something that is not a function).',
          '`IndexError` / `KeyError`: asking for a position or key that is not there.',
          '`SyntaxError`: the code is not valid (a missing bracket or colon), often reported on the line after the real mistake.',
        ],
      },
    ],
    remember: ['Read the whole message slowly.', 'Find the first line from your own file.', 'Search the exact error text if stuck.'],
    mistakes: ['Ignoring the message and changing random lines.', 'Fixing only the symptom line instead of where the bad value came from.'],
  },

  'off-by-one': {
    icon: '1️⃣',
    title: 'Off-by-one errors',
    summary: 'An off-by-one error is a loop or index that goes one step too far or stops one step too early. It is the most common bug in programming.',
    sections: [
      {
        heading: 'Where they hide',
        text: 'Indexes start at 0, so the last index is `len - 1`. Ranges usually exclude the end. Mixing up `<` and `<=` adds or drops one item.',
        example: 'A 100-metre fence with a post every 10 metres needs 11 posts, not 10. Counting gaps instead of posts is the classic off-by-one.',
        code: 'a = [10, 20, 30]\nfor i in range(len(a) + 1):   # bug: goes to index 3\n    print(a[i])                # IndexError on the last round\n\nfor i in range(len(a)):       # correct: 0, 1, 2',
      },
      {
        heading: 'How to catch them',
        text: 'Test the smallest cases by hand: empty list, one item, two items. Check the first and the last iteration of every loop.',
      },
    ],
    remember: ['Last index = length − 1.', '`range(a, b)` stops before b.', 'Check the first and last loop rounds.'],
    mistakes: ['Writing `<=` in `for (let i = 0; i <= arr.length; i++)`.'],
  },

  'logic-errors': {
    icon: '🔀',
    title: 'Wrong conditions',
    summary: 'A logic error runs without crashing but gives the wrong answer, usually because an `if` condition does not mean what you thought.',
    sections: [
      {
        heading: 'Common traps',
        text: [
          '`and` vs `or` mixed up.',
          '`if x == 1 or 2` is always true; write `x == 1 or x == 2`.',
          'Checking conditions in the wrong order, so a broad case catches everything before the special case.',
          'Negating a compound condition wrongly: not (A and B) is (not A) or (not B).',
        ],
        example: 'A shop rule "discount for students and seniors" written as `student and senior` would only give it to senior students, which is almost nobody.',
        code: 'def grade(m):\n    if m >= 40: return "Pass"\n    if m >= 90: return "Distinction"   # never reached!\n    return "Fail"',
      },
      {
        heading: 'How to find them',
        text: 'Print or inspect the values right before the condition, and say the condition out loud in plain words. Write a test for each branch.',
      },
    ],
    remember: ['Most specific checks first.', 'Brackets make complex conditions clear.', 'Test every branch.'],
    mistakes: ['Assuming the code is right because it did not crash.'],
  },

  'type-errors': {
    icon: '🏷',
    title: 'Types and conversions',
    summary: 'Many bugs come from a value being a different type than you expect: text instead of a number, None instead of a list.',
    sections: [
      {
        heading: 'Input is text',
        text: 'Anything from a form, a file, the command line or a URL arrives as a string. "10" > "9" is false when compared as text, because "1" comes before "9".',
        example: 'Treating a roll number "007" as a number turns it into 7 and loses the zeros; treating marks "45" as text means sorting puts 100 before 45.',
        code: 'age = input("Age: ")        # "18" (a string)\nage + 1                     # TypeError\nint(age) + 1                # 19',
      },
      {
        heading: 'None / null / undefined',
        text: 'A function that sometimes returns nothing gives `None` (Python) or `undefined` (JS). Calling a method on it crashes: "\'NoneType\' object has no attribute…" or "Cannot read properties of undefined".',
        code: 'user = find_user(42)        # may return None\nprint(user.name)            # crash if not found\nif user is not None:\n    print(user.name)',
      },
    ],
    remember: ['Convert input explicitly.', 'Check for None/undefined before use.', 'Print `type(x)` or `typeof x` when unsure.'],
    mistakes: ['Silently converting bad input and continuing with garbage.'],
  },

  'debugging-process': {
    icon: '🕵',
    title: 'Debugging habits',
    summary: 'Debugging is a method, not luck: reproduce the bug, narrow it down, form a guess, test it, fix it, and check it stays fixed.',
    sections: [
      {
        heading: 'The steps',
        text: [
          '1. Reproduce: find exact steps that make it happen every time.',
          '2. Narrow down: which input, which function, which line? Cut the problem in half again and again.',
          '3. Hypothesise: "I think x is None here because…".',
          '4. Test the guess with a print, a breakpoint or a small test.',
          '5. Fix the cause, then add a test so it never comes back.',
        ],
        example: 'A detective: gather facts, list suspects, test each alibi. They do not arrest the first person they see.',
      },
      {
        heading: 'Rubber duck debugging',
        text: 'Explain the code line by line to someone, or even to a rubber duck. Saying what each line should do often reveals where it does something else.',
      },
      {
        heading: 'Change one thing at a time',
        text: 'If you change five things at once and it works, you do not know which one fixed it, or which one broke something else.',
      },
    ],
    remember: ['Reproduce first.', 'Binary-search the problem.', 'One change at a time.'],
    mistakes: ['Guessing and editing randomly for an hour.', 'Fixing it and not writing a test.'],
  },

  'edge-cases': {
    icon: '🧱',
    title: 'Empty and missing values',
    summary: 'Edge cases are the unusual inputs at the boundaries: empty lists, zero, one item, negatives, huge numbers, missing fields. Most crashes happen there.',
    sections: [
      {
        heading: 'The checklist',
        text: 'Empty input, a single element, all the same values, negatives and zero, the maximum size, duplicates, missing or null fields, and special characters or emoji in text.',
        example: 'A lift that works for 1 to 8 people should also be tested with 0 people (does the door still close?) and 9 people (does the alarm ring?).',
        code: 'def average(xs):\n    return sum(xs) / len(xs)   # crashes on []\n\ndef average(xs):\n    if not xs:\n        return 0\n    return sum(xs) / len(xs)',
      },
      {
        heading: 'Guard clauses',
        text: 'Handle the special cases at the top of the function and return early. The main logic below can then assume clean input.',
      },
    ],
    remember: ['Test empty, one, many.', 'Check divisions for zero.', 'Missing fields are normal in real data.'],
    mistakes: ['`max([])` and `arr[0]` on an empty list.'],
  },

  mutation: {
    icon: '🧬',
    title: 'Shared and mutable state',
    summary: 'When two parts of the code hold the same list or object, a change through one quietly changes it for the other. These bugs feel like magic until you see the sharing.',
    sections: [
      {
        heading: 'How it happens',
        text: 'Assigning or passing a list/object shares it; it does not copy it. A function that sorts or appends to its argument changes the caller\'s data too.',
        example: 'Two flatmates sharing one fridge: one finishes the milk, and the other is surprised it is gone. There was only ever one carton.',
        code: 'def top3(scores):\n    scores.sort(reverse=True)   # changes the caller\'s list!\n    return scores[:3]\n\ndef top3(scores):\n    return sorted(scores, reverse=True)[:3]   # safe',
      },
      {
        heading: 'Fixes',
        text: 'Copy when you need an independent version, prefer functions that return new values, and in React always create new arrays/objects for state.',
      },
    ],
    remember: ['Assignment shares, copying is explicit.', 'Avoid changing function arguments.', 'Immutable data means fewer surprises.'],
    mistakes: ['Default arguments like `def f(x=[])` shared between calls.'],
  },

  scope: {
    icon: '🔭',
    title: 'Scope and names',
    summary: 'Scope bugs happen when a name refers to a different variable than you think: a shadowed variable, a global, or a loop variable captured late.',
    sections: [
      {
        heading: 'Shadowing',
        text: 'A local variable with the same name as an outer one hides the outer one. Updating the local does nothing to the outer value.',
        example: 'Two students named Rahul in one class: the teacher says "Rahul, come here" and the wrong one stands up.',
        code: 'total = 0\ndef add(x):\n    total = total + x   # UnboundLocalError in Python\n\nlist = [1, 2]           # shadows the built-in list()\nlist("abc")             # TypeError',
      },
      {
        heading: 'Late binding in loops',
        text: 'Callbacks created in a loop may all see the loop variable\'s final value. In JS use `let` in the loop; in Python bind it as a default argument.',
      },
    ],
    remember: ['Do not reuse built-in names (`list`, `str`, `id`).', 'Avoid globals; pass values in and return them.', 'Prefer `let`/`const` in JS.'],
    mistakes: ['Expecting a function to change an outer variable without returning it.'],
  },

  exceptions: {
    icon: '🧯',
    title: 'Handling exceptions',
    summary: 'Exceptions signal that something went wrong. Catch them where you can actually do something useful; let the rest show up loudly.',
    sections: [
      {
        heading: 'try / except / finally',
        text: 'Wrap only the risky line. Catch the specific error you expect. `finally` runs whether or not there was an error, which is good for closing files and connections.',
        example: 'A fire extinguisher is for the kitchen where fires can start, used for the fire in front of you. You do not spray the whole house "just in case".',
        code: 'try:\n    n = int(text)\nexcept ValueError:\n    print("Please type a number")\nfinally:\n    log("parsed input")',
      },
      {
        heading: 'Do not swallow errors',
        text: 'An empty `except: pass` or `catch (e) {}` hides bugs: the program continues with bad data and fails later somewhere confusing. At minimum, log the error with its details.',
        code: 'try:\n    save(order)\nexcept Exception:\n    pass          # bug hidden forever',
      },
    ],
    remember: ['Catch specific exceptions.', 'Log what you catch.', 'Fail fast on things you cannot handle.'],
    mistakes: ['Catching everything and showing "Something went wrong" with no log.', 'Using exceptions for normal control flow.'],
  },

  floats: {
    icon: '🔢',
    title: 'Floating-point numbers',
    summary: 'Decimals are stored in binary and many cannot be stored exactly. Small rounding errors appear and add up.',
    sections: [
      {
        heading: 'Why 0.1 + 0.2 ≠ 0.3',
        text: '0.1 in binary repeats forever, like 1/3 in decimal, so the computer stores a very close approximation. Adding two approximations gives a tiny error.',
        example: 'Splitting ₹100 three ways gives ₹33.33 each, and one paisa goes missing. Computers face the same problem with 0.1.',
        code: '0.1 + 0.2              # 0.30000000000000004\n0.1 + 0.2 == 0.3       # False\nabs((0.1 + 0.2) - 0.3) < 1e-9   # True\nimport math; math.isclose(0.1 + 0.2, 0.3)',
      },
      {
        heading: 'Money and exact values',
        text: 'Store money as whole paise (integers) or use a decimal type (`Decimal` in Python). Round only when displaying.',
      },
      {
        heading: 'Other number bugs',
        text: 'Integer overflow in Java/C++ when values pass ~2.1 billion, division by zero, and NaN spreading silently through calculations.',
      },
    ],
    remember: ['Never compare floats with `==`.', 'Money in integers or Decimal.', 'Use a tolerance for comparisons.'],
    mistakes: ['Adding 0.1 in a loop 10 times and expecting exactly 1.0.'],
  },

  'string-bugs': {
    icon: '🔡',
    title: 'Text and string bugs',
    summary: 'Text looks simple but hides traps: invisible spaces, upper vs lower case, line endings, encodings and emoji.',
    sections: [
      {
        heading: 'Invisible differences',
        text: 'A trailing space or newline makes "Riya" and "Riya " different. Windows files end lines with `\\r\\n`, Linux with `\\n`. Trim and normalise before comparing.',
        example: 'A login fails because the phone keyboard added a space after the email address. To a person it looks the same; to the computer it is different.',
        code: 'name = input().strip().lower()\nif name == "riya": ...',
      },
      {
        heading: 'Encodings and emoji',
        text: 'Always read and write files as UTF-8. Some characters (like many emoji) take two units in JavaScript strings, so `.length` and slicing can cut them in half.',
      },
    ],
    remember: ['`strip()` / `trim()` input.', 'Compare case-insensitively when it makes sense.', 'UTF-8 everywhere.'],
    mistakes: ['Building strings with `+` in a big loop (slow).', 'Parsing CSV by splitting on commas when fields contain commas.'],
  },
};
