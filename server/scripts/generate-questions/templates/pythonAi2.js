// AI arena, set 2: Python data handling, statistics, classic ML and neural-net
// arithmetic, plus code-free sizing questions (chunks, context budgets,
// parameters, conv shapes). Python snippets are run for real; code-free
// questions carry a Python proof in `verify`. Floats are kept exact (dyadic
// values, or the same IEEE operations in the same order), so the model's
// repr() matches Python's.
import { pyFloat, pyList } from '../lib.js';

const T = (o) => ({ arena: 'ai', language: 'python', set: 'b2', ...o });
/** Code-free: shown without code, proved by a Python program. Group `ai/any`. */
const C = (o) => ({ arena: 'ai', language: null, ...o });
const py = (code) => ({ language: 'python', code });
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const LABELS = ['cat', 'dog', 'owl', 'fox', 'bee', 'yak'];
const pyStr = (s) => `'${s}'`;
const pyFloats = (xs) => `[${xs.map(pyFloat).join(', ')}]`;
/** Python's round(x, k) for values that are never exact ties (true here: exp() results). */
const roundTo = (x, k) => Number(x.toFixed(k));
const pyDict = (entries) => `{${entries.map(([k, v]) => `'${k}': ${v}`).join(', ')}}`;

export const pythonAi2 = [
  // ======================================================================= EASY
  T({
    id: 'ai2-list-comp',
    difficulty: 'easy',
    topic: 'python-data',
    max: 20,
    make(r) {
      const xs = r.distinctInts(6, 1, 20);
      const k = r.int(2, 5);
      const even = r.bool();
      const keep = (x) => (even ? x % 2 === 0 : x % 2 === 1);
      const out = xs.filter(keep).map((x) => x * k);
      if (!out.length) return this.make(r);
      return {
        code: `xs = ${pyList(xs)}\nprint([x * ${k} for x in xs if x % 2 == ${even ? 0 : 1}])`,
        expected: pyList(out),
        distractors: [pyList(xs.map((x) => x * k)), pyList(xs.filter(keep)), pyList(xs.filter((x) => !keep(x)).map((x) => x * k))],
        explanation: `The if keeps only the ${even ? 'even' : 'odd'} values (${xs.filter(keep).join(', ')}), then each is multiplied by ${k}: ${pyList(out)}.`,
      };
    },
  }),
  T({
    id: 'ai2-dict-count',
    difficulty: 'easy',
    topic: 'python-data',
    max: 20,
    make(r) {
      const classes = r.sample(LABELS, r.int(2, 3));
      const labels = Array.from({ length: r.int(5, 7) }, () => r.pick(classes));
      const counts = new Map();
      for (const y of labels) counts.set(y, (counts.get(y) ?? 0) + 1);
      const entries = [...counts];
      const sortedEntries = [...entries].sort(([a], [b]) => a.localeCompare(b));
      return {
        code: `labels = [${labels.map(pyStr).join(', ')}]\ncounts = {}\nfor y in labels:\n    counts[y] = counts.get(y, 0) + 1\nprint(counts)`,
        expected: pyDict(entries),
        distractors: [
          pyDict(sortedEntries),
          pyDict(entries.map(([k]) => [k, 1])),
          pyDict(entries.map(([k, v], i) => [k, i === 0 ? v + 1 : v])),
          `[${entries.map(([k, v]) => `('${k}', ${v})`).join(', ')}]`,
        ],
        explanation: `get(y, 0) returns 0 the first time a label is seen, so each label's count goes up by one per occurrence. Dicts keep insertion order: ${pyDict(entries)}. This is how you check class balance before training.`,
      };
    },
  }),
  T({
    id: 'ai2-slicing',
    difficulty: 'easy',
    topic: 'python-data',
    max: 20,
    make(r) {
      const xs = r.distinctInts(r.int(6, 7), 1, 40);
      const a = r.int(1, 2);
      const ops = [
        [`xs[${a}:${a + 3}]`, xs.slice(a, a + 3), [xs.slice(a, a + 4), xs.slice(a - 1, a + 3), xs.slice(a + 1, a + 4)], `xs[${a}:${a + 3}] takes indexes ${a}, ${a + 1} and ${a + 2}: the end index is excluded.`],
        ['xs[::-1]', [...xs].reverse(), [xs, [...xs].reverse().slice(1), [...xs].sort((p, q) => p - q)], 'A step of -1 walks backwards, so xs[::-1] is a reversed copy.'],
        ['xs[-2:]', xs.slice(-2), [xs.slice(0, 2), xs.slice(-3), [xs.at(-2)]], 'Negative indexes count from the end, so xs[-2:] is the last two items.'],
        ['xs[::2]', xs.filter((_, i) => i % 2 === 0), [xs.filter((_, i) => i % 2 === 1), xs.slice(0, 2), xs.slice(0, Math.ceil(xs.length / 2))], 'A step of 2 takes every second item, starting at index 0.'],
        [`xs[:${a + 2}]`, xs.slice(0, a + 2), [xs.slice(0, a + 3), xs.slice(a + 2), xs.slice(1, a + 2)], `xs[:${a + 2}] takes the first ${a + 2} items (indexes 0 to ${a + 1}).`],
      ];
      const [expr, out, wrong, why] = r.pick(ops);
      return {
        code: `xs = ${pyList(xs)}\nprint(${expr})`,
        expected: pyList(out),
        distractors: wrong.map(pyList),
        explanation: why,
      };
    },
  }),
  T({
    id: 'ai2-mean-median',
    difficulty: 'easy',
    topic: 'statistics',
    max: 20,
    make(r) {
      const n = 5;
      const xs = r.distinctInts(n, 1, 30);
      const s = [...xs].sort((a, b) => a - b);
      const mean = sum(xs) / n;
      if (r.bool()) {
        return {
          code: `xs = ${pyList(xs)}\nprint(sum(xs) / len(xs))`,
          expected: pyFloat(mean),
          distractors: [pyFloat(s[2]), String(sum(xs)), pyFloat(sum(xs) / (n - 1)), String(Math.floor(mean))],
          explanation: `The mean is the total divided by the count: ${sum(xs)} / ${n} = ${pyFloat(mean)}. In Python 3, / always gives a float.`,
        };
      }
      return {
        code: `xs = ${pyList(xs)}\ns = sorted(xs)\nprint(s[len(s) // 2])`,
        expected: String(s[2]),
        distractors: [xs[2], s[1], s[3], Math.round(mean)],
        explanation: `The median is the middle value after sorting: ${pyList(s)} → ${s[2]}. Unlike the mean, it isn't pulled around by outliers.`,
      };
    },
  }),
  T({
    id: 'ai2-train-split',
    difficulty: 'easy',
    topic: 'ml-basics',
    max: 15,
    make(r) {
      const n = r.int(10, 100) * 10 + r.pick([0, 5]);
      const p = r.pick([70, 75, 80, 90]);
      const train = Math.floor((n * p) / 100);
      return {
        code: `n = ${n}\ntrain = n * ${p} // 100\nprint(train, n - train)`,
        expected: `${train} ${n - train}`,
        distractors: [`${n - train} ${train}`, `${train} ${n}`, `${p} ${100 - p}`],
        explanation: `${p}% of ${n} rows is ${train} for training (// rounds down); the remaining ${n - train} are held back for testing. The model must never see the test rows while training.`,
      };
    },
  }),
  T({
    id: 'ai2-threshold',
    difficulty: 'easy',
    topic: 'classification',
    max: 20,
    make(r) {
      const t = r.pick([0.3, 0.5, 0.6, 0.7]);
      const probs = Array.from({ length: 5 }, () => r.int(5, 95) / 100);
      if (r.bool(0.4)) probs[r.int(0, 4)] = t; // a probability exactly at the threshold
      const out = probs.map((p) => (p >= t ? 1 : 0));
      const strict = probs.map((p) => (p > t ? 1 : 0));
      return {
        code: `probs = [${probs.map((p) => String(p)).join(', ')}]\nprint([1 if p >= ${t} else 0 for p in probs])`,
        expected: pyList(out),
        distractors: [pyList(strict), pyList(out.map((b) => 1 - b)), pyList(probs.map((p) => (p >= 0.5 ? 1 : 0))), pyList(out.map((b, i) => (i === 0 ? 1 - b : b))), pyList(out.map((b, i) => (i === 4 ? 1 - b : b))), String(sum(out))],
        explanation: `Each probability at or above ${t} becomes class 1. Changing the threshold trades precision against recall without retraining the model.`,
      };
    },
  }),
  T({
    id: 'ai2-error-count',
    difficulty: 'easy',
    topic: 'metrics',
    max: 15,
    make(r) {
      const n = 8;
      const yt = Array.from({ length: n }, () => r.int(0, 1));
      const yp = Array.from({ length: n }, () => r.int(0, 1));
      const fp = yt.filter((t, i) => t === 0 && yp[i] === 1).length;
      const fn = yt.filter((t, i) => t === 1 && yp[i] === 0).length;
      const tp = yt.filter((t, i) => t === 1 && yp[i] === 1).length;
      const askFp = r.bool();
      return {
        code: `y_true = ${pyList(yt)}\ny_pred = ${pyList(yp)}\nprint(sum(1 for t, p in zip(y_true, y_pred) if ${askFp ? 'p == 1 and t == 0' : 'p == 0 and t == 1'}))`,
        expected: String(askFp ? fp : fn),
        distractors: [askFp ? fn : fp, fp + fn, tp],
        explanation: askFp
          ? `This counts false positives: predicted 1 where the truth is 0. There are ${fp} (and ${fn} false negatives).`
          : `This counts false negatives: predicted 0 where the truth is 1, the cases a model "misses". There are ${fn} (and ${fp} false positives).`,
      };
    },
  }),

  // ===================================================================== MEDIUM
  T({
    id: 'ai2-variance',
    difficulty: 'medium',
    topic: 'statistics',
    max: 15,
    make(r) {
      const xs = r.distinctInts(4, 1, 20);
      if (sum(xs) % 4 !== 0) return this.make(r);
      const m = sum(xs) / 4;
      const ss = sum(xs.map((x) => (x - m) ** 2));
      const v = ss / 4;
      return {
        code: `xs = ${pyList(xs)}\nm = sum(xs) / len(xs)\nprint(sum((x - m) ** 2 for x in xs) / len(xs))`,
        expected: pyFloat(v),
        distractors: [pyFloat(ss / 3), pyFloat(Math.sqrt(v)), pyFloat(ss), pyFloat(m)],
        explanation: `The mean is ${pyFloat(m)}. The squared distances from it sum to ${ss}, and dividing by n = 4 gives the (population) variance ${pyFloat(v)}. Its square root is the standard deviation.`,
      };
    },
  }),
  T({
    id: 'ai2-sigmoid',
    difficulty: 'medium',
    topic: 'activation-functions',
    max: 15,
    make(r) {
      const xs = r.sample([-4, -3, -2, -1, 1, 2, 3, 4], 3);
      const sig = (x) => 1 / (1 + Math.exp(-x));
      const out = xs.map((x) => roundTo(sig(x), 2));
      return {
        code: `import math\nxs = ${pyList(xs)}\nprint([round(1 / (1 + math.exp(-x)), 2) for x in xs])`,
        expected: pyFloats(out),
        distractors: [pyFloats(out.map((p) => roundTo(1 - p, 2))), pyList(xs.map((x) => (x > 0 ? 1 : 0))), pyFloats(xs.map((x) => roundTo(sig(x), 1))), pyList(xs.map((x) => Math.max(0, x)))],
        explanation: `Sigmoid squashes any number into (0, 1): positive inputs land above 0.5, negative ones below, and sigmoid(-x) = 1 − sigmoid(x). Rounded: ${pyFloats(out)}.`,
      };
    },
  }),
  T({
    id: 'ai2-softmax-argmax',
    difficulty: 'medium',
    topic: 'classification',
    max: 15,
    make(r) {
      const labels = r.sample(LABELS, 4);
      const logits = r.distinctInts(4, -30, 30).map((v) => v / 10);
      const best = logits.indexOf(Math.max(...logits));
      const worst = logits.indexOf(Math.min(...logits));
      const biggestAbs = logits.map(Math.abs).indexOf(Math.max(...logits.map(Math.abs)));
      return {
        code: `import math\nlabels = [${labels.map(pyStr).join(', ')}]\nlogits = [${logits.map(String).join(', ')}]\nexps = [math.exp(z) for z in logits]\nprobs = [e / sum(exps) for e in exps]\nprint(labels[probs.index(max(probs))])`,
        expected: labels[best],
        distractors: [labels[worst], labels[biggestAbs], ...labels],
        explanation: `Softmax turns logits into probabilities but keeps their order, so the largest logit (${logits[best]}) always gets the largest probability: ${labels[best]}. Picking the class never needs the softmax itself.`,
      };
    },
  }),
  T({
    id: 'ai2-knn',
    difficulty: 'medium',
    topic: 'knn',
    max: 15,
    make(r) {
      const classes = r.sample(['red', 'blue', 'green', 'gold'], 3);
      const xs = r.distinctInts(7, 0, 40);
      const pts = xs.map((x) => [x, r.pick(classes)]);
      const q = r.int(5, 35);
      const d = pts.map(([x]) => Math.abs(x - q));
      if (new Set(d).size !== d.length) return this.make(r);
      const nearest = [...pts].sort((a, b) => Math.abs(a[0] - q) - Math.abs(b[0] - q)).slice(0, 3);
      const votes = new Map();
      for (const [, c] of nearest) votes.set(c, (votes.get(c) ?? 0) + 1);
      const top = Math.max(...votes.values());
      if (top < 2) return this.make(r);
      const winner = [...votes].find(([, v]) => v === top)[0];
      if (nearest[0][1] === winner && r.bool(0.5)) return this.make(r); // prefer cases where k=1 would disagree
      const all = ['red', 'blue', 'green', 'gold'];
      return {
        code: `from collections import Counter\npoints = [${pts.map(([x, c]) => `(${x}, '${c}')`).join(', ')}]\nq = ${q}\nnearest = sorted(points, key=lambda p: abs(p[0] - q))[:3]\nprint(Counter(c for _, c in nearest).most_common(1)[0][0])`,
        expected: winner,
        distractors: [nearest[0][1], ...all],
        explanation: `The 3 points nearest to ${q} are ${nearest.map(([x, c]) => `${x} (${c})`).join(', ')}. The majority label among them wins: ${winner}.${nearest[0][1] !== winner ? ` With k = 1 the answer would have been ${nearest[0][1]}.` : ''}`,
      };
    },
  }),
  T({
    id: 'ai2-precision-at-k',
    difficulty: 'medium',
    topic: 'evaluation',
    max: 15,
    make(r) {
      const ids = r.sample(['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9'], 7);
      const retrieved = ids.slice(0, 5);
      const relevant = r.sample([...retrieved, ...ids.slice(5)], r.int(2, 4));
      const k = r.pick([3, 5]);
      const hits = retrieved.slice(0, k).filter((d) => relevant.includes(d)).length;
      const askRecall = r.bool();
      const v = askRecall ? hits / relevant.length : hits / k;
      return {
        code: `retrieved = [${retrieved.map(pyStr).join(', ')}]\nrelevant = {${relevant.map(pyStr).join(', ')}}\nk = ${k}\nhits = sum(1 for d in retrieved[:k] if d in relevant)\nprint(hits / ${askRecall ? 'len(relevant)' : 'k'})`,
        expected: pyFloat(v),
        distractors: [pyFloat(askRecall ? hits / k : hits / relevant.length), String(hits), pyFloat(hits / retrieved.length), pyFloat((hits + 1) / k)],
        explanation: askRecall
          ? `${hits} of the ${relevant.length} relevant documents appear in the top ${k}, so recall@${k} = ${hits}/${relevant.length}.`
          : `${hits} of the top ${k} results are relevant, so precision@${k} = ${hits}/${k}. It measures how much of what you show is useful; recall@k measures how much of what is useful you found.`,
      };
    },
  }),
  T({
    id: 'ai2-bigrams',
    difficulty: 'medium',
    topic: 'nlp',
    max: 12,
    make(r) {
      const vocab = r.sample(['the', 'cat', 'sat', 'on', 'mat', 'a', 'dog', 'ran'], 4);
      const words = Array.from({ length: r.int(6, 8) }, () => r.pick(vocab));
      const pairs = new Set(words.slice(1).map((w, i) => `${words[i]} ${w}`));
      const uniqWords = new Set(words).size;
      const askPairs = r.bool();
      return {
        code: askPairs
          ? `words = "${words.join(' ')}".split()\nprint(len(set(zip(words, words[1:]))))`
          : `words = "${words.join(' ')}".split()\nprint(len(set(words)))`,
        expected: String(askPairs ? pairs.size : uniqWords),
        distractors: askPairs ? [words.length - 1, uniqWords, words.length, pairs.size + 1] : [words.length, pairs.size, uniqWords + 1, uniqWords - 1],
        explanation: askPairs
          ? `zip(words, words[1:]) makes every adjacent pair (${words.length - 1} of them); set() removes repeats, leaving ${pairs.size} distinct bigrams.`
          : `set() keeps each distinct word once: ${uniqWords} different words out of ${words.length}. That is the vocabulary of this text.`,
      };
    },
  }),

  // ======================================================================= HARD
  T({
    id: 'ai2-gradient-descent',
    difficulty: 'hard',
    topic: 'gradient-descent',
    max: 15,
    make(r) {
      const t = r.int(-5, 10);
      const w0 = t + r.pick([-8, -6, -4, 4, 6, 8]);
      const lr = r.pick([0.25, 0.75]);
      const k = r.int(1, 3);
      const run = (steps, sign = 1) => {
        let w = w0;
        for (let i = 0; i < steps; i++) w = w - sign * lr * (2 * (w - t));
        return w;
      };
      const w = run(k);
      return {
        code: `t = ${t}\nw = ${w0}\nfor _ in range(${k}):\n    grad = 2 * (w - t)\n    w = w - ${lr} * grad\nprint(w)`,
        expected: pyFloat(w),
        distractors: [pyFloat(run(k - 1)), pyFloat(run(k + 1)), pyFloat(t), k === 1 ? pyFloat(run(1, -1)) : pyFloat(run(1))],
        explanation:
          lr === 0.25
            ? `The loss (w − t)² has gradient 2(w − t). With learning rate 0.25 each step moves w halfway to t = ${t}: after ${k} step(s) w = ${pyFloat(w)}.`
            : `With learning rate 0.75 each step overshoots: w jumps past t = ${t} to the other side, landing half as far away. After ${k} step(s) w = ${pyFloat(w)}. Too large a learning rate makes training oscillate or diverge.`,
      };
    },
  }),
  T({
    id: 'ai2-kmeans-step',
    difficulty: 'hard',
    topic: 'clustering',
    max: 15,
    make(r) {
      const pts = r.distinctInts(6, 0, 40).sort((a, b) => a - b);
      const [c1, c2] = r.distinctInts(2, 0, 40).sort((a, b) => a - b);
      if (pts.some((p) => Math.abs(p - c1) === Math.abs(p - c2))) return this.make(r);
      const g1 = pts.filter((p) => Math.abs(p - c1) < Math.abs(p - c2));
      const g2 = pts.filter((p) => Math.abs(p - c1) > Math.abs(p - c2));
      if (!g1.length || !g2.length) return this.make(r);
      const m1 = sum(g1) / g1.length;
      const m2 = sum(g2) / g2.length;
      const all = sum(pts) / pts.length;
      return {
        code: `points = ${pyList(pts)}\nc1, c2 = ${c1}, ${c2}\ng1 = [p for p in points if abs(p - c1) < abs(p - c2)]\ng2 = [p for p in points if abs(p - c1) > abs(p - c2)]\nprint(sum(g1) / len(g1), sum(g2) / len(g2))`,
        expected: `${pyFloat(m1)} ${pyFloat(m2)}`,
        distractors: [`${pyFloat(m2)} ${pyFloat(m1)}`, `${c1} ${c2}`, `${pyFloat(all)} ${pyFloat(all)}`, `${pyFloat(sum(pts.slice(0, 3)) / 3)} ${pyFloat(sum(pts.slice(3)) / 3)}`],
        explanation: `One k-means step: assign each point to its nearest centroid (g1 = ${pyList(g1)}, g2 = ${pyList(g2)}), then move each centroid to the mean of its points: ${pyFloat(m1)} and ${pyFloat(m2)}. Repeat until nothing changes.`,
      };
    },
  }),
  T({
    id: 'ai2-gini',
    difficulty: 'hard',
    topic: 'decision-trees',
    max: 15,
    make(r) {
      const gini = (cs) => {
        const n = sum(cs);
        return 1 - sum(cs.map((c) => (c / n) ** 2));
      };
      if (r.bool()) {
        const n = r.pick([4, 8]);
        let counts;
        if (n === 8 && r.bool()) {
          const a = r.int(1, 5);
          const b = r.int(1, 6 - a);
          counts = [a, b, 8 - a - b];
        } else {
          const a = r.int(1, n - 1);
          counts = [a, n - a];
        }
        const g = gini(counts);
        return {
          code: `counts = ${pyList(counts)}\nn = sum(counts)\nprint(1 - sum((c / n) ** 2 for c in counts))`,
          expected: pyFloat(g),
          distractors: [pyFloat(1 - g), pyFloat(1 - Math.max(...counts) / n), '0.5', '0.0'],
          explanation: `Gini impurity = 1 − Σ pᵢ². With proportions ${counts.map((c) => `${c}/${n}`).join(', ')} it is ${pyFloat(g)}. 0 means a pure node; a 50/50 split of two classes gives 0.5.`,
        };
      }
      // Weighted impurity of a split into two nodes of 4 rows each.
      const left = [r.int(0, 4)];
      left.push(4 - left[0]);
      const right = [r.int(0, 4)];
      right.push(4 - right[0]);
      const w = (4 / 8) * gini(left) + (4 / 8) * gini(right);
      return {
        code: `def gini(cs):\n    n = sum(cs)\n    return 1 - sum((c / n) ** 2 for c in cs)\nleft, right = ${pyList(left)}, ${pyList(right)}\nprint(4 / 8 * gini(left) + 4 / 8 * gini(right))`,
        expected: pyFloat(w),
        distractors: [pyFloat(gini(left) + gini(right)), pyFloat(gini([left[0] + right[0], left[1] + right[1]])), pyFloat(1 - w), pyFloat(Math.max(gini(left), gini(right)))],
        explanation: `A split is scored by the size-weighted impurity of its children: ½ × ${pyFloat(gini(left))} + ½ × ${pyFloat(gini(right))} = ${pyFloat(w)}. A decision tree picks the split that lowers impurity the most.`,
      };
    },
  }),
  T({
    id: 'ai2-cosine-rank',
    difficulty: 'hard',
    topic: 'vector-search',
    max: 15,
    make(r) {
      const vec = () => {
        const v = [r.int(-3, 4), r.int(-3, 4), r.int(-3, 4)];
        return v.every((x) => x === 0) ? [1, 0, 0] : v;
      };
      const q = vec();
      const names = ['A', 'B', 'C', 'D'];
      const docs = names.map(() => vec());
      // One long vector, so dot product and cosine can disagree.
      const j = r.int(0, 3);
      docs[j] = docs[j].map((x) => x * 3);
      const dot = (a, b) => sum(a.map((x, i) => x * b[i]));
      const cos = (a, b) => dot(a, b) / (Math.sqrt(dot(a, a)) * Math.sqrt(dot(b, b)));
      const scores = docs.map((d) => cos(q, d));
      const best = Math.max(...scores);
      if (scores.filter((s) => Math.abs(s - best) < 1e-9).length > 1) return this.make(r);
      const winner = names[scores.indexOf(best)];
      const dots = docs.map((d) => dot(q, d));
      const byDot = names[dots.indexOf(Math.max(...dots))];
      return {
        code: `import math\nq = ${pyList(q)}\ndocs = {${names.map((n, i) => `'${n}': ${pyList(docs[i])}`).join(', ')}}\ndef cos(a, b):\n    dot = sum(x * y for x, y in zip(a, b))\n    return dot / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))\nprint(max(docs, key=lambda d: cos(q, docs[d])))`,
        expected: winner,
        distractors: [byDot, ...names],
        explanation: `Cosine similarity compares direction only, dividing out each vector's length. Document ${winner} points most nearly the same way as q.${byDot !== winner ? ` A raw dot product would favour ${byDot}, because longer vectors score higher.` : ''}`,
      };
    },
  }),

  // ============================================ code-free (group ai/any)
  C({
    id: 'ai2-rag-chunks',
    difficulty: 'medium',
    topic: 'rag',
    max: 15,
    make(r) {
      const c = r.pick([200, 256, 400, 500, 512]);
      const o = r.pick([0, 50, 64, 100]);
      if (o >= c / 2) return this.make(r);
      const n = r.int(3, 30) * 100 + r.int(0, 99);
      const chunks = n <= c ? 1 : 1 + Math.ceil((n - c) / (c - o));
      return {
        prompt: `A document has ${n} tokens. It is split into chunks of ${c} tokens, each overlapping the previous chunk by ${o} tokens (the last one may be shorter). How many chunks are made?`,
        verify: py(`n, c, o = ${n}, ${c}, ${o}\nstart, count = 0, 0\nwhile True:\n    count += 1\n    if start + c >= n: break\n    start += c - o\nprint(count)`),
        expected: String(chunks),
        distractors: [Math.ceil(n / c), Math.ceil(n / (c - o)) + (o ? 1 : 2), chunks + 1, chunks - 1],
        explanation: `The first chunk covers ${c} tokens, and each further chunk adds ${c - o} new ones (${c} minus the ${o}-token overlap). Covering the remaining ${Math.max(0, n - c)} tokens needs ${chunks - 1} more, so ${chunks} chunks.`,
      };
    },
  }),
  C({
    id: 'ai2-context-budget',
    difficulty: 'medium',
    topic: 'llm-apps',
    max: 12,
    make(r) {
      const w = r.pick([8000, 16000, 32000, 128000]);
      const s = r.int(3, 20) * 50;
      const h = r.int(2, Math.floor(w / 4000)) * 500;
      const res = r.pick([500, 1000, 2000, 4000]);
      const c = r.pick([300, 500, 800, 1000]);
      const left = w - s - h - res;
      if (left <= c) return this.make(r);
      const fit = Math.floor(left / c);
      return {
        prompt: `A model's context window is ${w} tokens. The system prompt uses ${s}, the chat history ${h}, and you reserve ${res} for the reply. How many retrieved chunks of ${c} tokens can you add?`,
        verify: py(`print((${w} - ${s} - ${h} - ${res}) // ${c})`),
        expected: String(fit),
        distractors: [Math.floor(w / c), Math.floor((w - s - h) / c), fit + 1, Math.floor((w - res) / c)],
        explanation: `Everything shares one window: ${w} − ${s} − ${h} − ${res} = ${left} tokens are free, and ${left} ÷ ${c} rounds down to ${fit} chunks. Forgetting the reply reserve makes the model cut its answer short.`,
      };
    },
  }),
  C({
    id: 'ai2-training-updates',
    difficulty: 'medium',
    topic: 'neural-networks',
    max: 15,
    make(r) {
      const n = r.int(10, 200) * 50 + r.pick([0, 10, 25]);
      const b = r.pick([16, 32, 64, 128]);
      const e = r.int(2, 20);
      const per = Math.ceil(n / b);
      return {
        prompt: `You train on ${n} examples with a batch size of ${b} for ${e} epochs, updating the weights once per batch (the last batch of an epoch may be smaller). How many weight updates happen?`,
        verify: py(`print(-(-${n} // ${b}) * ${e})`),
        expected: String(per * e),
        distractors: [n * e, Math.floor(n / b) * e, per, Math.ceil((n * e) / b) === per * e ? per * e + e : Math.ceil((n * e) / b)],
        explanation: `One epoch is one pass over all ${n} examples: ⌈${n} / ${b}⌉ = ${per} batches, so ${per} updates. Over ${e} epochs that is ${per * e}.`,
      };
    },
  }),
  C({
    id: 'ai2-dense-params',
    difficulty: 'medium',
    topic: 'neural-networks',
    max: 15,
    make(r) {
      const sizes = [r.pick([4, 8, 10, 16, 32, 784]), r.pick([16, 32, 64, 128]), ...(r.bool() ? [r.pick([16, 32, 64])] : []), r.pick([1, 2, 3, 10])];
      const layers = sizes.slice(1).map((out, i) => [sizes[i], out]);
      const total = sum(layers.map(([a, b]) => a * b + b));
      const noBias = sum(layers.map(([a, b]) => a * b));
      return {
        prompt: `A fully connected network has layer sizes ${sizes.join(' → ')} (input first). Counting weights and biases, how many parameters does it have?`,
        verify: py(`sizes = ${pyList(sizes)}\nprint(sum(a * b + b for a, b in zip(sizes, sizes[1:])))`),
        expected: String(total),
        distractors: [noBias, layers[0][0] * layers[0][1] + layers[0][1], sum(sizes), total + sizes[0]],
        explanation: `Each dense layer from a to b has a × b weights plus b biases: ${layers.map(([a, b]) => `${a}×${b}+${b}`).join(' + ')} = ${total}.`,
      };
    },
  }),
  C({
    id: 'ai2-conv-output',
    difficulty: 'hard',
    topic: 'vision',
    max: 15,
    make(r) {
      const w = r.pick([28, 32, 64, 96, 128, 224]);
      const k = r.pick([3, 5, 7]);
      const p = r.pick([0, 1, 2, 3]);
      const s = r.pick([1, 2]);
      if ((w - k + 2 * p) % s !== 0) return this.make(r);
      const out = (w - k + 2 * p) / s + 1;
      return {
        prompt: `A ${w}×${w} image goes through a convolution with a ${k}×${k} kernel, padding ${p} and stride ${s}. What is the output's width?`,
        verify: py(`print((${w} - ${k} + 2 * ${p}) // ${s} + 1)`),
        expected: String(out),
        distractors: [w - k + 1, Math.floor((w - k) / s) + 1, w, out + 2, out - 1],
        explanation: `Output size = (W − K + 2P) / S + 1 = (${w} − ${k} + ${2 * p}) / ${s} + 1 = ${out}. Padding of (K − 1)/2 with stride 1 keeps the size the same.`,
      };
    },
  }),
  C({
    id: 'ai2-transformer-sizes',
    difficulty: 'hard',
    topic: 'transformers',
    max: 15,
    make(r) {
      const kind = r.pick(['embedding', 'scores', 'head-dim']);
      if (kind === 'embedding') {
        const v = r.pick([32000, 50000, 50257, 100000, 128000]);
        const d = r.pick([512, 768, 1024, 2048, 4096]);
        return {
          prompt: `A language model has a vocabulary of ${v} tokens and an embedding size of ${d}. How many parameters are in its token embedding table?`,
          verify: py(`print(${v} * ${d})`),
          expected: String(v * d),
          distractors: [v + d, v * d * 2, d * d],
          explanation: `The table has one row of ${d} numbers per token: ${v} × ${d} = ${v * d}. Big vocabularies make this one of the largest single tensors in a small model.`,
        };
      }
      if (kind === 'scores') {
        const h = r.pick([8, 12, 16, 32]);
        const n = r.pick([128, 256, 512, 1024, 2048]);
        return {
          prompt: `In one self-attention layer with ${h} heads, how many attention scores are computed for a sequence of ${n} tokens?`,
          verify: py(`print(${h} * ${n} * ${n})`),
          expected: String(h * n * n),
          distractors: [h * n, n * n, h * n * 2],
          explanation: `Each head scores every token against every token: ${n} × ${n} per head, × ${h} heads = ${h * n * n}. This n² growth is why long contexts are expensive.`,
        };
      }
      const h = r.pick([8, 12, 16, 32]);
      const d = h * r.pick([32, 64, 128]);
      return {
        prompt: `A Transformer has a model width of ${d} split across ${h} attention heads. What is the size of each head?`,
        verify: py(`print(${d} // ${h})`),
        expected: String(d / h),
        distractors: [d, d * h, h],
        explanation: `Multi-head attention splits the ${d}-wide vectors into ${h} slices of ${d / h}, so each head attends in its own smaller subspace.`,
      };
    },
  }),
];

export const AI_SET2_QUOTA = Object.freeze({ easy: 120, medium: 80, hard: 55 });
export const AI_CODEFREE_QUOTA = Object.freeze({ easy: 0, medium: 50, hard: 28 });
