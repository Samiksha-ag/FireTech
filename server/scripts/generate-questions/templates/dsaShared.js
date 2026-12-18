// DSA arena, language-free: questions every language path shares (arrays,
// stacks and queues, sorting passes, BFS/DFS orders, heaps, DP tables, graph
// algorithms, tries…). The data is in the prompt or shown as pseudocode, and
// every answer is proved by an independent Python program in `verify`.
import { pyList } from '../lib.js';

const C = (o) => ({ arena: 'dsa', language: null, ...o });
// verify output may contain → or ², so force UTF-8 whatever the console uses.
const py = (code) => ({ language: 'python', code: `import sys\nsys.stdout.reconfigure(encoding="utf-8")\n${code}` });
const PSEUDO = 'Pseudocode';
const LETTERS = 'ABCDEFGH';

const range = (a, b, s = 1) => {
  const out = [];
  for (let i = a; s > 0 ? i < b : i > b; i += s) out.push(i);
  return out;
};
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const list = pyList;
const commas = (xs) => xs.join(', ');
const arrow = (xs) => xs.join(' → ');
const pyStr = (s) => `'${s}'`;
const pyTuples = (rows) => `[${rows.map((t) => `(${t.map((x) => (typeof x === 'string' ? pyStr(x) : x)).join(', ')})`).join(', ')}]`;
const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** n numbers 1..hi (repeats allowed). */
const ints = (r, n, lo, hi) => Array.from({ length: n }, () => r.int(lo, hi));

// ------------------------------------------------------------------ helpers
function bubblePass(a) {
  const b = [...a];
  for (let i = 0; i + 1 < b.length; i++) if (b[i] > b[i + 1]) [b[i], b[i + 1]] = [b[i + 1], b[i]];
  return b;
}
function selectionPasses(a, k) {
  const b = [...a];
  for (let i = 0; i < k; i++) {
    let m = i;
    for (let j = i + 1; j < b.length; j++) if (b[j] < b[m]) m = j;
    [b[i], b[m]] = [b[m], b[i]];
  }
  return b;
}
const asc = (a) => [...a].sort((x, y) => x - y);

function bstInsert(keys) {
  const root = { k: keys[0], l: null, r: null };
  for (const k of keys.slice(1)) {
    let n = root;
    for (;;) {
      const side = k < n.k ? 'l' : 'r';
      if (!n[side]) {
        n[side] = { k, l: null, r: null };
        break;
      }
      n = n[side];
    }
  }
  return root;
}
const preorder = (n) => (n ? [n.k, ...preorder(n.l), ...preorder(n.r)] : []);
const postorder = (n) => (n ? [...postorder(n.l), ...postorder(n.r), n.k] : []);
const heightOf = (n) => (n ? 1 + Math.max(heightOf(n.l), heightOf(n.r)) : -1);
function levelorder(root) {
  const out = [];
  const q = [root];
  while (q.length) {
    const n = q.shift();
    out.push(n.k);
    if (n.l) q.push(n.l);
    if (n.r) q.push(n.r);
  }
  return out;
}
const PY_BST = `class N:
    def __init__(s, k): s.k, s.l, s.r = k, None, None
def insert(root, k):
    if root is None: return N(k)
    if k < root.k: root.l = insert(root.l, k)
    else: root.r = insert(root.r, k)
    return root
def pre(n): return [n.k] + pre(n.l) + pre(n.r) if n else []
def post(n): return post(n.l) + post(n.r) + [n.k] if n else []
def height(n): return 1 + max(height(n.l), height(n.r)) if n else -1
def level(root):
    out, q = [], [root]
    while q:
        n = q.pop(0)
        out.append(n.k)
        q += [c for c in (n.l, n.r) if c]
    return out
`;

/** A connected random graph on n letters: a random spanning tree plus `extra` edges, labels shuffled. */
function randomGraph(r, n, extra, { directed = false } = {}) {
  const labels = r.shuffle(LETTERS.slice(0, n).split(''));
  // Keep A as the root of the spanning tree, so everything is reachable from A.
  labels.splice(labels.indexOf('A'), 1);
  labels.unshift('A');
  const pairs = [];
  const has = (u, v) => pairs.some(([a, b]) => (a === u && b === v) || (!directed && a === v && b === u));
  for (let i = 1; i < n; i++) pairs.push([labels[r.int(0, i - 1)], labels[i]]);
  for (let guard = 0; pairs.length < n - 1 + extra && guard < 200; guard++) {
    const u = labels[r.int(0, n - 1)];
    const v = labels[r.int(0, n - 1)];
    if (u !== v && !has(u, v) && !(directed && v === 'A')) pairs.push([u, v]);
  }
  const edges = pairs.map(([u, v]) => (directed || u < v ? [u, v] : [v, u])).sort((x, y) => (x.join() < y.join() ? -1 : 1));
  return { nodes: LETTERS.slice(0, n).split(''), edges };
}
function adjacency(nodes, edges, directed = false) {
  const adj = Object.fromEntries(nodes.map((c) => [c, []]));
  for (const [u, v] of edges) {
    adj[u].push(v);
    if (!directed) adj[v].push(u);
  }
  for (const c of nodes) adj[c].sort();
  return adj;
}
function bfs(adj, s, rev = false) {
  const seen = new Set([s]);
  const q = [s];
  const out = [];
  while (q.length) {
    const u = q.shift();
    out.push(u);
    for (const v of rev ? [...adj[u]].reverse() : adj[u])
      if (!seen.has(v)) {
        seen.add(v);
        q.push(v);
      }
  }
  return out;
}
function dfs(adj, s, rev = false) {
  const seen = new Set();
  const out = [];
  const go = (u) => {
    seen.add(u);
    out.push(u);
    for (const v of rev ? [...adj[u]].reverse() : adj[u]) if (!seen.has(v)) go(v);
  };
  go(s);
  return out;
}

function siftUpInsert(keys, max = false) {
  const h = [];
  const better = (a, b) => (max ? a > b : a < b);
  for (const k of keys) {
    h.push(k);
    let i = h.length - 1;
    while (i > 0 && better(h[i], h[(i - 1) >> 1])) {
      const p = (i - 1) >> 1;
      [h[i], h[p]] = [h[p], h[i]];
      i = p;
    }
  }
  return h;
}
function heapify(keys) {
  const h = [...keys];
  const down = (i) => {
    for (;;) {
      let m = i;
      for (const c of [2 * i + 1, 2 * i + 2]) if (c < h.length && h[c] < h[m]) m = c;
      if (m === i) return;
      [h[i], h[m]] = [h[m], h[i]];
      i = m;
    }
  };
  for (let i = (h.length >> 1) - 1; i >= 0; i--) down(i);
  return h;
}
function extractMin(heap, pickLarger = false) {
  const h = [...heap];
  h[0] = h.pop();
  let i = 0;
  for (;;) {
    const kids = [2 * i + 1, 2 * i + 2].filter((c) => c < h.length);
    if (!kids.length) break;
    const c = kids.length === 1 ? kids[0] : (pickLarger ? h[kids[0]] > h[kids[1]] : h[kids[0]] < h[kids[1]]) ? kids[0] : kids[1];
    if (h[c] >= h[i]) break;
    [h[i], h[c]] = [h[c], h[i]];
    i = c;
  }
  return h;
}
const PY_HEAP = `def push(h, k):
    h.append(k)
    i = len(h) - 1
    while i > 0 and h[i] < h[(i - 1) // 2]:
        p = (i - 1) // 2
        h[i], h[p] = h[p], h[i]
        i = p
def pop_min(h):
    h[0] = h.pop()
    i = 0
    while True:
        kids = [c for c in (2 * i + 1, 2 * i + 2) if c < len(h)]
        if not kids: break
        c = min(kids, key=lambda j: h[j])
        if h[c] >= h[i]: break
        h[i], h[c] = h[c], h[i]
        i = c
`;

function lcs(a, b) {
  const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  return dp[a.length][b.length];
}
function longestCommonSubstring(a, b) {
  let best = 0;
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) {
    let k = 0;
    while (i + k < a.length && j + k < b.length && a[i + k] === b[j + k]) k++;
    best = Math.max(best, k);
  }
  return best;
}
function multisetCommon(a, b) {
  const c = {};
  for (const ch of a) c[ch] = (c[ch] ?? 0) + 1;
  let n = 0;
  for (const ch of b) if (c[ch] > 0) {
    c[ch]--;
    n++;
  }
  return n;
}
function editDistance(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
  return dp[a.length][b.length];
}
function lps(p) {
  const out = Array(p.length).fill(0);
  let k = 0;
  for (let i = 1; i < p.length; i++) {
    while (k > 0 && p[i] !== p[k]) k = out[k - 1];
    if (p[i] === p[k]) k++;
    out[i] = k;
  }
  return out;
}

// ---------------------------------------------------------- Big-O of a loop
// Each loop has pseudocode to show and a Python counter that proves its growth:
// the proof counts steps at n = 64 and n = 1024 and classifies the ratio.
const BODIES = ['print i', 'total = total + i', 'count = count + 1'];
const LOOPS = [
  { o: 'O(n)', code: (b) => `for i = 0 to n − 1\n    ${b}`, py: 'for i in range(n):\n        c += 1' },
  { o: 'O(n²)', code: (b) => `for i = 0 to n − 1\n    for j = 0 to n − 1\n        ${b}`, py: 'for i in range(n):\n        for j in range(n):\n            c += 1' },
  { o: 'O(log n)', code: (b) => `i = 1\nwhile i < n\n    ${b}\n    i = i × 2`, py: 'i = 1\n    while i < n:\n        c += 1\n        i *= 2' },
  { o: 'O(log n)', code: (b) => `i = n\nwhile i > 0\n    ${b}\n    i = i div 2`, py: 'i = n\n    while i > 0:\n        c += 1\n        i //= 2' },
  { o: 'O(n log n)', code: (b) => `for i = 0 to n − 1\n    j = 1\n    while j < n\n        ${b}\n        j = j × 2`, py: 'for i in range(n):\n        j = 1\n        while j < n:\n            c += 1\n            j *= 2' },
  { o: 'O(n)', code: (b) => `for i = 0 to n − 1\n    ${b}\nfor j = 0 to n − 1\n    ${b.replace(/i\b/g, 'j')}`, py: 'for i in range(n):\n        c += 1\n    for j in range(n):\n        c += 1' },
  { o: 'O(1)', code: (b) => `for i = 1 to 100\n    ${b}`, py: 'for i in range(100):\n        c += 1' },
  { o: 'O(n²)', code: (b) => `for i = 0 to n − 1\n    for j = 0 to i − 1\n        ${b.replace(/i\b/g, 'j')}`, py: 'for i in range(n):\n        for j in range(i):\n            c += 1' },
  { o: 'O(n)', code: (b) => `i = 0\nwhile i < n\n    ${b}\n    i = i + 2`, py: 'i = 0\n    while i < n:\n        c += 1\n        i += 2' },
  { o: 'O(√n)', code: (b) => `i = 1\nwhile i × i ≤ n\n    ${b}\n    i = i + 1`, py: 'i = 1\n    while i * i <= n:\n        c += 1\n        i += 1' },
  { o: 'O(n)', code: (b) => `for i = 0 to n − 1\n    for j = 0 to 9\n        ${b}`, py: 'for i in range(n):\n        for j in range(10):\n            c += 1' },
  { o: 'O(1)', code: (b) => `i = n × n\n${b}`, py: 'c += 1' },
];
const BIG_O_WRONG = {
  'O(1)': ['O(n)', 'O(log n)', 'O(n²)'],
  'O(log n)': ['O(n)', 'O(n log n)', 'O(1)', 'O(√n)'],
  'O(√n)': ['O(n)', 'O(log n)', 'O(n²)'],
  'O(n)': ['O(n²)', 'O(log n)', 'O(n log n)', 'O(1)'],
  'O(n log n)': ['O(n²)', 'O(n)', 'O(log n)'],
  'O(n²)': ['O(n)', 'O(n log n)', 'O(2ⁿ)', 'O(n³)'],
};
const BIG_O_WHY = {
  'O(1)': 'The work does not depend on n at all, so it is constant time.',
  'O(log n)': 'i doubles (or halves) each time, so the loop runs about log₂ n times.',
  'O(√n)': 'The loop stops once i × i passes n, so it runs about √n times.',
  'O(n)': 'The work grows in a straight line with n: separate or constant-sized loops add up, they do not multiply.',
  'O(n log n)': 'An outer loop of n steps runs an inner loop that doubles j, about log₂ n steps each time: n × log n.',
  'O(n²)': 'Nested loops over n multiply. Even the triangular version, about n²/2 steps, is still O(n²).',
};
const PY_CLASSIFY = `ratio = steps(1024) / steps(64)
print('O(1)' if ratio < 1.3 else 'O(log n)' if ratio < 2.5 else 'O(√n)' if ratio < 8 else 'O(n)' if ratio < 20 else 'O(n log n)' if ratio < 100 else 'O(n²)')`;

const MASTER = [
  { rec: 'T(n) = 2T(n/2) + n', a: 2, b: 2, c: 1, why: 'merge sort' },
  { rec: 'T(n) = T(n/2) + 1', a: 1, b: 2, c: 0, why: 'binary search' },
  { rec: 'T(n) = 2T(n/2) + 1', a: 2, b: 2, c: 0, why: 'visiting every node of a balanced tree' },
  { rec: 'T(n) = 4T(n/2) + n', a: 4, b: 2, c: 1 },
  { rec: 'T(n) = 4T(n/2) + n²', a: 4, b: 2, c: 2 },
  { rec: 'T(n) = 8T(n/2) + n²', a: 8, b: 2, c: 2, why: 'naive divide-and-conquer matrix multiplication' },
  { rec: 'T(n) = T(n/2) + n', a: 1, b: 2, c: 1 },
  { rec: 'T(n) = 9T(n/3) + n', a: 9, b: 3, c: 1 },
  { rec: 'T(n) = 3T(n/3) + n', a: 3, b: 3, c: 1 },
  { rec: 'T(n) = 2T(n/2) + n²', a: 2, b: 2, c: 2 },
  { rec: 'T(n) = 4T(n/4) + n', a: 4, b: 4, c: 1 },
  { rec: 'T(n) = 3T(n/2) + n²', a: 3, b: 2, c: 2 },
  { rec: 'T(n) = 2T(n/4) + 1', a: 2, b: 4, c: 0 },
];
const POW = ['1', 'n', 'n²', 'n³'];
function masterAnswer(a, b, c) {
  const crit = Math.log(a) / Math.log(b);
  if (Math.abs(crit - c) < 1e-9) return c === 0 ? 'O(log n)' : `O(${POW[c]} log n)`;
  if (c > crit) return `O(${POW[c]})`;
  const k = Math.round(crit);
  if (Math.abs(crit - k) < 1e-9) return `O(${POW[k]})`;
  return Math.abs(crit - 0.5) < 1e-9 ? 'O(√n)' : `O(n^${crit.toFixed(2)})`;
}

// -------------------------------------------------------------- word pools
const SENTENCE_WORDS = ['data', 'stack', 'tree', 'graph', 'queue', 'heap', 'array', 'loop', 'node', 'hash', 'sort', 'code'];
const REPEAT_WORDS = ['banana', 'mississippi', 'balloon', 'committee', 'bookkeeper', 'abracadabra', 'letter', 'success', 'engineering', 'programming', 'assessment', 'coffee', 'referee', 'parallel', 'statistics'];
const EDIT_WORDS = ['kitten', 'sitting', 'sunday', 'saturday', 'flaw', 'lawn', 'horse', 'house', 'table', 'cable', 'planet', 'plant', 'python', 'typhoon', 'graph', 'grape', 'code', 'coder', 'stack', 'track'];
const TRIE_WORDS = ['car', 'cart', 'care', 'cat', 'dog', 'do', 'dot', 'door', 'tea', 'ten', 'tent', 'to', 'toe', 'top', 'tap', 'cab'];

export const DSA_SHARED_QUOTA = Object.freeze({ easy: 220, medium: 130, hard: 90 });

export const dsaShared = [
  // ================================================================== easy
  C({
    id: 'ds-array-scan',
    difficulty: 'easy',
    topic: 'arrays',
    max: 20,
    make(r) {
      const n = r.int(6, 8);
      const a = r.distinctInts(n, 1, 40);
      const lit = list(a);
      const kind = r.pick(['maxIndex', 'countGreater', 'evenSum', 'second']);
      if (kind === 'maxIndex') {
        const m = Math.max(...a);
        const i = a.indexOf(m);
        return {
          prompt: `a = ${lit}, with indices starting at 0. At which index is the largest value?`,
          verify: py(`a = ${lit}\nprint(a.index(max(a)))`),
          expected: String(i),
          distractors: [i + 1, a.indexOf(Math.min(...a)), n - 1, i === 0 ? 2 : i - 1, m],
          explanation: `The largest value is ${m}. Counting from 0, it sits at index ${i}.`,
        };
      }
      if (kind === 'countGreater') {
        const x = r.pick(a);
        const big = a.filter((v) => v > x);
        const c = big.length;
        return {
          prompt: `a = ${lit}. How many values in a are greater than ${x}?`,
          verify: py(`a = ${lit}\nprint(sum(1 for v in a if v > ${x}))`),
          expected: String(c),
          distractors: [c + 1, n - c, n - c - 1, c + 2],
          explanation: `Only values strictly greater than ${x} count: ${big.length ? commas(big) : 'none'}. ${x} itself is not greater than ${x}, so the answer is ${c}.`,
        };
      }
      if (kind === 'evenSum') {
        const even = a.filter((_, i) => i % 2 === 0);
        const s = sum(even);
        return {
          prompt: `a = ${lit}. What is the sum of the values at even indices (0, 2, 4, …)?`,
          verify: py(`a = ${lit}\nprint(sum(a[::2]))`),
          expected: String(s),
          distractors: [sum(a.filter((_, i) => i % 2 === 1)), sum(a.filter((v) => v % 2 === 0)), sum(a), s - a[0]],
          explanation: `Indices 0, 2, 4, … hold ${commas(even)}, which add up to ${s}. It is the positions that must be even, not the values.`,
        };
      }
      const d = [...a].sort((x, y) => y - x);
      return {
        prompt: `a = ${lit}. What is the second-largest value in a?`,
        verify: py(`a = ${lit}\nprint(sorted(a)[-2])`),
        expected: String(d[1]),
        distractors: [d[0], d[n - 1], d[n - 2], d[2]],
        explanation: `Sorted from largest: ${commas(d)}. The largest is ${d[0]}, so the second-largest is ${d[1]}.`,
      };
    },
  }),
  C({
    id: 'ds-stack-ops',
    difficulty: 'easy',
    topic: 'stack',
    max: 20,
    make(r) {
      const vals = r.distinctInts(8, 1, 30);
      const st = [];
      const ops = [];
      const code = [];
      let vi = 0;
      let lastPop = null;
      const steps = r.int(6, 8);
      for (let s = 0; s < steps; s++) {
        if (st.length >= 2 && r.bool(0.4)) {
          lastPop = st.pop();
          ops.push('pop');
          code.push('st.pop()');
        } else {
          const v = vals[vi++];
          st.push(v);
          ops.push(`push ${v}`);
          code.push(`st.append(${v})`);
        }
      }
      if (lastPop === null || st.length < 2) return this.make(r);
      const top = st[st.length - 1];
      return {
        prompt: `Starting with an empty stack, these operations run in order: ${commas(ops)}. Which value is on top now?`,
        verify: py(`st = []\n${code.join('\n')}\nprint(st[-1])`),
        expected: String(top),
        distractors: [lastPop, st[0], st[st.length - 2], vals[0]],
        explanation: `A stack is last in, first out: each pop removes the most recent push. Afterwards it holds (bottom to top) ${commas(st)}, so ${top} is on top.`,
      };
    },
  }),
  C({
    id: 'ds-queue-ops',
    difficulty: 'easy',
    topic: 'queue',
    max: 20,
    make(r) {
      const vals = r.distinctInts(8, 1, 30);
      const q = [];
      const ops = [];
      const code = [];
      let vi = 0;
      let lastOut = null;
      const steps = r.int(6, 8);
      for (let s = 0; s < steps; s++) {
        if (q.length >= 2 && r.bool(0.4)) {
          lastOut = q.shift();
          ops.push('dequeue');
          code.push('q.popleft()');
        } else {
          const v = vals[vi++];
          q.push(v);
          ops.push(`enqueue ${v}`);
          code.push(`q.append(${v})`);
        }
      }
      if (lastOut === null || q.length < 2) return this.make(r);
      return {
        prompt: `Starting with an empty queue, these operations run in order: ${commas(ops)}. Which value is at the front now?`,
        verify: py(`from collections import deque\nq = deque()\n${code.join('\n')}\nprint(q[0])`),
        expected: String(q[0]),
        distractors: [q[q.length - 1], lastOut, q[1], vals[0]],
        explanation: `A queue is first in, first out: dequeue removes the oldest value. Afterwards it holds (front to back) ${commas(q)}, so ${q[0]} is at the front.`,
      };
    },
  }),
  C({
    id: 'ds-linear-search',
    difficulty: 'easy',
    topic: 'searching',
    max: 18,
    make(r) {
      const n = r.int(7, 10);
      const a = r.distinctInts(n, 1, 50);
      const present = r.bool(0.75);
      let t;
      if (present) t = r.pick(a);
      else do t = r.int(1, 50); while (a.includes(t));
      const i = a.indexOf(t);
      const c = present ? i + 1 : n;
      return {
        prompt: `Linear search checks a = ${list(a)} from left to right and stops at the first match. How many comparisons does it make when searching for ${t}?`,
        verify: py(`a = ${list(a)}\nc = 0\nfor v in a:\n    c += 1\n    if v == ${t}:\n        break\nprint(c)`),
        expected: String(c),
        distractors: present ? [i, n, i + 2, n - i] : [n - 1, n + 1, 0, Math.ceil(n / 2)],
        explanation: present
          ? `${t} is at index ${i}, so the search compares against ${i + 1} value(s) before it stops.`
          : `${t} is not in the list, so linear search must compare against all ${n} values before giving up. That worst case is why it is O(n).`,
      };
    },
  }),
  C({
    id: 'ds-bubble-pass',
    difficulty: 'easy',
    topic: 'sorting',
    max: 20,
    make(r) {
      const n = r.int(5, 6);
      const a = r.distinctInts(n, 1, 30);
      const one = bubblePass(a);
      if (sameList(one, asc(a)) || sameList(one, a)) return this.make(r);
      const firstSwap = [...a];
      const k = a.findIndex((v, i) => i + 1 < n && v > a[i + 1]);
      [firstSwap[k], firstSwap[k + 1]] = [firstSwap[k + 1], firstSwap[k]];
      return {
        prompt: `Bubble sort (ascending) makes one pass over a = ${list(a)}: it compares each pair of neighbours from left to right and swaps them if the left one is bigger. What is the array after this first pass?`,
        verify: py(`a = ${list(a)}\nfor i in range(len(a) - 1):\n    if a[i] > a[i + 1]:\n        a[i], a[i + 1] = a[i + 1], a[i]\nprint(a)`),
        expected: list(one),
        distractors: [list(asc(a)), list(bubblePass(one)), list(firstSwap), list(selectionPasses(a, 1))],
        explanation: `Each swap carries the bigger value one step right, so after one pass the largest value (${Math.max(...a)}) has bubbled to the end: ${list(one)}. The rest is not sorted yet.`,
      };
    },
  }),
  C({
    id: 'ds-prefix-sums',
    difficulty: 'easy',
    topic: 'prefix-sums',
    max: 20,
    make(r) {
      const n = r.int(6, 7);
      const a = ints(r, n, 1, 9);
      const P = a.map((_, i) => sum(a.slice(0, i + 1)));
      const lit = list(a);
      if (r.bool()) {
        const k = r.int(1, n - 1);
        return {
          prompt: `a = ${lit}. Its prefix-sum array P has P[i] = a[0] + a[1] + … + a[i]. What is P[${k}]?`,
          verify: py(`from itertools import accumulate\na = ${lit}\nprint(list(accumulate(a))[${k}])`),
          expected: String(P[k]),
          distractors: [P[k - 1], k + 1 < n ? P[k + 1] : P[k] + 1, a[k], P[k] + a[k]],
          explanation: `P[${k}] adds a[0] to a[${k}]: ${a.slice(0, k + 1).join(' + ')} = ${P[k]}. P[i] includes a[i] itself.`,
        };
      }
      const lo = r.int(1, n - 3);
      const hi = r.int(lo + 1, n - 1);
      const s = P[hi] - P[lo - 1];
      return {
        prompt: `a = ${lit}, and P[i] = a[0] + … + a[i]. The sum of a[${lo}..${hi}] (both ends included) is P[${hi}] − P[${lo - 1}]. What is it?`,
        verify: py(`a = ${lit}\nprint(sum(a[${lo}:${hi + 1}]))`),
        expected: String(s),
        distractors: [P[hi] - P[lo], P[hi - 1] - P[lo - 1], P[hi], lo >= 2 ? P[hi] - P[lo - 2] : s + a[0]],
        explanation: `P[${hi}] = ${P[hi]} and P[${lo - 1}] = ${P[lo - 1]}, so the sum is ${P[hi]} − ${P[lo - 1]} = ${s} (that is ${a.slice(lo, hi + 1).join(' + ')}). After one O(n) pass, every range sum costs O(1).`,
      };
    },
  }),
  C({
    id: 'ds-two-sum-pairs',
    difficulty: 'easy',
    topic: 'two-pointers',
    max: 18,
    make(r) {
      const n = r.int(6, 8);
      const a = asc(r.distinctInts(n, 1, 20));
      const i = r.int(0, n - 2);
      const j = r.int(i + 1, n - 1);
      const t = a[i] + a[j];
      const pairs = [];
      for (let x = 0; x < n; x++) for (let y = x + 1; y < n; y++) if (a[x] + a[y] === t) pairs.push(`${a[x]} + ${a[y]}`);
      const c = pairs.length;
      const self = t % 2 === 0 && a.includes(t / 2) ? 1 : 0;
      return {
        prompt: `a = ${list(a)} is sorted. How many pairs of positions i < j have a[i] + a[j] = ${t}?`,
        verify: py(`a = ${list(a)}\nprint(sum(1 for i in range(len(a)) for j in range(i + 1, len(a)) if a[i] + a[j] == ${t}))`),
        expected: String(c),
        distractors: [c * 2, c + 1, c + self + 2, c - 1, n - 1],
        explanation: `The pairs are ${pairs.join(', ')}. Two pointers find them in O(n): start at both ends, move the left pointer up when the sum is too small and the right pointer down when it is too big.`,
      };
    },
  }),
  C({
    id: 'ds-bit-basics',
    difficulty: 'easy',
    topic: 'bit-manipulation',
    max: 20,
    make(r) {
      const kind = r.pick(['pop', 'right', 'left']);
      if (kind === 'pop') {
        const n = r.int(10, 255);
        const bin = n.toString(2);
        const c = [...bin].filter((b) => b === '1').length;
        return {
          prompt: `How many 1 bits does ${n} have in binary?`,
          verify: py(`print(bin(${n}).count('1'))`),
          expected: String(c),
          distractors: [c + 1, c - 1, bin.length - c, bin.length],
          explanation: `${n} is ${bin} in binary, which has ${c} ones (and ${bin.length - c} zeros).`,
        };
      }
      if (kind === 'right') {
        const n = r.int(20, 200);
        const k = r.int(1, 3);
        const v = n >> k;
        return {
          prompt: `What is ${n} >> ${k} (shift right by ${k} bits)?`,
          verify: py(`print(${n} >> ${k})`),
          expected: String(v),
          distractors: [n >> (k + 1), n << k, Math.floor(n / k), v + 1],
          explanation: `Shifting right by ${k} divides by 2^${k} = ${2 ** k} and drops the remainder: ${n} ÷ ${2 ** k} → ${v}.`,
        };
      }
      const n = r.int(3, 40);
      const k = r.int(1, 4);
      const v = n << k;
      return {
        prompt: `What is ${n} << ${k} (shift left by ${k} bits)?`,
        verify: py(`print(${n} << ${k})`),
        expected: String(v),
        distractors: [n * k, n << (k + 1), k > 1 ? n << (k - 1) : n + k, n >> k],
        explanation: `Shifting left by ${k} multiplies by 2^${k} = ${2 ** k}: ${n} × ${2 ** k} = ${v}.`,
      };
    },
  }),
  C({
    id: 'ds-gcd-lcm',
    difficulty: 'easy',
    topic: 'number-theory',
    max: 18,
    make(r) {
      const g0 = r.int(2, 12);
      let x;
      let y;
      do {
        x = r.int(2, 9);
        y = r.int(2, 9);
      } while (x === y);
      const a = g0 * x;
      const b = g0 * y;
      const gcd = (p, q) => (q === 0 ? p : gcd(q, p % q));
      const g = gcd(a, b);
      const l = (a * b) / g;
      const steps = [];
      for (let p = Math.max(a, b), q = Math.min(a, b); q !== 0; [p, q] = [q, p % q]) steps.push(`gcd(${p}, ${q})`);
      if (r.bool()) {
        return {
          prompt: `What is gcd(${a}, ${b}), the greatest common divisor?`,
          verify: py(`import math\nprint(math.gcd(${a}, ${b}))`),
          expected: String(g),
          distractors: [Math.min(a, b), g0 === g ? g * 2 : g0, 1, Math.abs(a - b), l],
          explanation: `Euclid's algorithm replaces (a, b) with (b, a mod b) until b is 0: ${steps.join(' → ')} → gcd(${g}, 0) = ${g}.`,
        };
      }
      return {
        prompt: `What is lcm(${a}, ${b}), the least common multiple?`,
        verify: py(`import math\nprint(${a} * ${b} // math.gcd(${a}, ${b}))`),
        expected: String(l),
        distractors: [a * b, l * 2, Math.max(a, b), g],
        explanation: `lcm(a, b) = a × b ÷ gcd(a, b) = ${a * b} ÷ ${g} = ${l}.`,
      };
    },
  }),
  C({
    id: 'ds-linked-list',
    difficulty: 'easy',
    topic: 'linked-lists',
    max: 20,
    make(r) {
      const vals = r.distinctInts(7, 1, 30);
      const start = vals.slice(0, 3);
      let L = [...start];
      let M = [...start]; // the same ops with head and tail mixed up
      const text = [];
      const code = [];
      let vi = 3;
      let prev = null;
      const k = r.int(2, 3);
      for (let s = 0; s < k; s++) {
        prev = [...L];
        const op = r.pick(L.length >= 3 ? ['head', 'tail', 'delHead', 'delTail', 'delVal'] : ['head', 'tail']);
        if (op === 'head' || op === 'tail') {
          const v = vals[vi++];
          text.push(`insert ${v} at the ${op}`);
          code.push(op === 'head' ? `L.insert(0, ${v})` : `L.append(${v})`);
          if (op === 'head') {
            L = [v, ...L];
            M = [...M, v];
          } else {
            L = [...L, v];
            M = [v, ...M];
          }
        } else if (op === 'delHead' || op === 'delTail') {
          text.push(`delete the ${op === 'delHead' ? 'head' : 'tail'}`);
          code.push(op === 'delHead' ? 'L.pop(0)' : 'L.pop()');
          L = op === 'delHead' ? L.slice(1) : L.slice(0, -1);
          M = op === 'delHead' ? M.slice(0, -1) : M.slice(1);
        } else {
          const x = r.pick(L.slice(1));
          text.push(`delete the node holding ${x}`);
          code.push(`L.remove(${x})`);
          L = L.filter((v) => v !== x);
          M = M.filter((v) => v !== x);
        }
      }
      return {
        prompt: `A singly linked list holds ${arrow(start)} (head first). Then: ${text.join('; ')}. What does it hold now, from head to tail?`,
        verify: py(`L = ${list(start)}\n${code.join('\n')}\nprint(' → '.join(map(str, L)))`),
        expected: arrow(L),
        distractors: [arrow(M), arrow([...L].reverse()), arrow(prev), arrow(start)],
        explanation: `Step by step: ${arrow(start)}, then ${text.join(', then ')}, which leaves ${arrow(L)}. Inserting or deleting at the head is O(1); reaching the tail of a singly linked list takes O(n) unless you keep a tail pointer.`,
      };
    },
  }),
  C({
    id: 'ds-hash-chaining',
    difficulty: 'easy',
    topic: 'hashing',
    max: 20,
    make(r) {
      const m = r.pick([5, 7, 10, 11]);
      const keys = r.distinctInts(6, 10, 99);
      const b = r.pick(keys) % m;
      const inB = keys.filter((k) => k % m === b);
      const used = new Set(keys.map((k) => k % m)).size;
      return {
        prompt: `A hash table has ${m} buckets, uses h(key) = key mod ${m}, and handles collisions by chaining. After inserting ${commas(keys)}, how many keys are in bucket ${b}?`,
        verify: py(`keys = ${list(keys)}\nprint(sum(1 for k in keys if k % ${m} == ${b}))`),
        expected: String(inB.length),
        distractors: [inB.length + 1, inB.length - 1, used, Math.ceil(6 / m) + 2],
        explanation: `${keys.map((k) => `${k} mod ${m} = ${k % m}`).join(', ')}. Bucket ${b} chains ${commas(inB)}, so it holds ${inB.length}.`,
      };
    },
  }),
  C({
    id: 'ds-string-ops',
    difficulty: 'easy',
    topic: 'strings',
    max: 18,
    make(r) {
      const kind = r.pick(['reverseWords', 'firstUnique', 'uniqueCount']);
      if (kind === 'reverseWords') {
        const w = r.sample(SENTENCE_WORDS, r.int(3, 4));
        const s = w.join(' ');
        const rev = [...w].reverse().join(' ');
        return {
          prompt: `What do you get when you reverse the order of the words in "${s}"?`,
          verify: py(`print(' '.join(reversed(${pyStr(s)}.split())))`),
          expected: rev,
          distractors: [[...s].reverse().join(''), w.map((x) => [...x].reverse().join('')).join(' '), [...w.slice(1), w[0]].join(' '), s],
          explanation: `Split into words (${w.join(', ')}), reverse that list, and join with spaces: "${rev}". Each word keeps its own letters in order.`,
        };
      }
      const w = r.pick(REPEAT_WORDS);
      const once = [...w].filter((c) => w.split(c).length === 2);
      if (!once.length) return this.make(r);
      if (kind === 'firstUnique') {
        const freq = (c) => w.split(c).length - 1;
        const most = [...w].reduce((a, c) => (freq(c) > freq(a) ? c : a), w[0]);
        const firstRepeat = [...w].find((c) => freq(c) > 1);
        return {
          prompt: `What is the first character in "${w}" that appears only once?`,
          verify: py(`w = ${pyStr(w)}\nprint(next(c for c in w if w.count(c) == 1))`),
          expected: once[0],
          distractors: [w[0], once[once.length - 1], most, firstRepeat, w[w.length - 1], ...new Set(w)],
          explanation: `Count each letter first (a hash map), then scan again: the first letter whose count is 1 is "${once[0]}". That is two O(n) passes.`,
        };
      }
      const distinct = new Set(w).size;
      return {
        prompt: `How many characters of "${w}" appear exactly once?`,
        verify: py(`w = ${pyStr(w)}\nprint(sum(1 for c in set(w) if w.count(c) == 1))`),
        expected: String(once.length),
        distractors: [distinct, once.length + 1, w.length - distinct, once.length - 1 || once.length + 2, once.length + 2, distinct + 1],
        explanation: `Only ${once.map((c) => `"${c}"`).join(', ')} appear once in "${w}", so ${once.length}. (It has ${distinct} distinct characters in total.)`,
      };
    },
  }),
  C({
    id: 'ds-big-o-loop',
    difficulty: 'easy',
    topic: 'complexity',
    max: 14,
    make(r) {
      const loop = r.pick(LOOPS);
      const body = r.pick(BODIES);
      return {
        prompt: 'What is the time complexity of this code, in terms of n?',
        code: loop.code(body),
        codeLabel: PSEUDO,
        verify: py(`def steps(n):\n    c = 0\n    ${loop.py}\n    return c\n${PY_CLASSIFY}`),
        expected: loop.o,
        distractors: BIG_O_WRONG[loop.o],
        explanation: BIG_O_WHY[loop.o],
      };
    },
  }),
  C({
    id: 'ds-recursion-trace',
    difficulty: 'easy',
    topic: 'recursion',
    max: 20,
    make(r) {
      const kind = r.pick(['sumDigits', 'countDigits', 'power', 'multiply']);
      if (kind === 'sumDigits' || kind === 'countDigits') {
        const x = r.int(100, 9999);
        const digits = String(x).split('').map(Number);
        const s = sum(digits);
        const d = digits.length;
        const sumD = kind === 'sumDigits';
        return {
          prompt: 'What does this print?',
          code: sumD
            ? `function f(n)\n    if n == 0\n        return 0\n    return (n mod 10) + f(n div 10)\n\nprint f(${x})`
            : `function f(n)\n    if n < 10\n        return 1\n    return 1 + f(n div 10)\n\nprint f(${x})`,
          codeLabel: PSEUDO,
          verify: py(
            sumD
              ? `def f(n):\n    if n == 0:\n        return 0\n    return n % 10 + f(n // 10)\nprint(f(${x}))`
              : `def f(n):\n    if n < 10:\n        return 1\n    return 1 + f(n // 10)\nprint(f(${x}))`,
          ),
          expected: String(sumD ? s : d),
          distractors: sumD ? [d, s - digits[d - 1], x % 10, s + 1] : [s, d + 1, d - 1, x % 10],
          explanation: sumD
            ? `n mod 10 is the last digit and n div 10 drops it, so f adds the digits one by one: ${digits.join(' + ')} = ${s}.`
            : `Each call drops the last digit and adds 1, until a single digit is left (which counts as 1): ${x} has ${d} digits.`,
        };
      }
      const a = r.int(2, 5);
      const b = r.int(2, kind === 'power' ? 5 : 7);
      const pow = kind === 'power';
      const v = pow ? a ** b : a * b;
      return {
        prompt: 'What does this print?',
        code: pow
          ? `function f(b, e)\n    if e == 0\n        return 1\n    return b × f(b, e − 1)\n\nprint f(${a}, ${b})`
          : `function f(a, b)\n    if b == 0\n        return 0\n    return a + f(a, b − 1)\n\nprint f(${a}, ${b})`,
        codeLabel: PSEUDO,
        verify: py(
          pow
            ? `def f(b, e):\n    if e == 0:\n        return 1\n    return b * f(b, e - 1)\nprint(f(${a}, ${b}))`
            : `def f(a, b):\n    if b == 0:\n        return 0\n    return a + f(a, b - 1)\nprint(f(${a}, ${b}))`,
        ),
        expected: String(v),
        distractors: pow ? [a * b, a ** (b - 1), a ** (b + 1), b ** a] : [a + b, a * (b - 1), a * b + a, a ** b],
        explanation: pow
          ? `f multiplies by ${a} once per call until e reaches 0, where it returns 1: ${Array(b).fill(a).join(' × ')} × 1 = ${v}.`
          : `f adds ${a} once per call until b reaches 0: ${Array(b).fill(a).join(' + ')} + 0 = ${v}. That is ${a} × ${b}.`,
      };
    },
  }),

  // ================================================================ medium
  C({
    id: 'ds-selection-sort',
    difficulty: 'medium',
    topic: 'sorting',
    max: 14,
    make(r) {
      const a = r.distinctInts(6, 1, 40);
      const two = selectionPasses(a, 2);
      if (sameList(two, asc(a)) || sameList(two, selectionPasses(a, 1)) || sameList(two, selectionPasses(a, 3))) return this.make(r);
      return {
        prompt: `Selection sort (ascending) runs on a = ${list(a)}. Each pass finds the smallest value in the unsorted part and swaps it to the front of that part. What is the array after 2 passes?`,
        verify: py(`a = ${list(a)}\nfor i in range(2):\n    m = min(range(i, len(a)), key=lambda j: a[j])\n    a[i], a[m] = a[m], a[i]\nprint(a)`),
        expected: list(two),
        distractors: [list(selectionPasses(a, 1)), list(selectionPasses(a, 3)), list(bubblePass(bubblePass(a))), list(asc(a))],
        explanation: `Pass 1 swaps the minimum into index 0: ${list(selectionPasses(a, 1))}. Pass 2 swaps the next smallest into index 1: ${list(two)}. Selection sort always makes O(n²) comparisons but at most n − 1 swaps.`,
      };
    },
  }),
  C({
    id: 'ds-insertion-shifts',
    difficulty: 'medium',
    topic: 'sorting',
    max: 14,
    make(r) {
      const a = r.distinctInts(6, 1, 30);
      let inv = 0;
      for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) if (a[i] > a[j]) inv++;
      if (inv < 3 || inv > 12) return this.make(r);
      return {
        prompt: `Insertion sort (ascending) takes each value of a = ${list(a)} in turn and shifts it left past every bigger value before it, one position at a time. How many one-position shifts does it make in total?`,
        verify: py(`a = ${list(a)}\nshifts = 0\nfor i in range(1, len(a)):\n    j = i\n    while j > 0 and a[j - 1] > a[j]:\n        a[j - 1], a[j] = a[j], a[j - 1]\n        shifts += 1\n        j -= 1\nprint(shifts)`),
        expected: String(inv),
        distractors: [5, inv + 1, inv - 1, 15],
        explanation: `Every shift fixes exactly one inversion, a pair that is in the wrong order. a has ${inv} inversions, so ${inv} shifts. That is why insertion sort is fast on nearly sorted data (few inversions) and O(n²) on reversed data.`,
      };
    },
  }),
  C({
    id: 'ds-binary-search-path',
    difficulty: 'medium',
    topic: 'searching',
    max: 14,
    make(r) {
      const n = r.int(9, 15);
      const a = asc(r.distinctInts(n, 1, 80));
      const present = r.bool(0.7);
      let t;
      if (present) t = r.pick(a);
      else do t = r.int(1, 80); while (a.includes(t));
      const path = (target, up) => {
        const mids = [];
        let lo = 0;
        let hi = n - 1;
        while (lo <= hi) {
          const mid = up ? Math.ceil((lo + hi) / 2) : Math.floor((lo + hi) / 2);
          mids.push(mid);
          if (a[mid] === target) break;
          if (a[mid] < target) lo = mid + 1;
          else hi = mid - 1;
        }
        return mids;
      };
      const mids = path(t, false);
      if (mids.length < 2) return this.make(r);
      return {
        prompt: `Binary search looks for ${t} in a = ${list(a)} (indices from 0), using mid = (lo + hi) div 2 and stopping when it finds the value or lo > hi. Which indices does it check, in order?`,
        verify: py(`a = ${list(a)}\nlo, hi, mids = 0, len(a) - 1, []\nwhile lo <= hi:\n    mid = (lo + hi) // 2\n    mids.append(mid)\n    if a[mid] == ${t}: break\n    if a[mid] < ${t}: lo = mid + 1\n    else: hi = mid - 1\nprint(', '.join(map(str, mids)))`),
        expected: commas(mids),
        distractors: [commas(path(t, true)), commas(mids.slice(0, -1)), commas(path(t + 1, false)), commas(path(t - 1, false)), commas([...mids, mids[mids.length - 1] + 1])],
        explanation: `It checks ${mids.map((m) => `index ${m} (${a[m]})`).join(', then ')}${present ? `, where it finds ${t}` : `, and then lo passes hi because ${t} is not there`}. Each check halves the range, so it needs at most about log₂ ${n} + 1 checks.`,
      };
    },
  }),
  C({
    id: 'ds-bst-traversal',
    difficulty: 'medium',
    topic: 'trees',
    max: 15,
    make(r) {
      const keys = r.distinctInts(r.int(6, 7), 1, 50);
      const root = bstInsert(keys);
      const kind = r.pick(['pre', 'post', 'level']);
      const orders = { pre: preorder(root), post: postorder(root), level: levelorder(root) };
      const ans = orders[kind];
      const name = { pre: 'preorder (node, left, right)', post: 'postorder (left, right, node)', level: 'level order (breadth-first)' }[kind];
      const others = Object.entries(orders).filter(([k]) => k !== kind).map(([, v]) => commas(v));
      return {
        prompt: `The keys ${commas(keys)} are inserted in that order into an empty binary search tree. What is its ${name} traversal?`,
        verify: py(`${PY_BST}root = None\nfor k in ${list(keys)}:\n    root = insert(root, k)\nprint(', '.join(map(str, ${kind}(root))))`),
        expected: commas(ans),
        distractors: [commas(asc(keys)), ...others, commas(keys), commas([...ans].reverse())],
        explanation: `${keys[0]} becomes the root; each later key goes left if smaller, right if bigger. Reading the tree ${name} gives ${commas(ans)}. (In-order would just give the keys sorted.)`,
      };
    },
  }),
  C({
    id: 'ds-bst-height',
    difficulty: 'medium',
    topic: 'trees',
    max: 12,
    make(r) {
      const n = r.int(6, 8);
      const keys = r.distinctInts(n, 1, 60);
      const h = heightOf(bstInsert(keys));
      return {
        prompt: `The keys ${commas(keys)} are inserted in that order into an empty binary search tree. What is its height, counting edges (a single node has height 0)?`,
        verify: py(`${PY_BST}root = None\nfor k in ${list(keys)}:\n    root = insert(root, k)\nprint(height(root))`),
        expected: String(h),
        distractors: [h + 1, Math.floor(Math.log2(n)), n - 1, h - 1],
        explanation: `Following the inserts, the longest path from the root ${keys[0]} down to a leaf has ${h} edges. A BST's height depends on insert order: sorted input gives a chain of height n − 1, which is why balanced trees exist.`,
      };
    },
  }),
  C({
    id: 'ds-bfs-order',
    difficulty: 'medium',
    topic: 'graphs',
    max: 15,
    make(r) {
      const n = r.int(5, 6);
      const { nodes, edges } = randomGraph(r, n, r.int(1, 3));
      const adj = adjacency(nodes, edges);
      const order = bfs(adj, 'A');
      return {
        prompt: `An undirected graph has edges ${edges.map((e) => e.join('–')).join(', ')}. Breadth-first search starts at A and visits neighbours in alphabetical order. In what order are the nodes visited?`,
        verify: py(`from collections import deque\nE = ${pyTuples(edges)}\nadj = {c: [] for c in ${pyStr(nodes.join(''))}}\nfor u, v in E:\n    adj[u].append(v)\n    adj[v].append(u)\nseen, q, out = {'A'}, deque(['A']), []\nwhile q:\n    u = q.popleft()\n    out.append(u)\n    for v in sorted(adj[u]):\n        if v not in seen:\n            seen.add(v)\n            q.append(v)\nprint(', '.join(out))`),
        expected: commas(order),
        distractors: [commas(dfs(adj, 'A')), commas(bfs(adj, 'A', true)), commas(nodes), commas(dfs(adj, 'A', true)), commas(['A', ...order.slice(1).reverse()])],
        explanation: `BFS uses a queue, so it finishes each level before going deeper: A first, then A's neighbours ${commas(adj.A)}, then their unvisited neighbours, giving ${commas(order)}.`,
      };
    },
  }),
  C({
    id: 'ds-dfs-order',
    difficulty: 'medium',
    topic: 'graphs',
    max: 15,
    make(r) {
      const n = r.int(5, 6);
      const { nodes, edges } = randomGraph(r, n, r.int(1, 3));
      const adj = adjacency(nodes, edges);
      const order = dfs(adj, 'A');
      return {
        prompt: `An undirected graph has edges ${edges.map((e) => e.join('–')).join(', ')}. Depth-first search starts at A and visits neighbours in alphabetical order. In what order are the nodes first visited?`,
        verify: py(`E = ${pyTuples(edges)}\nadj = {c: [] for c in ${pyStr(nodes.join(''))}}\nfor u, v in E:\n    adj[u].append(v)\n    adj[v].append(u)\nseen, out = set(), []\ndef go(u):\n    seen.add(u)\n    out.append(u)\n    for v in sorted(adj[u]):\n        if v not in seen:\n            go(v)\ngo('A')\nprint(', '.join(out))`),
        expected: commas(order),
        distractors: [commas(bfs(adj, 'A')), commas(dfs(adj, 'A', true)), commas(nodes), commas(bfs(adj, 'A', true)), commas(['A', ...order.slice(1).reverse()])],
        explanation: `DFS goes as deep as it can before backing up: from A it takes the alphabetically first unvisited neighbour each time, giving ${commas(order)}.`,
      };
    },
  }),
  C({
    id: 'ds-sliding-window',
    difficulty: 'medium',
    topic: 'sliding-window',
    max: 15,
    make(r) {
      const n = r.int(7, 8);
      const a = ints(r, n, 1, 9);
      const k = r.int(2, 4);
      const wins = range(0, n - k + 1).map((i) => sum(a.slice(i, i + k)));
      const best = Math.max(...wins);
      const topK = sum([...a].sort((x, y) => y - x).slice(0, k));
      return {
        prompt: `What is the largest sum of ${k} consecutive values in a = ${list(a)}?`,
        verify: py(`a = ${list(a)}\nprint(max(sum(a[i:i + ${k}]) for i in range(len(a) - ${k} + 1)))`),
        expected: String(best),
        distractors: [topK, Math.min(...wins), wins[0], best + 1, best - 1],
        explanation: `The window sums are ${commas(wins)}, so the best is ${best}. A sliding window gets each sum in O(1) from the previous one: add the value entering, subtract the one leaving. (${topK} would need values that are not next to each other.)`,
      };
    },
  }),
  C({
    id: 'ds-postfix',
    difficulty: 'medium',
    topic: 'stack',
    max: 15,
    make(r) {
      const nums = ints(r, r.int(3, 4), 1, 9);
      const tokens = [];
      let depth = 0;
      let ni = 0;
      while (ni < nums.length || depth > 1) {
        if (ni < nums.length && (depth < 2 || r.bool(0.4))) {
          tokens.push(String(nums[ni++]));
          depth++;
        } else {
          tokens.push(r.pick(['+', '-', '*']));
          depth--;
        }
      }
      const evalRpn = (swap) => {
        const st = [];
        for (const t of tokens) {
          if (!'+-*'.includes(t)) {
            st.push(Number(t));
            continue;
          }
          const b = st.pop();
          const a = st.pop();
          const [x, y] = swap ? [b, a] : [a, b];
          st.push(t === '+' ? x + y : t === '-' ? x - y : x * y);
        }
        return st[0];
      };
      const v = evalRpn(false);
      const opsOnly = tokens.filter((t) => '+-*'.includes(t));
      const fold = nums.slice(1).reduce((acc, x, i) => (opsOnly[i] === '+' ? acc + x : opsOnly[i] === '-' ? acc - x : acc * x), nums[0]);
      return {
        prompt: `Evaluate the postfix expression ${tokens.join(' ')} using a stack. What is the result?`,
        verify: py(`st = []\nfor t in ${pyStr(tokens.join(' '))}.split():\n    if t in '+-*':\n        b, a = st.pop(), st.pop()\n        st.append(a + b if t == '+' else a - b if t == '-' else a * b)\n    else:\n        st.append(int(t))\nprint(st[0])`),
        expected: String(v),
        distractors: [evalRpn(true), fold, v + 1, -v, v - 1],
        explanation: `Push numbers; on an operator, pop the top two (the top one is the right operand) and push the result. ${tokens.join(' ')} ends with ${v} on the stack. Order matters for −: 5 3 − is 2, not −2.`,
      };
    },
  }),
  C({
    id: 'ds-bit-tricks',
    difficulty: 'medium',
    topic: 'bit-manipulation',
    max: 12,
    make(r) {
      const kind = r.pick(['clear', 'low', 'xor']);
      if (kind === 'xor') {
        const pairs = r.distinctInts(4, 1, 30);
        const single = pairs.pop();
        const a = r.shuffle([...pairs, ...pairs, single]);
        return {
          prompt: `Every value in a = ${list(a)} appears twice except one. You XOR all the values together. What is the result?`,
          verify: py(`from functools import reduce\nprint(reduce(lambda x, y: x ^ y, ${list(a)}))`),
          expected: String(single),
          distractors: [0, sum(a), pairs[0], a[0] === single ? a[1] : a[0]],
          explanation: `x ^ x = 0 and x ^ 0 = x, and XOR can be done in any order, so every pair cancels and only the single value ${single} is left. O(n) time, O(1) space.`,
        };
      }
      let n;
      do n = r.int(12, 200);
      while ((n & (n - 1)) === 0);
      const bin = n.toString(2);
      if (kind === 'clear') {
        const v = n & (n - 1);
        return {
          prompt: `What is ${n} & (${n} − 1)?`,
          verify: py(`print(${n} & (${n} - 1))`),
          expected: String(v),
          distractors: [n - 1, n & -n, n ^ (n - 1), v + 1],
          explanation: `${n} is ${bin} and ${n - 1} is ${(n - 1).toString(2)}. Subtracting 1 flips the lowest 1 bit and the zeros below it, so the AND clears exactly that lowest 1 bit: ${v.toString(2)} = ${v}. Counting how often you can do this counts the 1 bits.`,
        };
      }
      const v = n & -n;
      return {
        prompt: `What is ${n} & −${n} (in two's complement)?`,
        verify: py(`print(${n} & -${n})`),
        expected: String(v),
        distractors: [n & (n - 1), 2 ** (bin.length - 1), 1, n - v],
        explanation: `${n} is ${bin}. In two's complement, −n keeps the lowest 1 bit and flips everything above it, so n & −n isolates the lowest set bit: ${v}. Fenwick trees use this trick.`,
      };
    },
  }),
  C({
    id: 'ds-loop-doubling',
    difficulty: 'medium',
    topic: 'complexity',
    max: 12,
    make(r) {
      const s = r.int(1, 3);
      const m = r.pick([2, 2, 3]);
      const n = r.int(20, 2000);
      const le = r.bool(0.3);
      let c = 0;
      for (let i = s; le ? i <= n : i < n; i *= m) c++;
      return {
        prompt: 'What does this print?',
        code: `count = 0\ni = ${s}\nwhile i ${le ? '≤' : '<'} ${n}\n    i = i × ${m}\n    count = count + 1\nprint count`,
        codeLabel: PSEUDO,
        verify: py(`count, i = 0, ${s}\nwhile i ${le ? '<=' : '<'} ${n}:\n    i *= ${m}\n    count += 1\nprint(count)`),
        expected: String(c),
        distractors: [c + 1, c - 1, Math.floor(n / m), Math.floor(Math.log2(n)) === c ? c + 2 : Math.floor(Math.log2(n))],
        explanation: `i goes ${range(0, c + 1).map((k) => s * m ** k).join(', ')}. The loop stops when i is no longer ${le ? '≤' : '<'} ${n}, after ${c} steps. Multiplying each time makes the loop O(log n), not O(n).`,
      };
    },
  }),
  C({
    id: 'ds-heap-insert',
    difficulty: 'medium',
    topic: 'heaps',
    max: 15,
    make(r) {
      const keys = r.distinctInts(r.int(6, 7), 1, 50);
      const h = siftUpInsert(keys);
      if (sameList(h, asc(keys))) return this.make(r);
      return {
        prompt: `The keys ${commas(keys)} are inserted one at a time into an empty binary min-heap stored as an array. Each insert adds the key at the end and swaps it up while it is smaller than its parent. What is the array afterwards?`,
        verify: py(`${PY_HEAP}h = []\nfor k in ${list(keys)}:\n    push(h, k)\nprint(h)`),
        expected: list(h),
        distractors: [list(asc(keys)), list(heapify(keys)), list(keys), list(siftUpInsert(keys, true))],
        explanation: `The parent of index i is (i − 1) div 2. Sifting each new key up gives ${list(h)}: every parent is smaller than its children, but the array is not fully sorted. Each insert is O(log n).`,
      };
    },
  }),
  C({
    id: 'ds-coin-greedy',
    difficulty: 'medium',
    topic: 'greedy',
    max: 12,
    make(r) {
      const coins = r.pick([
        [1, 2, 5, 10],
        [1, 5, 10, 25],
        [1, 2, 5, 10, 20, 50],
      ]);
      const amt = r.int(11, 99);
      let left = amt;
      const used = [];
      for (const c of [...coins].reverse())
        while (left >= c) {
          used.push(c);
          left -= c;
        }
      const big = coins[coins.length - 1];
      return {
        prompt: `Coins come in ${commas(coins)}. A greedy algorithm keeps taking the largest coin that still fits. How many coins does it use to make ${amt}?`,
        verify: py(`left, n = ${amt}, 0\nfor c in ${list([...coins].reverse())}:\n    n += left // c\n    left %= c\nprint(n)`),
        expected: String(used.length),
        distractors: [used.length + 1, used.length - 1, Math.floor(amt / big), new Set(used).size],
        explanation: `Greedy takes ${used.join(' + ')} = ${amt}, which is ${used.length} coins. For standard coin systems like this one greedy is optimal; for odd systems such as {1, 3, 4} it is not (6 = 3 + 3, but greedy takes 4 + 1 + 1).`,
      };
    },
  }),
  C({
    id: 'ds-kadane',
    difficulty: 'medium',
    topic: 'dynamic-programming',
    max: 12,
    make(r) {
      const a = ints(r, r.int(7, 8), -9, 9);
      if (a.filter((v) => v < 0).length < 2 || a.filter((v) => v > 0).length < 2) return this.make(r);
      let best = -Infinity;
      for (let i = 0; i < a.length; i++) for (let j = i; j < a.length; j++) best = Math.max(best, sum(a.slice(i, j + 1)));
      const pos = sum(a.filter((v) => v > 0));
      return {
        prompt: `What is the largest sum of a contiguous (non-empty) subarray of a = ${list(a)}?`,
        verify: py(`a = ${list(a)}\nbest = cur = a[0]\nfor v in a[1:]:\n    cur = max(v, cur + v)\n    best = max(best, cur)\nprint(best)`),
        expected: String(best),
        distractors: [pos, sum(a), Math.max(...a), best + 1, best - 1],
        explanation: `Kadane's algorithm keeps the best sum ending at each position: either extend the previous run or start fresh at the current value. The best run here sums to ${best}. (${pos} would need skipping the negatives, which a subarray cannot do.)`,
      };
    },
  }),
  C({
    id: 'ds-linear-probing',
    difficulty: 'medium',
    topic: 'hashing',
    max: 12,
    make(r) {
      const m = r.pick([7, 10, 11]);
      const keys = r.distinctInts(5, 10, 99);
      const slots = Array(m).fill(null);
      const where = [];
      for (const k of keys) {
        let s = k % m;
        while (slots[s] !== null) s = (s + 1) % m;
        slots[s] = k;
        where.push(s);
      }
      const last = keys[4];
      const home = last % m;
      if (where[4] === home) return this.make(r);
      return {
        prompt: `A hash table has ${m} slots (0 to ${m - 1}), uses h(key) = key mod ${m}, and resolves collisions by linear probing (try the next slot, wrapping around). The keys ${commas(keys)} are inserted in that order. In which slot does ${last} end up?`,
        verify: py(`slots = [None] * ${m}\nfor k in ${list(keys)}:\n    s = k % ${m}\n    while slots[s] is not None:\n        s = (s + 1) % ${m}\n    slots[s] = k\nprint(slots.index(${last}))`),
        expected: String(where[4]),
        distractors: [home, (where[4] + 1) % m, (home + 1) % m, last % (m - 1)],
        explanation: `${keys.map((k, i) => `${k} → ${where[i]}`).join(', ')}. ${last} hashes to ${home}, which is taken, so it probes forward to slot ${where[4]}. Clusters like this are why a table should not get too full.`,
      };
    },
  }),

  // ================================================================== hard
  C({
    id: 'ds-dijkstra',
    difficulty: 'hard',
    topic: 'shortest-paths',
    max: 14,
    make(r) {
      const n = 5;
      const { nodes, edges } = randomGraph(r, n, r.int(3, 4), { directed: true });
      const W = edges.map(([u, v]) => [u, v, r.int(1, 9)]);
      const relax = (k) => {
        const d = Object.fromEntries(nodes.map((c) => [c, c === 'A' ? 0 : Infinity]));
        for (let i = 0; i < k; i++) {
          const next = { ...d };
          for (const [u, v, w] of W) if (d[u] + w < next[v]) next[v] = d[u] + w;
          Object.assign(d, next);
        }
        return d;
      };
      const dist = relax(n - 1);
      const t = r.pick(nodes.filter((c) => c !== 'A' && Number.isFinite(dist[c])));
      const direct = W.find(([u, v]) => u === 'A' && v === t);
      let hops = 1;
      while (!Number.isFinite(relax(hops)[t])) hops++;
      const fewest = relax(hops)[t];
      if (fewest === dist[t] && r.bool(0.7)) return this.make(r);
      return {
        prompt: `A directed graph has these edges (from→to: weight): ${W.map(([u, v, w]) => `${u}→${v}: ${w}`).join(', ')}. What is the shortest-path distance from A to ${t}?`,
        verify: py(`import heapq\nE = ${pyTuples(W)}\nadj = {}\nfor u, v, w in E:\n    adj.setdefault(u, []).append((v, w))\ndist, pq = {'A': 0}, [(0, 'A')]\nwhile pq:\n    d, u = heapq.heappop(pq)\n    if d > dist[u]: continue\n    for v, w in adj.get(u, []):\n        if d + w < dist.get(v, 10**9):\n            dist[v] = d + w\n            heapq.heappush(pq, (d + w, v))\nprint(dist[${pyStr(t)}])`),
        expected: String(dist[t]),
        distractors: [fewest, direct ? direct[2] : dist[t] + 2, dist[t] + 1, dist[t] - 1, sum(W.filter(([, v]) => v === t).map(([, , w]) => w))],
        explanation: `Dijkstra's algorithm settles nodes in order of distance from A, relaxing their outgoing edges: A→${t} ends at ${dist[t]}.${fewest !== dist[t] ? ` The path with the fewest edges costs ${fewest}, so fewer hops is not always cheaper.` : ''} With non-negative weights, Dijkstra runs in O((V + E) log V).`,
      };
    },
  }),
  C({
    id: 'ds-topo-sort',
    difficulty: 'hard',
    topic: 'topological-sort',
    max: 12,
    make(r) {
      const nodes = LETTERS.slice(0, 6).split('');
      const perm = r.shuffle(nodes);
      const E = [];
      for (let guard = 0; E.length < 7 && guard < 100; guard++) {
        const i = r.int(0, 4);
        const j = r.int(i + 1, 5);
        const e = [perm[i], perm[j]];
        if (!E.some(([a, b]) => a === e[0] && b === e[1])) E.push(e);
      }
      E.sort((x, y) => (x.join() < y.join() ? -1 : 1));
      const kahn = (largest) => {
        const indeg = Object.fromEntries(nodes.map((c) => [c, 0]));
        for (const [, v] of E) indeg[v]++;
        const out = [];
        const left = new Set(nodes);
        while (left.size) {
          const ready = [...left].filter((c) => indeg[c] === 0).sort();
          const c = largest ? ready[ready.length - 1] : ready[0];
          out.push(c);
          left.delete(c);
          for (const [u, v] of E) if (u === c) indeg[v]--;
        }
        return out;
      };
      const order = kahn(false);
      return {
        prompt: `Six tasks have these dependencies (X→Y means X must be done before Y): ${E.map((e) => e.join('→')).join(', ')}. Kahn's algorithm repeatedly does the alphabetically first task with no unfinished prerequisites. In what order are the tasks done?`,
        verify: py(`import heapq\nE = ${pyTuples(E)}\nindeg = {c: 0 for c in 'ABCDEF'}\nfor u, v in E:\n    indeg[v] += 1\nready = [c for c in indeg if indeg[c] == 0]\nheapq.heapify(ready)\nout = []\nwhile ready:\n    c = heapq.heappop(ready)\n    out.append(c)\n    for u, v in E:\n        if u == c:\n            indeg[v] -= 1\n            if indeg[v] == 0:\n                heapq.heappush(ready, v)\nprint(', '.join(out))`),
        expected: commas(order),
        distractors: [commas(nodes), commas(kahn(true)), commas(perm), commas([...order].reverse())],
        explanation: `Start with the tasks nobody points to, take the alphabetically first, remove its arrows, and repeat: ${commas(order)}. A topological order exists only when the graph has no cycle.`,
      };
    },
  }),
  C({
    id: 'ds-mst',
    difficulty: 'hard',
    topic: 'mst',
    max: 14,
    make(r) {
      const n = r.int(5, 6);
      const { nodes, edges } = randomGraph(r, n, r.int(2, 4));
      const ws = r.sample(range(1, 21), edges.length);
      const W = edges.map(([u, v], i) => [u, v, ws[i]]);
      const sorted = [...W].sort((x, y) => x[2] - y[2]);
      const parent = Object.fromEntries(nodes.map((c) => [c, c]));
      const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
      const chosen = [];
      for (const [u, v, w] of sorted)
        if (find(u) !== find(v)) {
          parent[find(u)] = find(v);
          chosen.push(w);
        }
      const total = sum(chosen);
      const cheapest = sum(sorted.slice(0, n - 1).map((e) => e[2]));
      return {
        prompt: `An undirected graph has these weighted edges: ${W.map(([u, v, w]) => `${u}–${v}: ${w}`).join(', ')}. What is the total weight of its minimum spanning tree?`,
        verify: py(`E = sorted(${pyTuples(W)}, key=lambda e: e[2])\nparent = {c: c for c in ${pyStr(nodes.join(''))}}\ndef find(x):\n    while parent[x] != x:\n        x = parent[x]\n    return x\ntotal = 0\nfor u, v, w in E:\n    a, b = find(u), find(v)\n    if a != b:\n        parent[a] = b\n        total += w\nprint(total)`),
        expected: String(total),
        distractors: [cheapest === total ? total + sorted[n - 1][2] - sorted[n - 2][2] : cheapest, sum(ws), total + 1, total - 1],
        explanation: `Kruskal's algorithm takes edges from lightest to heaviest and skips any that would close a cycle. It keeps ${chosen.join(' + ')} = ${total}: ${n - 1} edges joining all ${n} nodes.${cheapest !== total ? ` The ${n - 1} lightest edges (${cheapest}) would form a cycle.` : ''}`,
      };
    },
  }),
  C({
    id: 'ds-union-find',
    difficulty: 'hard',
    topic: 'union-find',
    max: 12,
    make(r) {
      const k = r.int(4, 6);
      const ops = [];
      const parent = range(0, 8);
      const find = (x) => (parent[x] === x ? x : find(parent[x]));
      let redundant = 0;
      for (let i = 0; i < k; i++) {
        const a = r.int(0, 7);
        let b;
        do b = r.int(0, 7);
        while (b === a || ops.some(([x, y]) => (x === a && y === b) || (x === b && y === a)));
        ops.push([a, b]);
        if (find(a) === find(b)) redundant++;
        else parent[find(a)] = find(b);
      }
      const roots = new Set(range(0, 8).map(find));
      const sizeQ = r.bool();
      const x = r.int(0, 7);
      const size = range(0, 8).filter((v) => find(v) === find(x)).length;
      const ans = sizeQ ? size : roots.size;
      return {
        prompt: `Elements 0 to 7 start in their own sets. Then: ${ops.map(([a, b]) => `union(${a}, ${b})`).join(', ')}. ${sizeQ ? `How many elements are now in the same set as ${x}?` : 'How many separate sets are there now?'}`,
        verify: py(`parent = list(range(8))\ndef find(x):\n    while parent[x] != x:\n        x = parent[x]\n    return x\nfor a, b in ${pyTuples(ops)}:\n    parent[find(a)] = find(b)\n${sizeQ ? `print(sum(1 for v in range(8) if find(v) == find(${x})))` : 'print(len({find(v) for v in range(8)}))'}`),
        expected: String(ans),
        distractors: sizeQ ? [size + 1, size - 1 || size + 2, 8 - roots.size, k] : [8 - k, roots.size + 1, roots.size - 1, redundant ? 8 - k + redundant + 1 : 8 - k - 1],
        explanation: `Each union that joins two different sets reduces the count by one; ${redundant ? `${redundant} union(s) here joined elements already in the same set and changed nothing. ` : ''}That leaves ${roots.size} set(s)${sizeQ ? `, and ${x}'s set has ${size} element(s)` : ''}. With union by rank and path compression, each operation is almost O(1).`,
      };
    },
  }),
  C({
    id: 'ds-lcs',
    difficulty: 'hard',
    topic: 'dynamic-programming',
    max: 14,
    make(r) {
      const gen = () => Array.from({ length: r.int(5, 7) }, () => r.pick(['A', 'B', 'C', 'D'])).join('');
      const a = gen();
      const b = gen();
      if (a === b) return this.make(r);
      const v = lcs(a, b);
      return {
        prompt: `What is the length of the longest common subsequence of "${a}" and "${b}"?`,
        verify: py(`a, b = ${pyStr(a)}, ${pyStr(b)}\ndp = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]\nfor i in range(1, len(a) + 1):\n    for j in range(1, len(b) + 1):\n        dp[i][j] = dp[i-1][j-1] + 1 if a[i-1] == b[j-1] else max(dp[i-1][j], dp[i][j-1])\nprint(dp[-1][-1])`),
        expected: String(v),
        distractors: [multisetCommon(a, b), longestCommonSubstring(a, b), v + 1, v - 1],
        explanation: `A subsequence keeps order but may skip letters. The DP table dp[i][j] = dp[i−1][j−1] + 1 when the letters match, otherwise max(dp[i−1][j], dp[i][j−1]), gives ${v}. It runs in O(m × n).`,
      };
    },
  }),
  C({
    id: 'ds-coin-ways',
    difficulty: 'hard',
    topic: 'dynamic-programming',
    max: 12,
    make(r) {
      const coins = r.pick([
        [1, 2, 5],
        [2, 3, 5],
        [1, 3, 4],
        [1, 2, 3],
        [2, 5, 10],
      ]);
      const amt = r.int(5, 12);
      const ways = Array(amt + 1).fill(0);
      ways[0] = 1;
      for (const c of coins) for (let s = c; s <= amt; s++) ways[s] += ways[s - c];
      const ordered = Array(amt + 1).fill(0);
      ordered[0] = 1;
      for (let s = 1; s <= amt; s++) for (const c of coins) if (s >= c) ordered[s] += ordered[s - c];
      if (ways[amt] < 2) return this.make(r);
      const minC = Array(amt + 1).fill(Infinity);
      minC[0] = 0;
      for (let s = 1; s <= amt; s++) for (const c of coins) if (s >= c) minC[s] = Math.min(minC[s], minC[s - c] + 1);
      return {
        prompt: `With unlimited coins of ${commas(coins)}, in how many different ways can you make ${amt}? (Order does not matter: 1 + 2 and 2 + 1 are the same way.)`,
        verify: py(`ways = [1] + [0] * ${amt}\nfor c in ${list(coins)}:\n    for s in range(c, ${amt + 1}):\n        ways[s] += ways[s - c]\nprint(ways[${amt}])`),
        expected: String(ways[amt]),
        distractors: [ordered[amt], ways[amt] + 1, ways[amt] - 1, Number.isFinite(minC[amt]) ? minC[amt] : ways[amt] + 2],
        explanation: `Loop over coins on the outside and amounts inside: ways[s] += ways[s − coin]. That counts each combination once, giving ${ways[amt]}. Swapping the loops counts orderings instead (${ordered[amt]}).`,
      };
    },
  }),
  C({
    id: 'ds-knapsack',
    difficulty: 'hard',
    topic: 'dynamic-programming',
    max: 12,
    make(r) {
      const items = Array.from({ length: 4 }, () => [r.int(1, 6), r.int(2, 15)]);
      const cap = r.int(6, 10);
      if (sum(items.map((x) => x[0])) <= cap) return this.make(r);
      const dp = Array(cap + 1).fill(0);
      for (const [w, v] of items) for (let c = cap; c >= w; c--) dp[c] = Math.max(dp[c], dp[c - w] + v);
      const greedy = (key) => {
        let left = cap;
        let val = 0;
        for (const [w, v] of [...items].sort(key)) if (w <= left) {
          left -= w;
          val += v;
        }
        return val;
      };
      const byRatio = greedy((x, y) => y[1] / y[0] - x[1] / x[0]);
      const byValue = greedy((x, y) => y[1] - x[1]);
      return {
        prompt: `A knapsack holds weight ${cap}. Items (weight, value): ${items.map(([w, v]) => `(${w}, ${v})`).join(', ')}. Each item can be taken at most once. What is the largest total value that fits?`,
        verify: py(`items = ${pyTuples(items)}\nbest = 0\nfrom itertools import combinations\nfor k in range(len(items) + 1):\n    for pick in combinations(items, k):\n        if sum(w for w, v in pick) <= ${cap}:\n            best = max(best, sum(v for w, v in pick))\nprint(best)`),
        expected: String(dp[cap]),
        distractors: [byRatio, byValue, sum(items.map((x) => x[1])), dp[cap] - 1, dp[cap] + 1],
        explanation: `0/1 knapsack DP: for each item, dp[c] = max(dp[c], dp[c − w] + v), going down from capacity ${cap}. The best is ${dp[cap]}. Greedy by value per weight gives ${byRatio}${byRatio === dp[cap] ? ' here too, but it can fail on other inputs' : ', so greedy is not safe for 0/1 knapsack'}.`,
      };
    },
  }),
  C({
    id: 'ds-edit-distance',
    difficulty: 'hard',
    topic: 'dynamic-programming',
    max: 12,
    make(r) {
      const [a, b] = r.sample(EDIT_WORDS, 2);
      const d = editDistance(a, b);
      const ham = [...a.slice(0, Math.min(a.length, b.length))].filter((c, i) => c !== b[i]).length + Math.abs(a.length - b.length);
      return {
        prompt: `What is the edit (Levenshtein) distance from "${a}" to "${b}", counting insertions, deletions and substitutions as 1 each?`,
        verify: py(`a, b = ${pyStr(a)}, ${pyStr(b)}\nprev = list(range(len(b) + 1))\nfor i in range(1, len(a) + 1):\n    cur = [i] + [0] * len(b)\n    for j in range(1, len(b) + 1):\n        cur[j] = prev[j-1] if a[i-1] == b[j-1] else 1 + min(prev[j], cur[j-1], prev[j-1])\n    prev = cur\nprint(prev[-1])`),
        expected: String(d),
        distractors: [ham, Math.abs(a.length - b.length), d + 1, d - 1, Math.max(a.length, b.length)],
        explanation: `dp[i][j] is the cost to turn the first i letters of "${a}" into the first j of "${b}": free when the letters match, otherwise 1 + the best of delete, insert or substitute. The answer is ${d}.${ham !== d ? ` Comparing position by position gives ${ham}, which ignores that an insert can line the rest up.` : ''}`,
      };
    },
  }),
  C({
    id: 'ds-trie-nodes',
    difficulty: 'hard',
    topic: 'tries',
    max: 12,
    make(r) {
      const words = r.sample(TRIE_WORDS, r.int(4, 5));
      const prefixes = new Set();
      for (const w of words) for (let i = 1; i <= w.length; i++) prefixes.add(w.slice(0, i));
      const nodes = prefixes.size + 1;
      const letters = sum(words.map((w) => w.length));
      return {
        prompt: `The words ${words.map((w) => `"${w}"`).join(', ')} are inserted into an empty trie (one node per character, sharing common prefixes). How many nodes does the trie have, counting the root?`,
        verify: py(`words = [${words.map(pyStr).join(', ')}]\nroot, count = {}, 1\nfor w in words:\n    node = root\n    for ch in w:\n        if ch not in node:\n            node[ch] = {}\n            count += 1\n        node = node[ch]\nprint(count)`),
        expected: String(nodes),
        distractors: [letters + 1, nodes - 1, new Set(words.join('')).size + 1, letters],
        explanation: `Each distinct prefix (${[...prefixes].sort().join(', ')}) gets one node, ${prefixes.size} in all, plus the root: ${nodes}. Shared prefixes are stored once, which is what makes tries good for autocomplete.`,
      };
    },
  }),
  C({
    id: 'ds-kmp-lps',
    difficulty: 'hard',
    topic: 'string-algorithms',
    max: 12,
    make(r) {
      const alpha = r.pick(['ab', 'ab', 'abc']);
      const p = Array.from({ length: r.int(6, 8) }, () => r.pick([...alpha])).join('');
      const v = lps(p);
      if (Math.max(...v) < 2) return this.make(r);
      return {
        prompt: `In KMP string matching, lps[i] is the length of the longest proper prefix of pattern[0..i] that is also a suffix of it. What is the lps array of "${p}"?`,
        verify: py(`p = ${pyStr(p)}\nlps, k = [0] * len(p), 0\nfor i in range(1, len(p)):\n    while k and p[i] != p[k]:\n        k = lps[k - 1]\n    if p[i] == p[k]:\n        k += 1\n    lps[i] = k\nprint(lps)`),
        expected: list(v),
        distractors: [list([0, ...v.slice(0, -1)]), list(v.map((x) => (x ? x + 1 : 0))), list(v.map((x, i) => (x ? i : 0))), list([...v.slice(1), 0])],
        explanation: `Build it left to right: extend the current match when the next letter agrees, otherwise fall back to lps[k − 1]. For "${p}" that gives ${list(v)}. On a mismatch, KMP uses this table to skip ahead, so matching is O(n + m).`,
      };
    },
  }),
  C({
    id: 'ds-heap-extract',
    difficulty: 'hard',
    topic: 'heaps',
    max: 12,
    make(r) {
      const keys = r.distinctInts(r.int(6, 7), 1, 50);
      const h = siftUpInsert(keys);
      const after = extractMin(h);
      if (sameList(after, asc(after))) return this.make(r);
      return {
        prompt: `A binary min-heap is stored as the array ${list(h)}. Extract-min removes the root, moves the last element to the root, and swaps it down with its smaller child while it is bigger. What is the array afterwards?`,
        verify: py(`${PY_HEAP}h = ${list(h)}\npop_min(h)\nprint(h)`),
        expected: list(after),
        distractors: [list(h.slice(1)), list(asc(h.slice(1))), list(extractMin(h, true)), list(siftUpInsert(h.slice(1)))],
        explanation: `${h[h.length - 1]} moves to the root and sinks, always swapping with the smaller child so the heap property holds: ${list(after)}. Extract-min is O(log n).`,
      };
    },
  }),
  C({
    id: 'ds-fenwick',
    difficulty: 'hard',
    topic: 'range-queries',
    max: 12,
    make(r) {
      const n = 16;
      const i = r.int(1, 15);
      const up = [];
      for (let x = i; x <= n; x += x & -x) up.push(x);
      const down = [];
      for (let x = i; x > 0; x -= x & -x) down.push(x);
      const update = r.bool();
      const ans = update ? up : down;
      if (ans.length < 2) return this.make(r);
      return {
        prompt: update
          ? `A Fenwick (binary indexed) tree has size ${n}, indexed from 1. update(${i}) touches index ${i}, then keeps adding i & −i to i while i ≤ ${n}. Which indices does it touch?`
          : `A Fenwick (binary indexed) tree has size ${n}, indexed from 1. query(${i}) adds up the prefix sum by visiting index ${i}, then keeps subtracting i & −i from i while i > 0. Which indices does it visit?`,
        verify: py(update ? `i, out = ${i}, []\nwhile i <= ${n}:\n    out.append(i)\n    i += i & -i\nprint(', '.join(map(str, out)))` : `i, out = ${i}, []\nwhile i > 0:\n    out.append(i)\n    i -= i & -i\nprint(', '.join(map(str, out)))`),
        expected: commas(ans),
        distractors: [commas(update ? down : up), commas(range(0, 5).map((k) => i * 2 ** k).filter((x) => x <= n)), commas(ans.slice(0, -1)), commas([...ans, update ? n + 1 : 0])],
        explanation: `i & −i is the lowest set bit of i. ${update ? 'Adding it climbs to the next node whose range covers i' : 'Subtracting it jumps to the previous block of the prefix'}: ${commas(ans)}. Each step changes one bit, so both update and query are O(log n).`,
      };
    },
  }),
  C({
    id: 'ds-subset-sum',
    difficulty: 'hard',
    topic: 'backtracking',
    max: 12,
    make(r) {
      const a = asc(r.distinctInts(r.int(5, 6), 1, 12));
      const pick = a.filter(() => r.bool());
      if (pick.length < 2) return this.make(r);
      const t = sum(pick);
      let c = 0;
      for (let mask = 1; mask < 1 << a.length; mask++) if (sum(a.filter((_, i) => mask & (1 << i))) === t) c++;
      let pairs = 0;
      for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] + a[j] === t) pairs++;
      return {
        prompt: `How many subsets of {${commas(a)}} add up to exactly ${t}?`,
        verify: py(`from itertools import combinations\na = ${list(a)}\nprint(sum(1 for k in range(1, len(a) + 1) for s in combinations(a, k) if sum(s) == ${t}))`),
        expected: String(c),
        distractors: [c + 1, c - 1 || c + 2, pairs === c ? c + 3 : pairs, 2 ** a.length],
        explanation: `Backtracking decides include / exclude for each value and prunes once the running sum passes ${t}. There are ${c} subset(s) that hit ${t} exactly. Without pruning there are 2^${a.length} = ${2 ** a.length} subsets to try.`,
      };
    },
  }),
  C({
    id: 'ds-master-theorem',
    difficulty: 'hard',
    topic: 'complexity',
    max: 13,
    make(r) {
      const m = r.pick(MASTER);
      const ans = masterAnswer(m.a, m.b, m.c);
      const wrong = ['O(n)', 'O(n log n)', 'O(n²)', 'O(log n)', 'O(n² log n)', 'O(n³)', 'O(√n)', 'O(n^1.58)'].filter((x) => x !== ans);
      return {
        prompt: `A divide-and-conquer algorithm has the running time ${m.rec}${m.why ? ` (like ${m.why})` : ''}. What does it solve to?`,
        verify: py(`import math\na, b, c = ${m.a}, ${m.b}, ${m.c}\ncrit = math.log(a) / math.log(b)\nP = ['1', 'n', 'n²', 'n³']\nif abs(crit - c) < 1e-9:\n    print('O(log n)' if c == 0 else f'O({P[c]} log n)')\nelif c > crit:\n    print(f'O({P[c]})')\nelif abs(crit - round(crit)) < 1e-9:\n    print(f'O({P[round(crit)]})')\nelse:\n    print('O(√n)' if abs(crit - 0.5) < 1e-9 else f'O(n^{crit:.2f})')`),
        expected: ans,
        distractors: r.shuffle(wrong).slice(0, 4),
        explanation: `Compare the work at the top, n^${m.c}, with the total work at the leaves, n^log_${m.b}(${m.a}) = n^${+(Math.log(m.a) / Math.log(m.b)).toFixed(2)}. ${
          Math.abs(Math.log(m.a) / Math.log(m.b) - m.c) < 1e-9
            ? 'They are equal, so every level does the same work and a log n factor appears'
            : m.c > Math.log(m.a) / Math.log(m.b)
              ? 'The top level dominates'
              : 'The leaves dominate'
        }: ${ans}.`,
      };
    },
  }),
];
