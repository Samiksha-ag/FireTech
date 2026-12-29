// Training lessons for the DSA arena: one entry per CURRICULUM chapter, keyed
// like topic matches (topicKeyOf: the chapter's first topic). Each card teaches
// one idea in plain words, ties it to everyday life, and ends with what to
// remember. No questions here: Training is for reading, matches are for testing.

export default {
  loops: {
    intro: 'The building blocks every program is made of: repeating work, text, maths and lists.',
    cards: [
      {
        icon: '🔁',
        title: 'Loops',
        idea: 'A loop repeats the same steps until a condition says stop. A "for" loop runs a known number of times; a "while" loop runs as long as something stays true.',
        example: 'Climbing stairs: "take one step" is the loop body, and "until you reach the top floor" is the condition.',
        points: ['Every loop needs a way to end, or it runs forever.', 'Counting from 0 to n − 1 runs exactly n times.'],
      },
      {
        icon: '🔤',
        title: 'Strings',
        idea: 'A string is text: a sequence of characters, each with a position (index) starting at 0. In many languages strings cannot be changed in place; "changing" one makes a new string.',
        example: 'A name badge "RIYA": R is at position 0, Y at 2. Writing a new badge is easier than scratching letters off the old one.',
        points: ['Length of "RIYA" is 4; the last index is 3.', 'Joining strings in a loop can be slow: collect the pieces, then join once.'],
      },
      {
        icon: '➗',
        title: 'Operators and arithmetic',
        idea: 'Operators do maths and comparisons: + − × ÷, % (remainder), and == < > for comparing. Integer division drops the fraction.',
        example: 'Sharing 7 samosas among 3 friends: each gets 7 ÷ 3 = 2, and 7 % 3 = 1 samosa is left over.',
        points: ['n % 2 == 0 means n is even.', 'Watch the order: × and ÷ happen before + and −.'],
      },
      {
        icon: '🗄',
        title: 'Arrays and slicing',
        idea: 'An array keeps items side by side in memory, so item i is found instantly from its index. A slice is a piece of the array, from a start index up to (not including) an end index.',
        example: 'Lockers in a corridor numbered 0, 1, 2…: you walk straight to locker 5 without opening the first four.',
        points: ['Reading a[i] is O(1): instant.', 'Inserting at the front moves every item one place: O(n).', 'a[1:4] gives items 1, 2 and 3.'],
      },
    ],
  },

  references: {
    intro: 'What a variable really holds, and why changing one thing can change another.',
    cards: [
      {
        icon: '📦',
        title: 'Values and references',
        idea: 'Simple values (numbers, true/false) are copied when you assign them. Objects and lists are usually shared: the variable holds a reference, an address pointing to the one real object.',
        example: 'Sharing a Google Doc link: if your friend edits through their link, you see the change too, because there is only one document.',
        points: ['b = a for a list makes two names for the same list.', 'To get an independent list, make a copy.'],
      },
      {
        icon: '🏷',
        title: 'Types',
        idea: 'A type says what kind of value something is (integer, decimal, text, list…) and what you can do with it. Mixing types needs a conversion, like turning the text "42" into the number 42.',
        example: 'A phone number is written with digits, but you never add two phone numbers: it is really text, not a number.',
        points: ['"5" + "5" joins text into "55"; 5 + 5 adds to 10.', 'Decimals can be slightly inexact: 0.1 + 0.2 is not exactly 0.3.'],
      },
    ],
  },

  'linked-lists': {
    intro: 'A chain of items where each one knows where the next is.',
    cards: [
      {
        icon: '🔗',
        title: 'What a linked list is',
        idea: 'Each node stores a value and a pointer to the next node. The list is reached from its head; the last node points to nothing (null).',
        example: 'A treasure hunt: every clue tells you where the next clue is hidden. To reach clue 5 you must follow clues 1 to 4.',
        points: ['Reaching the k-th node takes k steps: O(n).', 'Adding at the head is O(1): no shifting like an array.'],
      },
      {
        icon: '✂',
        title: 'Inserting and deleting',
        idea: 'To insert, point the new node at the next one, then point the previous node at the new one. To delete, make the previous node skip over the removed one.',
        example: 'A queue of people holding shoulders: a newcomer holds the next person, and the one in front of the gap now holds the newcomer.',
        points: ['Change pointers in the right order, or you lose the rest of the list.', 'A dummy node before the head removes special cases.'],
      },
      {
        icon: '🐢',
        title: 'Fast and slow pointers',
        idea: 'Move one pointer one step and another two steps at a time. If there is a loop they meet; when the fast one reaches the end, the slow one is at the middle.',
        example: 'Two runners on a circular track: the faster one always laps the slower one eventually. On a straight road, when the fast one finishes, the slow one is halfway.',
        points: ['Finds a cycle in O(n) time and O(1) memory.', 'Also finds the middle node in one pass.'],
      },
    ],
  },

  stack: {
    intro: 'Three ways to line things up, and the trick that makes look-ups instant.',
    cards: [
      {
        icon: '🥞',
        title: 'Stack: last in, first out',
        idea: 'A stack only adds (push) and removes (pop) at the top. The last thing you put in is the first thing out.',
        example: 'A pile of plates in a canteen: you take the top plate, which is the one washed most recently. The Undo button works the same way.',
        points: ['Push and pop are O(1).', 'Great for matching brackets and undo history.'],
      },
      {
        icon: '🚶',
        title: 'Queue and deque',
        idea: 'A queue adds at the back and removes from the front: first in, first out. A deque (double-ended queue) can add and remove at both ends.',
        example: 'The line at a ticket counter: whoever came first is served first. A deque is a line where people may also join or leave from the front.',
        points: ['Queues drive breadth-first search.', 'Removing from the front of a plain array is slow; use a real queue/deque.'],
      },
      {
        icon: '#️⃣',
        title: 'Hashing',
        idea: 'A hash function turns a key (like a name) into a slot number, so a hash map finds the value without searching. Two keys landing in one slot is a collision, and the map handles it.',
        example: 'A library where the first letter of the author decides the shelf: you go straight to shelf "R" instead of checking every shelf.',
        points: ['Look-up, insert and delete are O(1) on average.', 'A set is a hash map with keys only: perfect for "seen before?" checks.'],
      },
    ],
  },

  'two-pointers': {
    intro: 'Clever ways to walk through an array once instead of again and again.',
    cards: [
      {
        icon: '👉👈',
        title: 'Two pointers',
        idea: 'Keep two indexes, often one at each end, and move them toward each other based on what you see. On a sorted array this replaces checking every pair.',
        example: 'Finding two gifts that add up to your budget in a price-sorted list: too expensive? move the right finger left. Too cheap? move the left finger right.',
        points: ['Turns many O(n²) pair searches into O(n).', 'Usually needs the array sorted first.'],
      },
      {
        icon: '➕',
        title: 'Prefix sums',
        idea: 'Store running totals: prefix[i] is the sum of the first i items. The sum of any range is then one subtraction: prefix[r] − prefix[l].',
        example: 'Your bank passbook shows the balance after each entry. To know what you spent between two dates, subtract the two balances.',
        points: ['O(n) to build, then every range sum is O(1).', 'Off-by-one is the usual bug: write down what prefix[i] means.'],
      },
      {
        icon: '🪟',
        title: 'Sliding window',
        idea: 'Keep a window over a part of the array. Slide it by adding the new item on the right and removing the old one on the left, instead of recounting everything.',
        example: 'Your average marks over the last 5 tests: when a new test comes, add it and drop the oldest one; no need to re-add all five.',
        points: ['Fixed or growing/shrinking windows.', 'Each item enters and leaves once: O(n).'],
      },
    ],
  },

  sorting: {
    intro: 'Putting things in order, and functions that solve a problem by calling themselves.',
    cards: [
      {
        icon: '📊',
        title: 'Sorting',
        idea: 'Sorting puts items in order. Simple sorts (bubble, insertion) take O(n²); good general sorts (merge sort, quicksort) take O(n log n). Built-in sort functions are fast and well tested.',
        example: 'Arranging answer sheets by roll number: inserting each sheet in its place works for a few, but for a whole school you split the pile, sort each part and merge.',
        points: ['A stable sort keeps equal items in their original order.', 'Sorted data makes searching and pairing much easier.'],
      },
      {
        icon: '🪆',
        title: 'Recursion',
        idea: 'A recursive function solves a problem by calling itself on a smaller version of it, until it reaches a base case small enough to answer directly.',
        example: 'Russian nesting dolls: open a doll, find a smaller one inside, repeat until the tiniest doll that does not open: that is the base case.',
        points: ['No base case means it never stops (stack overflow).', 'Every call waits on a stack until the smaller call returns.'],
      },
      {
        icon: '🐍',
        title: 'Language traps',
        idea: 'Each language has habits that surprise beginners, such as a default list argument in Python being shared between calls, or integer division rounding toward minus infinity.',
        example: 'Like a shared lunch box that everyone thought was a fresh one each day: whatever the last person left in it is still there.',
        points: ['Use None as a default, then create a new list inside.', 'Test small cases in the real language before trusting a memory.'],
      },
    ],
  },

  'bit-manipulation': {
    intro: 'Numbers as switches, and the maths of divisibility.',
    cards: [
      {
        icon: '💡',
        title: 'Bits',
        idea: 'Computers store numbers in binary: each bit is a switch that is on (1) or off (0). AND (&), OR (|), XOR (^) and shifts (<< >>) work on all switches at once.',
        example: 'A row of light switches in a hall: the pattern of on/off switches is the number. 5 is 101: switches 0 and 2 on.',
        points: ['n & 1 tells you if n is odd.', 'x << 1 doubles x; x >> 1 halves it (rounding down).', 'a ^ a is 0, so XOR finds the one unpaired value.'],
      },
      {
        icon: '🔢',
        title: 'Number theory',
        idea: 'Number theory is about whole numbers: divisibility, primes, the greatest common divisor (GCD) and remainders (modulo).',
        example: 'Tiling a 12 × 18 floor with the biggest square tiles that fit exactly: the tile side is GCD(12, 18) = 6.',
        points: ['Euclid: gcd(a, b) = gcd(b, a % b), until b is 0.', 'To test if n is prime, check divisors only up to √n.'],
      },
    ],
  },

  searching: {
    intro: 'Finding things fast by throwing away half the possibilities each step.',
    cards: [
      {
        icon: '🔍',
        title: 'Linear search',
        idea: 'Check items one by one until you find the target. It works on any list but takes O(n) in the worst case.',
        example: 'Looking for your friend in an unsorted crowd: you have to look at faces one by one.',
        points: ['Fine for small or unsorted lists.', 'Stop as soon as you find it.'],
      },
      {
        icon: '📖',
        title: 'Binary search',
        idea: 'On sorted data, look at the middle. If the target is smaller, keep the left half; if bigger, the right half. Each step halves what is left, so it takes O(log n).',
        example: 'Finding a word in a dictionary: open the middle, see if your word comes before or after, and never look at the other half again.',
        points: ['1,000,000 items need only about 20 steps.', 'Only works on sorted data.', 'Careful with the loop condition and mid = lo + (hi − lo) / 2.'],
      },
      {
        icon: '🎯',
        title: 'Searching on the answer',
        idea: 'When answers go from "too small" to "big enough" in order, you can binary search the answer itself, testing a guess each time.',
        example: 'Finding the slowest speed that still gets you to college on time: try a middle speed; if you are late, go faster; if early, try slower.',
        points: ['You need a yes/no check that flips only once.', 'Common in "minimum time / maximum size" problems.'],
      },
    ],
  },

  complexity: {
    intro: 'How to measure how fast code is, and the trees that store data in levels.',
    cards: [
      {
        icon: '⏱',
        title: 'Big-O complexity',
        idea: 'Big-O describes how the work grows as the input grows, ignoring constants: O(1) constant, O(log n), O(n) linear, O(n log n), O(n²) quadratic.',
        example: 'Finding a name: asking a receptionist is O(1); reading every name on a list is O(n); comparing every guest with every other guest at a party is O(n²).',
        points: ['Two nested loops over n usually means O(n²).', 'Space complexity counts extra memory the same way.'],
      },
      {
        icon: '🏦',
        title: 'Amortized cost',
        idea: 'Some operations are usually cheap and only rarely expensive. Averaged over many operations (amortized), the cost per operation stays small.',
        example: 'A school bag that is fine most days, and once in a while you buy a bigger one and move everything: averaged over the year, packing is still quick.',
        points: ['Appending to a dynamic array is amortized O(1).', 'The rare expensive step is why one call can be slow.'],
      },
      {
        icon: '🌳',
        title: 'Trees',
        idea: 'A tree has a root, and every node has children below it. In a binary search tree, smaller values go left and bigger ones right, so search follows one path down.',
        example: 'A family tree, or folders inside folders on your laptop: from the top folder you go down one branch to reach a file.',
        points: ['Height decides speed: a balanced tree is O(log n).', 'Traversals: pre-order, in-order (sorted for a BST), post-order, level-order.'],
      },
    ],
  },

  graphs: {
    intro: 'Networks of connected things, and making the best choice at each step.',
    cards: [
      {
        icon: '🕸',
        title: 'Graphs',
        idea: 'A graph is a set of nodes connected by edges. Edges can have a direction (one-way) and a weight (distance, cost). It is stored as an adjacency list: each node with its neighbours.',
        example: 'A city metro map: stations are nodes and tracks between them are edges. Instagram follows are directed edges.',
        points: ['Adjacency lists save memory for sparse graphs.', 'Trees are graphs with no cycles.'],
      },
      {
        icon: '🌊',
        title: 'BFS and DFS',
        idea: 'Breadth-first search explores level by level using a queue; it finds the fewest-edges path. Depth-first search goes as deep as possible first, using recursion or a stack.',
        example: 'Ripples in a pond spread ring by ring (BFS). Exploring a maze by always taking the next corridor until a dead end, then backing up (DFS).',
        points: ['Mark nodes as visited, or you loop forever.', 'Both take O(V + E).'],
      },
      {
        icon: '🪙',
        title: 'Greedy',
        idea: 'A greedy algorithm takes the best-looking choice right now and never goes back. It is fast, but only correct when the problem guarantees that local best leads to the overall best.',
        example: 'Giving change with ₹10, ₹5 and ₹1 coins: always take the biggest coin that fits. It works for these coins, but not for every coin system.',
        points: ['Prove it or test it: greedy is often wrong.', 'Activity selection: always pick the meeting that ends first.'],
      },
    ],
  },

  heaps: {
    intro: 'A structure that always hands you the most important item next.',
    cards: [
      {
        icon: '⛰',
        title: 'Heaps',
        idea: 'A heap is a tree where every parent is smaller (min-heap) or bigger (max-heap) than its children, so the top is always the minimum or maximum. It is stored in an array.',
        example: 'A hospital emergency room: the most serious patient is always seen next, no matter who arrived first.',
        points: ['Peek at the top: O(1). Push or pop: O(log n).', 'Children of index i are at 2i + 1 and 2i + 2.'],
      },
      {
        icon: '🏆',
        title: 'Priority queues and top-k',
        idea: 'A priority queue is the everyday use of a heap. To keep the k largest items, keep a min-heap of size k and pop the smallest whenever it grows past k.',
        example: 'Keeping the top 3 scorers in a live leaderboard: a new score only enters if it beats the weakest of the current top 3.',
        points: ['Top-k in O(n log k).', 'Merging k sorted lists: push each list\u2019s head, pop the smallest, push its next.'],
      },
    ],
  },

  backtracking: {
    intro: 'Trying choices one by one and undoing the ones that fail.',
    cards: [
      {
        icon: '🧭',
        title: 'Backtracking',
        idea: 'Build a solution step by step. At each step, try a choice, go deeper, and if it leads nowhere, undo it (backtrack) and try the next choice.',
        example: 'Solving a Sudoku in pencil: write a number, keep going, and when you get stuck, erase back to the last guess and try another number.',
        points: ['Choose → explore → un-choose.', 'Used for permutations, subsets, N-Queens, word search.'],
      },
      {
        icon: '✂️',
        title: 'Pruning',
        idea: 'Stop exploring a path as soon as you know it cannot work. Cutting dead branches early is what makes backtracking fast enough.',
        example: 'Packing a bag under 7 kg: if the items so far already weigh 8 kg, there is no point trying more items on top.',
        points: ['Sort choices so bad paths fail early.', 'Worst case is still exponential, so keep inputs small.'],
      },
    ],
  },

  'dynamic-programming': {
    intro: 'Remembering answers to small problems so you never solve them twice.',
    cards: [
      {
        icon: '🧠',
        title: 'The idea',
        idea: 'Dynamic programming (DP) works when a big problem is made of smaller overlapping problems. Solve each small one once, store its answer, and reuse it.',
        example: 'Counting ways to climb stairs taking 1 or 2 steps: the ways to reach step 10 = ways to step 9 + ways to step 8. Write each answer down instead of recounting.',
        points: ['Overlapping subproblems + optimal substructure = DP.', 'Turns exponential time into polynomial time.'],
      },
      {
        icon: '📝',
        title: 'Memoization (top-down)',
        idea: 'Write the natural recursive solution, then cache each result the first time you compute it. The next call with the same input returns the cached answer.',
        example: 'Writing a friend\u2019s phone number in your diary after asking once, instead of asking them every time you need it.',
        points: ['Easy to write from a recursive idea.', 'Recursion depth can be a limit for very large inputs.'],
      },
      {
        icon: '📋',
        title: 'Tabulation (bottom-up)',
        idea: 'Fill a table from the smallest cases up to the answer, in an order where everything a cell needs is already filled.',
        example: 'Building a staircase of totals in Excel: row 1 and 2 are known, and each next row is a formula over the rows above.',
        points: ['No recursion, often faster.', 'If a cell needs only the last row, keep just that row to save memory.'],
      },
      {
        icon: '🎒',
        title: 'Classic DP problems',
        idea: 'Knapsack (best value under a weight limit), longest common subsequence, coin change and edit distance all use the same steps: define the state, write the transition, set the base cases.',
        example: 'Choosing what to carry on a trip with a 10 kg bag limit to get the most fun: for each item, the best you can do is "take it" or "leave it".',
        points: ['First write in words what dp[i] (or dp[i][j]) means.', 'The answer is usually in the last cell or the best of a row.'],
      },
    ],
  },

  'shortest-paths': {
    intro: 'Finding the cheapest route, and doing tasks in a valid order.',
    cards: [
      {
        icon: '🗺',
        title: "Dijkstra's shortest path",
        idea: 'From a start node, always settle the closest node not yet settled, using a min-heap, and update its neighbours\u2019 distances. Works when no edge is negative.',
        example: 'Google Maps finding the quickest route home: it keeps extending the fastest known routes first.',
        points: ['O((V + E) log V) with a heap.', 'Negative edges need Bellman-Ford instead.'],
      },
      {
        icon: '📚',
        title: 'Topological sort',
        idea: 'For tasks with "must come before" rules (a directed graph with no cycle), a topological order lists every task after all the tasks it depends on.',
        example: 'Your course plan: you must finish Maths 1 before Maths 2, and Programming before DSA. A valid semester order respects every rule.',
        points: ["Kahn's method: repeatedly take a task with no remaining prerequisites.", 'If tasks are left over, there is a cycle.'],
      },
    ],
  },

  'union-find': {
    intro: 'Tracking groups that merge, and connecting everything as cheaply as possible.',
    cards: [
      {
        icon: '🤝',
        title: 'Union-find (disjoint sets)',
        idea: 'Each item points to a leader of its group. find(x) follows pointers to the leader; union(a, b) joins two groups by linking one leader to the other.',
        example: 'Friend circles at college: when someone from group A befriends someone from group B, the two circles become one big circle.',
        points: ['Path compression + union by size makes it almost O(1).', 'Answers "are these two connected?" instantly.'],
      },
      {
        icon: '🔌',
        title: 'Minimum spanning tree',
        idea: 'Connect all nodes using edges of the smallest total weight, with no cycles. Kruskal: sort edges by weight and add each one that joins two different groups (checked with union-find).',
        example: 'Laying internet cables between villages with the least cable in total, while making sure every village is connected.',
        points: ['A spanning tree of V nodes has V − 1 edges.', "Prim's algorithm grows the tree from one node with a heap."],
      },
    ],
  },

  tries: {
    intro: 'Storing words letter by letter, and finding patterns inside text.',
    cards: [
      {
        icon: '🌲',
        title: 'Tries',
        idea: 'A trie stores words as paths from the root, one letter per level. Words that start the same share the same path, so checking a prefix is very fast.',
        example: 'Your phone keyboard suggesting words: after "pro" it only looks at words under the p → r → o branch.',
        points: ['Insert and search take O(length of the word).', 'Mark the node where a word ends.'],
      },
      {
        icon: '🔎',
        title: 'String matching',
        idea: 'Finding a pattern in a long text. The simple way compares at every position (O(n × m)); smarter algorithms like KMP or rolling hashes reuse what they already matched to stay near O(n + m).',
        example: 'Ctrl+F in a long PDF: a smart search does not restart from scratch after every near-miss.',
        points: ['KMP precomputes how far it can safely jump.', 'Rolling hashes compare a window in O(1) per step.'],
      },
    ],
  },

  'range-queries': {
    intro: 'Answering "what about this part of the array?" again and again, fast.',
    cards: [
      {
        icon: '📏',
        title: 'Range queries',
        idea: 'A range query asks about items from index l to r: their sum, minimum or maximum. If the array never changes, prefix sums answer sums in O(1).',
        example: 'A shop asking "how much did we sell between 10 and 20 December?" many times a day.',
        points: ['Static data: prefix sums or a sparse table.', 'Changing data needs a tree structure.'],
      },
      {
        icon: '🏗',
        title: 'Segment trees and Fenwick trees',
        idea: 'A segment tree stores the answer for each half, quarter and so on of the array, so both updating one item and answering a range take O(log n). A Fenwick (binary indexed) tree does the same for sums with less code.',
        example: 'A school report where class totals roll up into section totals and then the school total: change one student\u2019s marks and only a few totals above it change.',
        points: ['Build O(n), query and update O(log n).', 'Fenwick trees use the lowest set bit: i & (−i).'],
      },
    ],
  },
};
