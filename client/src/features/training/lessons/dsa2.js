// DSA notes, part 2: stacks, queues, hashing, two pointers, sorting, recursion.
export default {
  stack: {
    icon: '🥞',
    title: 'Stack',
    summary: 'A stack is Last In, First Out (LIFO): you can only add (push) and remove (pop) at the top.',
    sections: [
      {
        heading: 'How it works',
        text: 'Push puts an item on top; pop takes the top item off; peek looks at the top without removing it. All three are O(1). In Python a plain list works as a stack.',
        example: 'A pile of plates in the canteen: the plate washed last is the one you pick first.',
        code: 'st = []\nst.append(1)   # push\nst.append(2)\nst[-1]         # peek → 2\nst.pop()       # pop → 2',
      },
      {
        heading: 'Where stacks show up',
        text: 'Undo history, the browser Back button, matching brackets, and the call stack that remembers which function to return to. Whenever "the most recent thing" matters, think stack.',
        example: 'Ctrl+Z undoes your last change first, then the one before it.',
      },
      {
        heading: 'Matching brackets',
        text: 'Walk through the text. Push every opening bracket. On a closing bracket, the top of the stack must be its partner, so pop it. At the end the stack must be empty.',
        code: 'def balanced(s):\n    pair = {")": "(", "]": "[", "}": "{"}\n    st = []\n    for ch in s:\n        if ch in "([{":\n            st.append(ch)\n        elif ch in pair:\n            if not st or st.pop() != pair[ch]:\n                return False\n    return not st',
      },
    ],
    remember: ['LIFO: last in, first out.', 'Push, pop, peek are all O(1).', '"Next greater element" problems use a monotonic stack.'],
    mistakes: ['Popping from an empty stack: check `if st` first.', 'Forgetting to check that the stack is empty at the end.'],
  },

  queue: {
    icon: '🚶',
    title: 'Queue',
    summary: 'A queue is First In, First Out (FIFO): items join at the back and leave from the front, in the order they came.',
    sections: [
      {
        heading: 'How it works',
        text: 'Enqueue adds at the back, dequeue removes from the front. In Python use `collections.deque`; removing from the front of a plain list is O(n) because everything shifts.',
        example: 'The line at a railway ticket counter: whoever came first is served first.',
        code: 'from collections import deque\nq = deque()\nq.append("A")    # join the back\nq.append("B")\nq.popleft()      # "A" leaves first',
      },
      {
        heading: 'Where queues show up',
        text: 'Printer jobs, messages waiting to be processed, and Breadth-First Search (BFS), which explores a graph level by level using a queue.',
        example: 'Food orders in a restaurant kitchen are cooked in the order they were placed.',
      },
    ],
    remember: ['FIFO: first in, first out.', 'Use `deque.popleft()`, not `list.pop(0)`.', 'BFS = queue, DFS = stack (or recursion).'],
    mistakes: ['Using `list.pop(0)` in a loop, which turns an O(n) algorithm into O(n²).'],
  },

  deque: {
    icon: '↔',
    title: 'Deque',
    summary: 'A deque (double-ended queue) lets you add and remove at both ends in O(1). It can act as a stack and a queue at the same time.',
    sections: [
      {
        heading: 'Both ends',
        text: '`append` and `pop` work on the right; `appendleft` and `popleft` work on the left. All are O(1).',
        example: 'A bus with doors at both ends: people can get on or off from the front or the back.',
        code: 'from collections import deque\nd = deque([2, 3])\nd.appendleft(1)   # [1, 2, 3]\nd.append(4)       # [1, 2, 3, 4]\nd.pop(); d.popleft()',
      },
      {
        heading: 'Sliding window maximum',
        text: 'A famous use: keep indexes in a deque so their values are decreasing. The front is always the maximum of the current window; drop it when it slides out of the window.',
      },
    ],
    remember: ['O(1) at both ends.', 'Reading the middle of a deque is slow; it is not an array.', '`deque(maxlen=k)` keeps only the last k items.'],
    mistakes: ['Using a deque when you need random access by index in the middle.'],
  },

  hashing: {
    icon: '#',
    title: 'Hashing (dict and set)',
    summary: 'A hash map stores key → value pairs and finds any key in O(1) on average. A hash set stores just keys, for "have I seen this?" checks.',
    sections: [
      {
        heading: 'How it is so fast',
        text: 'A hash function turns the key into a number, and that number picks a bucket. To look up the key, compute the same number and go straight to the bucket, with no searching.',
        example: 'A library where the book title decides the shelf number: you walk straight to the right shelf instead of checking every shelf.',
        code: 'count = {}\nfor ch in "banana":\n    count[ch] = count.get(ch, 0) + 1\n# {\'b\': 1, \'a\': 3, \'n\': 2}\n\nseen = set()\nseen.add(5)\n5 in seen   # True, O(1)',
      },
      {
        heading: 'The classic pattern',
        text: 'Two Sum: for each number x, check if `target - x` is already in the map. One pass, O(n), instead of checking every pair in O(n²).',
        code: 'def two_sum(nums, target):\n    where = {}\n    for i, x in enumerate(nums):\n        if target - x in where:\n            return where[target - x], i\n        where[x] = i',
      },
      {
        heading: 'Collisions',
        text: 'Two keys can land in the same bucket. The map handles it, but with a very bad hash every key collides and lookups become O(n). Keys must be immutable (numbers, strings, tuples), never lists.',
      },
    ],
    remember: ['Lookup, insert, delete: O(1) average.', 'Counting things? Use a dict (or `Counter`).', 'Seen before? Use a set.'],
    mistakes: ['Using a list as a key: lists cannot be hashed.', 'Checking `x in some_list` inside a loop (O(n) each) instead of using a set.'],
  },

  'two-pointers': {
    icon: '👉',
    title: 'Two pointers',
    summary: 'Use two indexes that move through the array, often from both ends towards the middle, to avoid checking every pair.',
    sections: [
      {
        heading: 'From both ends',
        text: 'On a sorted array, put one pointer at the start and one at the end. If the sum is too small, move the left one right (bigger values). If too big, move the right one left. Each step throws away a choice, so it is O(n).',
        example: 'Two friends at opposite ends of a corridor walking towards each other until they meet.',
        code: 'def pair_sum(a, target):     # a is sorted\n    l, r = 0, len(a) - 1\n    while l < r:\n        s = a[l] + a[r]\n        if s == target: return l, r\n        if s < target: l += 1\n        else: r -= 1',
      },
      {
        heading: 'Same direction (slow and fast)',
        text: 'Both pointers start at the left. The fast one explores; the slow one marks where the next "kept" item goes. Used to remove duplicates or move zeros in place.',
        example: 'Sorting good mangoes from bad: you check each one (fast), and the good ones go into the next free spot in the basket (slow).',
      },
    ],
    remember: ['Usually needs the array to be sorted (for the both-ends type).', 'Turns O(n²) pair checks into O(n).', 'Palindrome check = two pointers from both ends.'],
    mistakes: ['Using `l <= r` when the two pointers must be different items.', 'Applying the both-ends trick on an unsorted array.'],
  },

  'prefix-sums': {
    icon: '📈',
    title: 'Prefix sums',
    summary: 'Precompute running totals once, and then the sum of any range comes out in O(1) with one subtraction.',
    sections: [
      {
        heading: 'The idea',
        text: '`pre[i]` is the sum of the first i items. The sum from index l to r is `pre[r + 1] - pre[l]`. Building `pre` is O(n); every query after that is O(1).',
        example: 'Your bank passbook shows the balance after every entry. To know how much you spent between two dates, subtract the two balances: no need to re-add every entry.',
        code: 'a = [3, 1, 4, 1, 5]\npre = [0]\nfor x in a:\n    pre.append(pre[-1] + x)\n# pre = [0, 3, 4, 8, 9, 14]\nsum_1_to_3 = pre[4] - pre[1]   # 1+4+1 = 6',
      },
      {
        heading: 'Prefix sums + hashing',
        text: '"Count subarrays with sum k": keep a dict of how many times each prefix sum has appeared. At each point, `prefix - k` seen before means a subarray ending here sums to k.',
      },
    ],
    remember: ['Start `pre` with a 0, which makes the formula clean.', 'Many range queries, no updates → prefix sums.', 'Works in 2-D too, for rectangle sums.'],
    mistakes: ['Off-by-one between `pre[r]` and `pre[r + 1]`.', 'Using prefix sums when the array keeps changing (use a Fenwick or segment tree instead).'],
  },

  'sliding-window': {
    icon: '🪟',
    title: 'Sliding window',
    summary: 'For problems about a contiguous stretch (subarray or substring), slide a window along the data instead of recomputing every stretch from scratch.',
    sections: [
      {
        heading: 'Fixed-size window',
        text: 'For "best sum of k consecutive items": add the new item entering on the right, subtract the old item leaving on the left. Each step is O(1), the whole scan is O(n).',
        example: 'A train window: as the train moves, one new tree comes into view and one old tree goes out. You do not look at the whole forest again.',
        code: 'def best_k(a, k):\n    s = sum(a[:k]); best = s\n    for i in range(k, len(a)):\n        s += a[i] - a[i - k]\n        best = max(best, s)\n    return best',
      },
      {
        heading: 'Variable-size window',
        text: 'Grow the right edge while the window is valid; when it breaks a rule, shrink from the left until it is valid again. Example: the longest substring without repeating characters.',
        code: 'def longest_unique(s):\n    seen, l, best = {}, 0, 0\n    for r, ch in enumerate(s):\n        if seen.get(ch, -1) >= l:\n            l = seen[ch] + 1\n        seen[ch] = r\n        best = max(best, r - l + 1)\n    return best',
      },
    ],
    remember: ['Contiguous + "longest/shortest/at most" → think window.', 'Each item enters and leaves once: O(n).', 'Window length is `r - l + 1`.'],
    mistakes: ['Using a window when items do not have to be contiguous.', 'Forgetting to update the answer after shrinking.'],
  },

  sorting: {
    icon: '📊',
    title: 'Sorting',
    summary: 'Sorting puts items in order. Good sorts take O(n log n); simple ones like bubble sort take O(n²). Sorting first often makes a hard problem easy.',
    sections: [
      {
        heading: 'The main algorithms',
        text: [
          'Bubble, selection and insertion sort: simple, O(n²). Insertion sort is fast on nearly-sorted data.',
          'Merge sort: split in half, sort each half, merge. Always O(n log n), stable, needs extra memory.',
          'Quick sort: pick a pivot, put smaller items left and bigger right, repeat. O(n log n) on average, O(n²) worst case.',
        ],
        example: 'Merge sort is like two teachers each sorting half the answer sheets by roll number, then merging the two piles by always taking the smaller top sheet.',
      },
      {
        heading: 'Stable sorting',
        text: 'A stable sort keeps equal items in their original order. Python\'s `sorted` is stable, so you can sort by a second key first and the main key after.',
        code: 'students = [("Riya", 85), ("Kabir", 92), ("Asha", 85)]\nsorted(students, key=lambda s: -s[1])\n# Kabir 92, Riya 85, Asha 85  (Riya stays before Asha)',
      },
      {
        heading: 'Sort first, then solve',
        text: 'Once data is sorted, duplicates sit next to each other, two pointers work, and binary search works. "Merge overlapping intervals" becomes a single pass after sorting by start time.',
      },
    ],
    remember: ['Comparison sorts cannot beat O(n log n).', 'Python `sort()` changes the list; `sorted()` returns a new one.', 'Counting sort is O(n + k) when values are small integers.'],
    mistakes: ['Writing your own O(n²) sort when the built-in is faster and correct.', '`x = a.sort()` sets x to None.'],
  },

  recursion: {
    icon: '🪆',
    title: 'Recursion',
    summary: 'A recursive function solves a problem by calling itself on a smaller version of the same problem, until it reaches a case small enough to answer directly.',
    sections: [
      {
        heading: 'Base case and recursive case',
        text: 'Every recursive function needs a base case (when to stop) and a recursive case (how to shrink the problem). Without a base case it calls itself forever and crashes.',
        example: 'Russian nesting dolls: open a doll, find a smaller doll inside, keep going until you reach the tiny one that does not open. That is the base case.',
        code: 'def fact(n):\n    if n <= 1:          # base case\n        return 1\n    return n * fact(n - 1)   # smaller problem',
      },
      {
        heading: 'The call stack',
        text: 'Each call waits for the smaller call to finish, and the waiting calls pile up on the call stack. Too many (Python allows about 1000 by default) gives a RecursionError, called stack overflow in other languages.',
        example: 'Asking "who is the last person in this queue?" from the front: each person asks the one behind them and waits for the answer to pass back.',
      },
      {
        heading: 'Repeated work',
        text: 'Naive Fibonacci recomputes the same values again and again and takes O(2ⁿ). Remembering results (memoisation) makes it O(n). This is the doorway to dynamic programming.',
        code: 'from functools import cache\n@cache\ndef fib(n):\n    return n if n < 2 else fib(n - 1) + fib(n - 2)',
      },
    ],
    remember: ['Base case first.', 'Each call must move towards the base case.', 'Trees and divide-and-conquer are natural fits for recursion.'],
    mistakes: ['A base case that is never reached (e.g. n goes negative).', 'Deep recursion on big input: use a loop or raise the limit carefully.'],
  },

  'python-gotchas': {
    icon: '🐍',
    title: 'Python gotchas',
    summary: 'A few Python behaviours surprise almost everyone once. Knowing them saves you from wrong answers in contests and interviews.',
    sections: [
      {
        heading: 'Mutable default arguments',
        text: 'Default values are created once, when the function is defined. A default list is shared by every call.',
        example: 'A shared notebook kept at the reception: everyone writes in the same one, instead of each visitor getting a fresh page.',
        code: 'def add(x, items=[]):    # bad\n    items.append(x); return items\nadd(1); add(2)          # [1, 2]  surprise!\n\ndef add(x, items=None):  # good\n    items = [] if items is None else items',
      },
      {
        heading: 'Integer division and rounding',
        text: '`//` rounds down (towards −∞), so `-7 // 2` is −4. `round(2.5)` is 2, because Python rounds halves to the nearest even number.',
      },
      {
        heading: 'Copying grids and late binding',
        text: '`[[0]*3]*3` makes three references to one row. And lambdas made in a loop all see the loop variable\'s final value unless you bind it, e.g. `lambda i=i: i`.',
        code: 'fs = [lambda: i for i in range(3)]\n[f() for f in fs]   # [2, 2, 2]',
      },
    ],
    remember: ['Use `None` as the default for lists and dicts.', '`is` is for `None`; use `==` for values.', 'Strings and tuples are immutable; lists and dicts are not.'],
    mistakes: ['`if x is 5`: works by accident for small numbers, fails for others.', 'Modifying a dict while iterating over it raises an error.'],
  },
};
