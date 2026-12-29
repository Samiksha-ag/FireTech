// DSA notes, part 1: basics, values and references, linked lists.
export default {
  loops: {
    icon: '🔁',
    title: 'Loops',
    summary: 'A loop repeats the same steps again and again until a condition says stop. It is how a program does a lot of work with a few lines.',
    sections: [
      {
        heading: 'What a loop is',
        text: 'Instead of writing the same line 100 times, you write it once inside a loop and say how many times (or until when) it should run. Each run of the body is called an iteration.',
        example: 'Climbing stairs: "take one step" is the body of the loop, and "until you reach the top floor" is the stop condition.',
      },
      {
        heading: 'for and while',
        text: [
          'A `for` loop is used when you know how many times to repeat, or when you walk through every item of a list.',
          'A `while` loop keeps going as long as a condition stays true. Use it when you do not know the count in advance.',
        ],
        example: '`for`: give one laddoo to each of the 10 guests. `while`: keep stirring the chai while it has not boiled.',
        code: 'for i in range(5):      # 0, 1, 2, 3, 4\n    print(i)\n\nn = 10\nwhile n > 0:            # runs until n reaches 0\n    n -= 3',
      },
      {
        heading: 'break and continue',
        text: '`break` leaves the loop at once. `continue` skips the rest of this iteration and jumps to the next one.',
        example: 'Searching your bag for keys: once you find them you stop searching (break). If you pull out a pen, you put it aside and keep looking (continue).',
      },
    ],
    remember: ['`range(n)` gives 0 … n−1, so the body runs exactly n times.', 'Every loop needs a way to end.', 'A loop inside a loop multiplies the work: 10 × 10 = 100 runs.'],
    mistakes: ['Forgetting to change the variable in a `while` loop, so it runs forever.', 'Off-by-one: using `range(1, n)` when you needed `range(n)` or `range(1, n + 1)`.'],
  },

  strings: {
    icon: '🔤',
    title: 'Strings',
    summary: 'A string is text: a sequence of characters where each character has a position (index) starting at 0.',
    sections: [
      {
        heading: 'Indexes',
        text: 'The first character is at index 0 and the last is at `len(s) - 1`. In Python, negative indexes count from the end: `s[-1]` is the last character.',
        example: 'A name badge "RIYA": R is at 0, I at 1, Y at 2, A at 3. Its length is 4, but the last index is 3.',
        code: 's = "RIYA"\ns[0]      # \'R\'\ns[-1]     # \'A\'\nlen(s)    # 4',
      },
      {
        heading: 'Strings cannot be changed in place',
        text: 'In Python, Java and JavaScript, strings are immutable. "Changing" a string actually builds a new one. This is safe, but building a long string one piece at a time in a loop can be slow.',
        example: 'A printed certificate: to fix a spelling you print a fresh copy, you do not erase the old one.',
        code: 'parts = []\nfor w in words:\n    parts.append(w.upper())\nresult = " ".join(parts)   # join once at the end',
      },
      {
        heading: 'Common jobs',
        text: 'Most string questions are about counting characters, reversing, checking a palindrome, or comparing two strings. A dictionary of counts or two pointers from both ends solve most of them.',
        example: '"NAYAN" is a palindrome: reading from both ends towards the middle, every pair matches.',
      },
    ],
    remember: ['Index 0 is the first character.', 'Strings are immutable: every change makes a new string.', '`s[::-1]` reverses a string in Python.'],
    mistakes: ['Reading `s[len(s)]`: that index does not exist.', 'Comparing "Apple" and "apple" as equal: case matters unless you lower-case both.'],
  },

  operators: {
    icon: '➕',
    title: 'Operators',
    summary: 'Operators are the symbols that do work on values: maths (+ − * /), comparison (== < >), and logic (and, or, not).',
    sections: [
      {
        heading: 'Comparison and logic',
        text: 'Comparisons give True or False. `and` is true only if both sides are true; `or` is true if at least one side is true; `not` flips the value.',
        example: 'Entry to a movie: you need a ticket AND an ID. You get a discount if you are a student OR over 60.',
        code: 'age = 20\nhas_ticket = True\nage >= 18 and has_ticket   # True\nnot has_ticket             # False',
      },
      {
        heading: 'Order of operations',
        text: '`*` and `/` happen before `+` and `-`, just as in school maths. When in doubt, add brackets: they make the order clear for the next reader too.',
        example: '2 + 3 * 4 is 14, not 20. Like the rule you learnt as BODMAS.',
      },
      {
        heading: 'Short-circuiting',
        text: '`and` stops as soon as one side is False; `or` stops as soon as one side is True. This lets you write safe checks like `x is not None and x > 0`.',
        example: 'If the shop is closed, you do not check whether they have your item. The first "no" is enough.',
      },
    ],
    remember: ['`=` assigns, `==` compares.', 'Brackets beat precedence rules every time.', '`and` / `or` stop early.'],
    mistakes: ['Writing `if x = 5` instead of `if x == 5`.', 'Writing `if x == 1 or 2`: it is always true. Write `x == 1 or x == 2`.'],
  },

  arithmetic: {
    icon: '➗',
    title: 'Arithmetic',
    summary: 'Integer division, remainder (%) and powers come up in almost every coding problem: even/odd checks, digits of a number, wrapping around.',
    sections: [
      {
        heading: 'Division and remainder',
        text: '`//` divides and drops the fraction. `%` gives the remainder that was left over. Together they split a number into "how many full groups" and "how many extra".',
        example: 'Sharing 7 samosas among 3 friends: each gets 7 // 3 = 2, and 7 % 3 = 1 samosa is left over.',
        code: '7 // 3    # 2\n7 % 3     # 1\n7 / 3     # 2.333…  (always a decimal)',
      },
      {
        heading: 'Digits of a number',
        text: '`n % 10` gives the last digit and `n // 10` removes it. Repeat until n is 0 to visit every digit.',
        example: 'Like reading a car number plate from the right, one digit at a time.',
        code: 'n, total = 4735, 0\nwhile n > 0:\n    total += n % 10\n    n //= 10\n# total = 19',
      },
      {
        heading: 'Wrapping around',
        text: '`i % n` keeps a number between 0 and n−1, so it is used for circular things: clock hours, turns in a game, circular arrays.',
        example: 'A clock: 3 hours after 11 is (11 + 3) % 12 = 2.',
      },
    ],
    remember: ['`n % 2 == 0` means n is even.', '`//` floors, `/` gives a decimal.', '`x ** y` is x to the power y.'],
    mistakes: ['Forgetting that `-7 // 2` is −4 in Python (it rounds down, not towards zero).', 'Dividing by zero without checking first.'],
  },

  arrays: {
    icon: '🗄',
    title: 'Arrays',
    summary: 'An array (a list in Python) keeps items side by side, so any item can be reached instantly from its index.',
    sections: [
      {
        heading: 'Instant access by index',
        text: 'Because the items sit next to each other in memory, the computer can jump straight to position i. That is why reading `a[i]` is O(1): it takes the same time for item 0 or item 1,000,000.',
        example: 'Lockers in a corridor numbered 0, 1, 2…: you walk straight to locker 5 without opening the first four.',
        code: 'marks = [72, 85, 90, 64]\nmarks[2]          # 90\nmarks.append(88)  # add at the end: fast\nlen(marks)        # 5',
      },
      {
        heading: 'Inserting and deleting',
        text: 'Adding at the end is fast. Inserting or deleting at the front or middle is slow (O(n)), because every later item has to shift one place.',
        example: 'A row of people in a cinema: if someone squeezes in at seat 1, everyone after them has to move one seat over.',
      },
      {
        heading: 'Walking through an array',
        text: 'Most array problems are solved by one pass (a loop over all items) while keeping track of something: a running total, the biggest so far, or a count.',
        code: 'best = marks[0]\nfor m in marks:\n    if m > best:\n        best = m',
      },
    ],
    remember: ['Read/write by index: O(1).', 'Append at the end: O(1) on average.', 'Insert/delete at the front: O(n).'],
    mistakes: ['Index out of range: the last valid index is `len(a) - 1`.', 'Changing a list while looping over it.'],
  },

  slicing: {
    icon: '✂',
    title: 'Slicing',
    summary: 'A slice takes a piece of a list or string: from a start index up to, but not including, an end index.',
    sections: [
      {
        heading: 'start : end : step',
        text: '`a[start:end]` gives items from start up to end − 1. Leave out start to begin at 0; leave out end to go to the last item. A third number is the step.',
        example: 'Cutting a cake from slice 1 to slice 4: you take slices 1, 2 and 3. The knife goes in before slice 4.',
        code: 'a = [10, 20, 30, 40, 50]\na[1:4]    # [20, 30, 40]\na[:2]     # [10, 20]\na[::2]    # [10, 30, 50]\na[::-1]   # reversed',
      },
      {
        heading: 'A slice is a copy',
        text: 'In Python, a slice of a list is a new list. Changing the slice does not change the original. But copying costs time and memory: slicing k items is O(k).',
        example: 'Photocopying some pages of a book: you can scribble on the copy, the book stays clean.',
      },
    ],
    remember: ['The end index is not included.', '`a[:]` makes a shallow copy.', 'Slicing is O(k) for k items, not free.'],
    mistakes: ['Slicing inside a loop on a big list, which makes the whole thing slow.', 'Expecting `a[1:4]` to include `a[4]`.'],
  },

  references: {
    icon: '🔗',
    title: 'Values and references',
    summary: 'A variable holding a list or object does not hold the thing itself: it holds a reference, an address pointing to it. Two variables can point to the same object.',
    sections: [
      {
        heading: 'Copying a number vs a list',
        text: 'Numbers and strings behave like they are copied. Lists, dicts and objects are shared: `b = a` makes `b` a second name for the same list, so a change through `b` shows up in `a`.',
        example: 'Sharing a Google Doc link: if your friend edits through their link, you see the change too, because there is only one document.',
        code: 'a = [1, 2, 3]\nb = a\nb.append(4)\nprint(a)        # [1, 2, 3, 4]\n\nc = a.copy()    # an independent list\nc.append(5)     # a is unchanged',
      },
      {
        heading: 'Shallow vs deep copy',
        text: 'A shallow copy makes a new outer list, but the items inside are still shared. A deep copy copies everything, all the way down.',
        example: 'Photocopying a folder\'s index page is a shallow copy: the index is new, but it still points to the same original files.',
        code: 'grid = [[0] * 3] * 3   # three references to ONE row!\ngrid = [[0] * 3 for _ in range(3)]  # three separate rows',
      },
      {
        heading: 'Passing to a function',
        text: 'When you pass a list to a function, the function gets a reference. If it changes the list, the caller sees the change.',
      },
    ],
    remember: ['`b = a` never copies a list.', '`is` checks "same object"; `==` checks "same value".', 'Use `copy.deepcopy` for nested data.'],
    mistakes: ['Building a 2-D grid with `[[0]*n]*n`: all rows are the same row.', 'Using a list as a default argument: `def f(x=[])` shares one list between calls.'],
  },

  types: {
    icon: '🏷',
    title: 'Types',
    summary: 'A type says what kind of value something is (int, float, str, list, bool…) and what you are allowed to do with it.',
    sections: [
      {
        heading: 'Why types matter',
        text: 'The same symbol means different things for different types: `+` adds numbers but joins strings. Mixing types usually needs a conversion like `int("42")` or `str(42)`.',
        example: 'A phone number is written with digits, but you never add two phone numbers: it is really text, not a number.',
        code: '5 + 5        # 10\n"5" + "5"    # "55"\nint("5") + 5 # 10\n"5" + 5      # TypeError',
      },
      {
        heading: 'int and float',
        text: 'Integers are exact. Floats (decimals) are stored in binary and can be slightly off, so 0.1 + 0.2 is 0.30000000000000004. Compare floats with a small tolerance, and use integers (like paise instead of rupees) for money.',
        example: 'Try writing 1/3 as a decimal: 0.3333… never ends. Computers have the same problem with 0.1 in binary.',
      },
      {
        heading: 'Truthy and falsy',
        text: 'In conditions, empty things count as False: `0`, `""`, `[]`, `{}`, `None`. Everything else counts as True.',
      },
    ],
    remember: ['`type(x)` tells you the type.', 'Never compare floats with `==` blindly.', 'Input from a user or file is text until you convert it.'],
    mistakes: ['Forgetting `int(input())` and comparing text "10" with the number 10.', 'Storing money as float.'],
  },

  'linked-lists': {
    icon: '⛓',
    title: 'Linked lists',
    summary: 'A linked list is a chain of nodes. Each node holds a value and a pointer to the next node. There is no index: you walk from the head.',
    sections: [
      {
        heading: 'How it is built',
        text: 'The first node is the head. Each node\'s `next` points to the following node, and the last one points to None. Nodes can sit anywhere in memory; only the pointers hold the chain together.',
        example: 'A treasure hunt: each clue tells you where the next clue is. To reach clue 5 you must follow clues 1 to 4.',
        code: 'class Node:\n    def __init__(self, val, next=None):\n        self.val = val\n        self.next = next\n\nhead = Node(1, Node(2, Node(3)))',
      },
      {
        heading: 'Strengths and weaknesses',
        text: 'Inserting or removing a node is O(1) once you are standing at the right place: just change two pointers, nothing shifts. But finding the k-th item is O(k), because you must walk there.',
        example: 'Adding a coach to a train: you unhook and re-hook two couplings. Nobody else on the train moves.',
      },
      {
        heading: 'Classic tricks',
        text: [
          'Reverse a list by walking once and flipping each `next` pointer to point backwards.',
          'Fast and slow pointers: one moves 2 steps, one moves 1. If there is a cycle they meet; if not, when fast reaches the end, slow is at the middle.',
        ],
        code: 'def reverse(head):\n    prev = None\n    while head:\n        head.next, prev, head = prev, head, head.next\n    return prev',
      },
    ],
    remember: ['Access by position: O(n). Insert/delete at a known node: O(1).', 'Always check for `None` before reading `.next`.', 'A dummy head node makes edge cases (empty list, removing the head) simpler.'],
    mistakes: ['Losing the rest of the list by overwriting `next` before saving it.', 'Forgetting to update the head when the first node changes.'],
  },
};
