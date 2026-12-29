// DSA notes, part 3: bits, number theory, searching, complexity, trees, graphs, greedy, heaps.
export default {
  'bit-manipulation': {
    icon: '💡',
    title: 'Bit manipulation',
    summary: 'Every integer is stored as bits (0s and 1s). Bit operators work on those bits directly. They are very fast and give neat tricks.',
    sections: [
      {
        heading: 'The operators',
        text: '`&` (AND: 1 only if both are 1), `|` (OR: 1 if either is 1), `^` (XOR: 1 if they differ), `~` (NOT), `<<` (shift left = multiply by 2), `>>` (shift right = divide by 2).',
        example: 'A row of light switches: each bit is one switch, on (1) or off (0). AND, OR and XOR are rules for combining two rows of switches.',
        code: '5 & 3    # 0101 & 0011 = 0001 → 1\n5 | 3    # 0111 → 7\n5 ^ 3    # 0110 → 6\n1 << 4   # 16',
      },
      {
        heading: 'Handy tricks',
        text: [
          '`n & 1` is 1 when n is odd.',
          '`n & (n - 1)` removes the lowest 1-bit, so it is 0 exactly when n is a power of two (for n > 0).',
          '`x ^ x = 0` and `x ^ 0 = x`, so XOR-ing all numbers cancels the pairs and leaves the one that appears once.',
        ],
        code: 'def single(nums):\n    r = 0\n    for x in nums:\n        r ^= x\n    return r\nsingle([4, 1, 2, 1, 2])   # 4',
      },
      {
        heading: 'Bitmasks as sets',
        text: 'An integer can stand for a set of small items: bit i is on if item i is in the set. `mask | (1 << i)` adds item i; `mask & (1 << i)` checks it.',
        example: 'An attendance register for 8 students as one number: bit 3 on means student 3 is present.',
      },
    ],
    remember: ['`n & 1` → odd check.', '`n & (n-1) == 0` → power of two.', 'XOR cancels equal pairs.'],
    mistakes: ['Operator precedence: write `(n & 1) == 0`, not `n & 1 == 0`.', 'Forgetting that Python ints are unbounded; `~5` is −6.'],
  },

  'number-theory': {
    icon: '🔢',
    title: 'Number theory',
    summary: 'GCD, primes and modular arithmetic: the maths that appears again and again in coding problems.',
    sections: [
      {
        heading: 'GCD and LCM',
        text: 'The GCD (greatest common divisor) is found quickly by Euclid\'s rule: gcd(a, b) = gcd(b, a % b), stopping when b is 0. Then lcm(a, b) = a × b / gcd(a, b).',
        example: 'You have 12 red and 18 blue balloons and want identical bunches with nothing left over: gcd = 6 bunches.',
        code: 'def gcd(a, b):\n    while b:\n        a, b = b, a % b\n    return a\ngcd(12, 18)   # 6',
      },
      {
        heading: 'Primes',
        text: 'To check if n is prime, try dividing by numbers only up to √n: if n had a factor bigger than √n, it would also have one smaller. For all primes up to N, use the Sieve of Eratosthenes, about O(N log log N).',
        code: 'def sieve(n):\n    is_p = [True] * (n + 1)\n    is_p[0] = is_p[1] = False\n    for i in range(2, int(n ** 0.5) + 1):\n        if is_p[i]:\n            for j in range(i * i, n + 1, i):\n                is_p[j] = False\n    return is_p',
      },
      {
        heading: 'Modular arithmetic',
        text: 'Answers that grow huge are asked "mod 1e9+7". You may take the mod after every + and ×, and the result stays correct. `pow(a, b, m)` computes a^b mod m fast, in O(log b).',
        example: 'A clock does arithmetic mod 12: you only care about the remainder, not how many full turns the hand made.',
      },
    ],
    remember: ['Check primes up to √n only.', 'Take mod after every step to stop overflow.', '`pow(a, b, m)` is fast exponentiation.'],
    mistakes: ['Forgetting 1 is not prime.', 'Taking mod only at the very end, after numbers have already overflowed (in Java/C++).'],
  },

  searching: {
    icon: '🔍',
    title: 'Binary search',
    summary: 'On sorted data, binary search finds an item by halving the search range each step. It takes O(log n): about 20 steps for a million items.',
    sections: [
      {
        heading: 'Halving',
        text: 'Look at the middle. If it is the target, done. If the target is bigger, throw away the left half; if smaller, throw away the right half. Repeat.',
        example: 'Finding a word in a dictionary: you open the middle, see you are too far, and only look in the first half. Nobody reads page by page.',
        code: 'def bsearch(a, x):\n    lo, hi = 0, len(a) - 1\n    while lo <= hi:\n        mid = (lo + hi) // 2\n        if a[mid] == x: return mid\n        if a[mid] < x: lo = mid + 1\n        else: hi = mid - 1\n    return -1',
      },
      {
        heading: 'Binary search on the answer',
        text: 'Binary search works on any yes/no question that flips once: "can we finish in T days?" is no, no, no, yes, yes. Search for the first yes. This solves many "minimum maximum" problems.',
        example: 'Finding the lowest oven temperature that bakes a cake in 30 minutes: try a middle temperature, then go hotter or cooler.',
      },
      {
        heading: 'Linear search',
        text: 'Unsorted data needs a linear search: check every item, O(n). Sorting costs O(n log n), so it only pays off if you will search many times.',
      },
    ],
    remember: ['Only on sorted (or monotonic) data.', 'O(log n).', 'Python: `bisect_left` / `bisect_right`.'],
    mistakes: ['Infinite loops from `lo = mid` instead of `lo = mid + 1`.', 'Mixing up `<` and `<=` in the loop condition.'],
  },

  complexity: {
    icon: '⏱',
    title: 'Time and space complexity',
    summary: 'Big-O tells you how the work grows as the input grows. It lets you predict whether a solution will be fast enough before you run it.',
    sections: [
      {
        heading: 'Common classes, fastest to slowest',
        text: 'O(1) constant · O(log n) halving · O(n) one pass · O(n log n) good sorting · O(n²) all pairs · O(2ⁿ) all subsets · O(n!) all orderings.',
        example: 'Finding a friend\'s house: O(1) is knowing the address; O(n) is knocking on every door in the street; O(n²) is asking every neighbour about every other neighbour.',
      },
      {
        heading: 'How to work it out',
        text: [
          'A loop over n items is O(n). A loop inside a loop is O(n²). Halving each step is O(log n).',
          'Drop constants and smaller terms: O(2n + 5) is just O(n), and O(n² + n) is O(n²).',
        ],
        code: 'for i in range(n):          # O(n)\n    for j in range(n):      # × O(n)\n        ...                 # = O(n²)',
      },
      {
        heading: 'Will it pass?',
        text: 'A computer does about 10⁸ simple steps a second. If n = 10⁵, O(n²) = 10¹⁰ is far too slow, but O(n log n) ≈ 2 × 10⁶ is instant. Space complexity counts extra memory the same way.',
      },
    ],
    remember: ['Big-O describes growth, not exact time.', 'Nested loops multiply; loops one after another add.', 'n up to 10⁵ → aim for O(n log n) or better.'],
    mistakes: ['Forgetting hidden costs: `x in list`, slicing, and `list.pop(0)` are all O(n).', 'Ignoring the memory used by recursion.'],
  },

  amortized: {
    icon: '💰',
    title: 'Amortised cost',
    summary: 'Some operations are usually cheap but sometimes expensive. Amortised cost is the average cost per operation over a long run.',
    sections: [
      {
        heading: 'The growing list',
        text: 'A Python list has spare room. Appending is O(1) until it is full; then it copies everything into an array about twice as big, which is O(n). Because doubling happens rarely, the average append is still O(1).',
        example: 'Moving to a bigger flat is expensive, but you only do it when the family grows a lot, so spread over the years the cost per month is small.',
      },
      {
        heading: 'Not the same as average case',
        text: 'Amortised is a guarantee over any sequence of operations, not luck with the input. Even in the worst sequence, n appends cost O(n) in total.',
      },
    ],
    remember: ['`append` is amortised O(1).', 'Doubling capacity is what makes it work.', 'Union-find and monotonic stacks are also amortised.'],
    mistakes: ['Saying one append is "always O(1)": a single one can be O(n).'],
  },

  trees: {
    icon: '🌳',
    title: 'Trees',
    summary: 'A tree is a hierarchy: one root at the top, and each node has children below it, with no loops. A binary tree has at most two children per node.',
    sections: [
      {
        heading: 'Words to know',
        text: 'Root (top node), leaf (no children), parent/child, depth (distance from the root), height (longest path down). A tree with n nodes has n − 1 edges.',
        example: 'A family tree, or the folders on your laptop: one top folder, folders inside it, files at the bottom as leaves.',
      },
      {
        heading: 'Traversals',
        text: [
          'Depth-first: preorder (node, left, right), inorder (left, node, right), postorder (left, right, node). These are short recursive functions.',
          'Breadth-first (level order): visit level by level with a queue.',
        ],
        code: 'def inorder(node):\n    if not node: return\n    inorder(node.left)\n    print(node.val)\n    inorder(node.right)',
      },
      {
        heading: 'Binary search trees (BST)',
        text: 'In a BST, everything on the left is smaller than the node and everything on the right is bigger. Search, insert and delete take O(height): O(log n) if balanced, O(n) if it becomes a long chain. Inorder traversal of a BST gives sorted order.',
        example: 'A guessing game: "Is it bigger than 50?" Each answer sends you left or right and halves what is left.',
      },
    ],
    remember: ['Most tree problems: solve for the left and right subtrees, then combine.', 'BST inorder = sorted.', 'Balanced trees keep height O(log n).'],
    mistakes: ['Forgetting the `None` (empty child) base case.', 'Checking only a node\'s direct children when validating a BST: the whole subtree must obey the rule.'],
  },

  graphs: {
    icon: '🕸',
    title: 'Graphs',
    summary: 'A graph is a set of nodes (vertices) joined by edges. It models anything with connections: roads, friendships, web links, course prerequisites.',
    sections: [
      {
        heading: 'Storing a graph',
        text: 'An adjacency list keeps, for each node, the list of its neighbours. It uses O(V + E) memory and is the usual choice. Edges can be directed (one-way) or undirected, weighted or not.',
        example: 'A metro map: stations are nodes, the lines between stations are edges.',
        code: 'from collections import defaultdict\ng = defaultdict(list)\nfor a, b in [(1, 2), (1, 3), (2, 4)]:\n    g[a].append(b)\n    g[b].append(a)   # undirected',
      },
      {
        heading: 'BFS and DFS',
        text: [
          'BFS explores in rings using a queue: first all nodes 1 step away, then 2 steps. In an unweighted graph it finds the shortest path.',
          'DFS goes as deep as possible before backing up (stack or recursion). Good for connected parts, cycles and paths.',
        ],
        example: 'BFS is news spreading: first your friends hear it, then their friends. DFS is exploring a maze by always taking the next corridor until a dead end, then backing up.',
        code: 'from collections import deque\ndef bfs(g, start):\n    dist = {start: 0}\n    q = deque([start])\n    while q:\n        u = q.popleft()\n        for v in g[u]:\n            if v not in dist:\n                dist[v] = dist[u] + 1\n                q.append(v)\n    return dist',
      },
      {
        heading: 'Visited sets',
        text: 'Graphs can have cycles, so always mark nodes as visited, or you will go round in circles forever. Grids are graphs too: each cell connects to its 4 neighbours.',
      },
    ],
    remember: ['BFS/DFS are O(V + E).', 'Unweighted shortest path → BFS.', 'Mark visited when you add to the queue, not when you pop.'],
    mistakes: ['No visited set → infinite loop.', 'Deep recursion DFS on a huge grid → stack overflow.'],
  },

  greedy: {
    icon: '🍰',
    title: 'Greedy algorithms',
    summary: 'A greedy algorithm makes the best-looking choice at each step and never looks back. When it works it is simple and fast, but it does not always work.',
    sections: [
      {
        heading: 'The idea',
        text: 'At every step take the locally best option: the earliest-ending meeting, the biggest coin, the cheapest edge. You need a reason (a proof or exchange argument) that local best leads to global best.',
        example: 'Planning the most meetings in one room: always pick the meeting that finishes earliest, so the room frees up soonest for the rest.',
        code: 'def max_meetings(meets):          # (start, end)\n    count, free_at = 0, float("-inf")\n    for s, e in sorted(meets, key=lambda m: m[1]):\n        if s >= free_at:\n            count += 1; free_at = e\n    return count',
      },
      {
        heading: 'When greedy fails',
        text: 'With coins 1, 3 and 4, making 6 greedily gives 4 + 1 + 1 (3 coins), but 3 + 3 (2 coins) is better. When greedy fails, the problem usually needs dynamic programming.',
        example: 'Always taking the shortest road at each junction does not guarantee the shortest trip home.',
      },
    ],
    remember: ['Greedy usually starts with sorting.', 'Test it on small tricky cases before trusting it.', 'Interval scheduling, Huffman coding, Dijkstra and Kruskal are greedy.'],
    mistakes: ['Assuming greedy works without checking a counter-example.', 'Sorting by the wrong key (start time instead of end time).'],
  },

  heaps: {
    icon: '⛰',
    title: 'Heaps and priority queues',
    summary: 'A heap always gives you the smallest (or largest) item in O(1), and adding or removing an item takes O(log n). It powers priority queues.',
    sections: [
      {
        heading: 'How it is organised',
        text: 'A min-heap is a complete binary tree where every parent is smaller than its children, so the root is the minimum. It is stored in a plain array: the children of index i are at 2i + 1 and 2i + 2.',
        example: 'A hospital emergency room: whoever is most serious is treated next, not whoever came first.',
        code: 'import heapq\nh = []\nheapq.heappush(h, 5)\nheapq.heappush(h, 1)\nheapq.heappush(h, 3)\nheapq.heappop(h)   # 1 (the smallest)',
      },
      {
        heading: 'Top-k problems',
        text: 'To keep the k largest items of a long stream, keep a min-heap of size k: if a new item is bigger than the root, pop the root and push the new one. That is O(n log k).',
        code: 'def top_k(nums, k):\n    h = []\n    for x in nums:\n        heapq.heappush(h, x)\n        if len(h) > k:\n            heapq.heappop(h)\n    return h',
      },
      {
        heading: 'Max-heap in Python',
        text: '`heapq` is a min-heap only. For a max-heap, push negative values and flip the sign back when you pop. Push tuples like `(priority, item)` to order by priority.',
      },
    ],
    remember: ['Peek min: O(1). Push/pop: O(log n).', 'Building a heap from a list (`heapify`) is O(n).', 'Dijkstra and "merge k sorted lists" use heaps.'],
    mistakes: ['Thinking a heap is fully sorted: only the root is guaranteed.', 'Forgetting to negate for a max-heap in Python.'],
  },
};
