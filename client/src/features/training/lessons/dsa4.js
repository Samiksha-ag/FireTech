// DSA notes, part 4: backtracking, DP, shortest paths, union-find, tries, range queries.
export default {
  backtracking: {
    icon: '🧭',
    title: 'Backtracking',
    summary: 'Backtracking builds a solution one choice at a time, and as soon as a choice cannot lead anywhere good, it undoes that choice and tries the next one.',
    sections: [
      {
        heading: 'Choose, explore, un-choose',
        text: 'Every backtracking function follows the same three steps: make a choice, recurse to explore what follows, then undo the choice so the next option starts clean.',
        example: 'Solving a maze with a pencil: walk down a path, and at a dead end, rub out your line back to the last junction and try another way.',
        code: 'def subsets(nums):\n    out, cur = [], []\n    def go(i):\n        if i == len(nums):\n            out.append(cur[:]); return\n        cur.append(nums[i]); go(i + 1)   # choose\n        cur.pop();            go(i + 1)   # un-choose\n    go(0)\n    return out',
      },
      {
        heading: 'Pruning',
        text: 'The speed comes from cutting branches early. In N-Queens, as soon as two queens attack each other, stop: there is no point placing the rest.',
        example: 'Trying combinations on a lock: if you know the first digit is wrong, you skip every code that starts with it.',
      },
    ],
    remember: ['Used for: subsets, permutations, combinations, N-Queens, Sudoku.', 'Usually exponential, so prune hard.', 'Save a copy (`cur[:]`), not the list itself.'],
    mistakes: ['Forgetting to undo the choice.', 'Appending `cur` instead of a copy, so every saved answer changes later.'],
  },

  'dynamic-programming': {
    icon: '🧩',
    title: 'Dynamic programming',
    summary: 'Dynamic programming (DP) solves a big problem by solving smaller overlapping subproblems once each and remembering their answers.',
    sections: [
      {
        heading: 'When to use DP',
        text: 'Two signs: the problem breaks into smaller versions of itself (optimal substructure), and the same small versions come up again and again (overlapping subproblems). Words like "count the ways", "minimum cost" or "longest" are hints.',
        example: 'Climbing stairs taking 1 or 2 steps: the ways to reach step 10 = ways to step 9 + ways to step 8. You do not recount step 8 from scratch every time; you write it down once.',
      },
      {
        heading: 'Top-down and bottom-up',
        text: [
          'Top-down (memoisation): write the recursion, and cache results.',
          'Bottom-up (tabulation): fill a table from the smallest cases upwards with a loop. No recursion limit, and often less memory.',
        ],
        code: 'def climb(n):          # bottom-up\n    a, b = 1, 1          # ways to step 0 and 1\n    for _ in range(n - 1):\n        a, b = b, a + b\n    return b',
      },
      {
        heading: 'How to design one',
        text: '1) Define the state: what does `dp[i]` mean, in words? 2) Write the transition: how `dp[i]` comes from smaller states. 3) Set the base cases. 4) Pick the order to fill the table. 5) Find where the final answer sits.',
        code: '# coin change: fewest coins for amount\ndp = [0] + [float("inf")] * amount\nfor a in range(1, amount + 1):\n    for c in coins:\n        if c <= a:\n            dp[a] = min(dp[a], dp[a - c] + 1)',
      },
    ],
    remember: ['Say what `dp[i]` means before writing code.', 'Time = number of states × work per state.', 'Classics: knapsack, LIS, LCS, edit distance, coin change.'],
    mistakes: ['Wrong base case (e.g. `dp[0]`).', 'Filling the table in an order where needed states are not ready yet.'],
  },

  'shortest-paths': {
    icon: '🗺',
    title: 'Shortest paths',
    summary: 'Finding the cheapest route between nodes in a weighted graph. Which algorithm you use depends on the edge weights.',
    sections: [
      {
        heading: 'Dijkstra',
        text: 'For non-negative weights. Keep a min-heap of (distance, node). Always expand the closest unfinished node, and relax its edges: if going through it is shorter, update the neighbour. O((V + E) log V).',
        example: 'Google Maps finding the fastest way home: it keeps extending the routes that are shortest so far until one reaches your house.',
        code: 'import heapq\ndef dijkstra(g, s):            # g[u] = [(v, w), ...]\n    dist = {s: 0}; h = [(0, s)]\n    while h:\n        d, u = heapq.heappop(h)\n        if d > dist[u]: continue      # stale entry\n        for v, w in g[u]:\n            if d + w < dist.get(v, float("inf")):\n                dist[v] = d + w\n                heapq.heappush(h, (d + w, v))\n    return dist',
      },
      {
        heading: 'Other algorithms',
        text: [
          'Unweighted graph: plain BFS is enough.',
          'Negative weights: Bellman-Ford, O(V·E). It also detects negative cycles.',
          'All pairs, small graph: Floyd-Warshall, O(V³).',
        ],
      },
    ],
    remember: ['No negative edges with Dijkstra.', 'Skip stale heap entries.', 'Unweighted → BFS.'],
    mistakes: ['Using Dijkstra with negative weights.', 'Marking a node done when pushed instead of when popped.'],
  },

  'topological-sort': {
    icon: '📋',
    title: 'Topological sort',
    summary: 'An ordering of tasks so that every task comes after the tasks it depends on. It only exists if there are no cycles (a DAG).',
    sections: [
      {
        heading: 'Kahn\'s algorithm',
        text: 'Count each node\'s incoming edges. Start with the nodes that have none. Each time you take a node, remove its edges; any neighbour that drops to zero becomes ready. If you cannot take every node, there is a cycle.',
        example: 'Getting dressed: socks before shoes, shirt before tie. Course prerequisites: you take DSA only after Programming Basics.',
        code: 'from collections import deque\ndef topo(n, edges):\n    g = [[] for _ in range(n)]; indeg = [0] * n\n    for a, b in edges:\n        g[a].append(b); indeg[b] += 1\n    q = deque(i for i in range(n) if indeg[i] == 0)\n    order = []\n    while q:\n        u = q.popleft(); order.append(u)\n        for v in g[u]:\n            indeg[v] -= 1\n            if indeg[v] == 0: q.append(v)\n    return order if len(order) == n else None  # None → cycle',
      },
      {
        heading: 'Where it is used',
        text: 'Build systems (compile a file after the files it imports), spreadsheet formulas (a cell is recalculated after the cells it uses), and package installers (install a library after its dependencies).',
        example: 'Cooking biryani: you soak the rice and marinate the chicken before layering, and layer before the dum. Any order that respects those arrows works.',
      },
    ],
    remember: ['Only for directed acyclic graphs.', 'O(V + E).', 'Also doable with DFS: add a node after all its children finish, then reverse.'],
    mistakes: ['Not checking for a cycle at the end.'],
  },

  'union-find': {
    icon: '🤝',
    title: 'Union-find (DSU)',
    summary: 'Union-find keeps track of groups. It answers "are these two in the same group?" and merges groups, almost in O(1).',
    sections: [
      {
        heading: 'How it works',
        text: 'Each item points to a parent; the root of the chain names the group. `find` follows parents to the root. `union` joins two groups by pointing one root at the other.',
        example: 'Friend circles at college: if Riya knows Kabir and Kabir knows Asha, they are all one group. Each group has one "leader" you can ask about.',
        code: 'parent = list(range(n))\ndef find(x):\n    while parent[x] != x:\n        parent[x] = parent[parent[x]]   # path compression\n        x = parent[x]\n    return x\ndef union(a, b):\n    ra, rb = find(a), find(b)\n    if ra == rb: return False   # already together\n    parent[ra] = rb\n    return True',
      },
      {
        heading: 'Making it fast',
        text: 'Path compression flattens chains while you search. Union by size/rank attaches the smaller tree under the bigger. Together, operations are nearly constant time.',
      },
    ],
    remember: ['Count groups, detect cycles in undirected graphs, Kruskal\'s MST.', '`union` returning False means a cycle.', 'Use path compression.'],
    mistakes: ['Comparing `parent[a] == parent[b]` instead of `find(a) == find(b)`.'],
  },

  mst: {
    icon: '🌉',
    title: 'Minimum spanning tree',
    summary: 'A minimum spanning tree (MST) connects all nodes of a weighted graph with the least total edge weight, and no cycles.',
    sections: [
      {
        heading: 'Kruskal',
        text: 'Sort edges by weight. Take each edge in order unless it would make a cycle (check with union-find). Stop at V − 1 edges. O(E log E).',
        example: 'Laying cable between villages at the lowest cost: always build the cheapest link that connects something new, never one that joins villages already connected.',
        code: 'def kruskal(n, edges):         # (w, a, b)\n    total = 0\n    for w, a, b in sorted(edges):\n        if union(a, b):\n            total += w\n    return total',
      },
      {
        heading: 'Prim',
        text: 'Grow the tree from one node, always adding the cheapest edge that leaves the tree, using a min-heap. Good for dense graphs.',
      },
    ],
    remember: ['An MST has exactly V − 1 edges.', 'Both Kruskal and Prim are greedy.', 'MST ≠ shortest path tree.'],
    mistakes: ['Thinking the MST gives shortest paths between two nodes: it does not.'],
  },

  tries: {
    icon: '🌲',
    title: 'Tries',
    summary: 'A trie (prefix tree) stores words letter by letter along paths from the root, so finding all words with a given prefix is fast.',
    sections: [
      {
        heading: 'Structure',
        text: 'Each node has children keyed by letter, plus a flag saying "a word ends here". Insert and search take O(length of the word), no matter how many words are stored.',
        example: 'Phone keyboard suggestions: type "pla" and it suggests "play", "place", "planet": all the words under the p → l → a path.',
        code: 'class Trie:\n    def __init__(self):\n        self.root = {}\n    def insert(self, w):\n        node = self.root\n        for ch in w:\n            node = node.setdefault(ch, {})\n        node["$"] = True\n    def starts_with(self, p):\n        node = self.root\n        for ch in p:\n            if ch not in node: return False\n            node = node[ch]\n        return True',
      },
      {
        heading: 'Trie vs hash set',
        text: 'A set answers "is this exact word here?" just as fast. A trie wins when you care about prefixes: count words starting with "pre", find the longest common prefix, or search a grid of letters for many words at once.',
        example: 'A contact list that filters as you type "Ra…": Rahul, Raj, Ravi. The trie walks to "R → a" once and lists everything below.',
      },
    ],
    remember: ['O(L) per word.', 'Great for autocomplete, word search, prefix counts.', 'Uses more memory than a set.'],
    mistakes: ['Forgetting the end-of-word marker, so "app" is found just because "apple" was inserted.'],
  },

  'string-algorithms': {
    icon: '🧵',
    title: 'String algorithms',
    summary: 'Fast ways to find a pattern inside text without comparing it at every position from scratch.',
    sections: [
      {
        heading: 'The naive way',
        text: 'Try the pattern at every position of the text: O(n × m) in the worst case. Fine for small inputs, too slow for big ones.',
      },
      {
        heading: 'KMP',
        text: 'KMP precomputes, for each prefix of the pattern, the longest part that is both a prefix and a suffix. On a mismatch it jumps ahead using this table instead of starting over, giving O(n + m).',
        example: 'If you are reading "ABABAC" while looking for "ABAC" and fail at the last letter, you already know the last "AB" you read could be the start of a new match.',
      },
      {
        heading: 'Rolling hash (Rabin-Karp)',
        text: 'Turn each window of text into a number (a hash). Sliding the window updates the hash in O(1). Only when hashes match do you compare letters.',
        code: 'text.find("needle")     # Python\'s built-in is already fast\n"aba" in "cabab"        # True',
      },
    ],
    remember: ['KMP and Z-algorithm: O(n + m).', 'Rolling hashes: check for collisions.', 'Use built-ins first when allowed.'],
    mistakes: ['Building substrings inside a loop (each slice is O(m)).'],
  },

  'range-queries': {
    icon: '📏',
    title: 'Range queries',
    summary: 'Answering many questions like "sum (or min) of items l to r" on an array that also keeps changing.',
    sections: [
      {
        heading: 'Choosing the tool',
        text: [
          'No updates: prefix sums give O(1) sum queries.',
          'Updates + sums: a Fenwick tree (Binary Indexed Tree) gives O(log n) for both.',
          'Updates + min/max or anything combinable: a segment tree, O(log n).',
        ],
        example: 'A cricket scoreboard that must answer "runs between over 5 and over 12" while new balls keep being bowled.',
      },
      {
        heading: 'Segment tree idea',
        text: 'Each node stores the answer for a range; its two children cover the halves. A query combines O(log n) nodes; an update changes one leaf and its O(log n) ancestors.',
      },
      {
        heading: 'Fenwick tree',
        text: 'A compact array where each index stores the sum of a block sized by its lowest set bit (`i & -i`).',
        code: 'def add(i, x):            # 1-indexed\n    while i <= n:\n        bit[i] += x; i += i & -i\ndef prefix(i):\n    s = 0\n    while i > 0:\n        s += bit[i]; i -= i & -i\n    return s',
      },
    ],
    remember: ['Static array → prefix sums.', 'Point update + range sum → Fenwick.', 'Range min/max with updates → segment tree.'],
    mistakes: ['Mixing 0-based and 1-based indexes in a Fenwick tree.'],
  },
};
