// AI arena, set 3: more Python for data, statistics and metrics for beginners,
// plus neuron arithmetic and backprop for later levels. Its own `set`, so the
// earlier generated questions stay byte-identical. Floats stay exact (dyadic
// values or identical IEEE steps), so the model's repr() equals Python's.
import { pyFloat, pyList } from '../lib.js';

const T = (o) => ({ arena: 'ai', language: 'python', set: 'b3', ...o });
const C = (o) => ({ arena: 'ai', language: null, set: 'b3', ...o });
const py = (code) => ({ language: 'python', code });
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const LABELS = ['cat', 'dog', 'owl', 'fox', 'bee', 'yak', 'emu'];
const pyStr = (s) => `'${s}'`;
const pyStrs = (xs) => `[${xs.map(pyStr).join(', ')}]`;
const pyFloats = (xs) => `[${xs.map(pyFloat).join(', ')}]`;

export const pythonAi3 = [
  // ======================================================================= EASY
  T({
    id: 'ai3-dict-argmax',
    difficulty: 'easy',
    topic: 'python-data',
    max: 15,
    make(r) {
      const labels = r.sample(LABELS, 4);
      const scores = r.distinctInts(4, 1, 99).map((v) => v / 100);
      const best = labels[scores.indexOf(Math.max(...scores))];
      const worst = labels[scores.indexOf(Math.min(...scores))];
      return {
        code: `scores = {${labels.map((l, i) => `'${l}': ${scores[i]}`).join(', ')}}\nprint(max(scores, key=scores.get))`,
        expected: best,
        distractors: [worst, ...labels, String(Math.max(...scores))],
        explanation: `max over a dict looks at its keys; key=scores.get compares them by their values, so it returns the label with the highest score: ${best}. This is how a classifier's top prediction is picked.`,
      };
    },
  }),
  T({
    id: 'ai3-zip-dict',
    difficulty: 'easy',
    topic: 'python-data',
    max: 15,
    make(r) {
      const keys = r.sample(LABELS, 4);
      const vals = r.distinctInts(4, 1, 50);
      const i = r.int(0, 3);
      return {
        code: `names = ${pyStrs(keys)}\ncounts = ${pyList(vals)}\nlookup = dict(zip(names, counts))\nprint(lookup['${keys[i]}'])`,
        expected: String(vals[i]),
        distractors: [vals[(i + 1) % 4], vals[(i + 3) % 4], i, `('${keys[i]}', ${vals[i]})`],
        explanation: `zip pairs the lists position by position, and dict turns the pairs into a mapping, so '${keys[i]}' maps to ${vals[i]}.`,
      };
    },
  }),
  T({
    id: 'ai3-sorted',
    difficulty: 'easy',
    topic: 'python-data',
    max: 15,
    make(r) {
      if (r.bool()) {
        const xs = r.distinctInts(6, 1, 60);
        const top = [...xs].sort((a, b) => b - a).slice(0, 3);
        return {
          code: `scores = ${pyList(xs)}\nprint(sorted(scores, reverse=True)[:3])`,
          expected: pyList(top),
          distractors: [pyList([...xs].sort((a, b) => a - b).slice(0, 3)), pyList(xs.slice(0, 3)), pyList([...top].reverse())],
          explanation: `sorted(..., reverse=True) orders from largest to smallest, and [:3] keeps the top three: ${pyList(top)}. sorted returns a new list.`,
        };
      }
      const words = r.sample(['ai', 'data', 'model', 'token', 'vector', 'gpu', 'loss', 'epoch', 'tensor'], 5);
      const byLen = [...words].sort((a, b) => a.length - b.length); // stable, like Python
      return {
        code: `words = ${pyStrs(words)}\nprint(sorted(words, key=len))`,
        expected: pyStrs(byLen),
        distractors: [pyStrs([...words].sort()), pyStrs([...byLen].reverse()), pyStrs(words)],
        explanation: `key=len sorts by length. Python's sort is stable, so words of equal length keep their original order: ${pyStrs(byLen)}.`,
      };
    },
  }),
  T({
    id: 'ai3-string-ops',
    difficulty: 'easy',
    topic: 'python-data',
    max: 15,
    make(r) {
      const words = r.sample(['deep', 'learning', 'neural', 'network', 'data', 'model', 'vision', 'language'], r.int(2, 3));
      const text = words.join(' ');
      const kind = r.pick(['title', 'join', 'upper-len']);
      if (kind === 'title') {
        const out = words.map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
        return {
          code: `text = '${text}'\nprint(' '.join(w.capitalize() for w in text.split()))`,
          expected: out,
          distractors: [text, text.toUpperCase(), out.replace(/ /g, '')],
          explanation: 'split() breaks the text into words, capitalize() upper-cases each first letter, and join puts them back with spaces.',
        };
      }
      if (kind === 'join') {
        return {
          code: `text = '${text}'\nprint('_'.join(text.split()))`,
          expected: words.join('_'),
          distractors: [text, words.join(''), `${pyStrs(words)}`],
          explanation: 'split() gives a list of words; "_".join(...) glues them with underscores, a common way to make column or file names.',
        };
      }
      return {
        code: `text = '${text}'\nprint(len(text.split()), len(text))`,
        expected: `${words.length} ${text.length}`,
        distractors: [`${text.length} ${words.length}`, `${words.length} ${text.length - words.length + 1}`, `${words.length + 1} ${text.length}`],
        explanation: `split() makes ${words.length} words; len(text) counts every character, including the spaces: ${text.length}.`,
      };
    },
  }),
  T({
    id: 'ai3-range-sum',
    difficulty: 'easy',
    topic: 'python-data',
    max: 15,
    make(r) {
      const a = r.int(0, 5);
      const step = r.pick([1, 2, 3]);
      const b = a + step * r.int(3, 6) + r.int(0, step - 1);
      const vals = [];
      for (let i = a; i < b; i += step) vals.push(i);
      const showList = r.bool();
      const withEnd = [...vals, ...(vals.at(-1) + step === b ? [b] : [])];
      return {
        code: showList ? `print(list(range(${a}, ${b}, ${step})))` : `print(sum(range(${a}, ${b}, ${step})))`,
        expected: showList ? pyList(vals) : String(sum(vals)),
        distractors: showList
          ? [pyList(withEnd.length > vals.length ? withEnd : [...vals, vals.at(-1) + step]), pyList(vals.slice(1)), pyList(vals.map((v) => v + 1))]
          : [sum(vals) + (vals.at(-1) + step), sum(vals) - a - step, vals.length],
        explanation: `range(${a}, ${b}, ${step}) starts at ${a}, steps by ${step} and stops before ${b}: ${vals.join(', ')}${showList ? '' : `, which add up to ${sum(vals)}`}.`,
      };
    },
  }),
  T({
    id: 'ai3-percent-change',
    difficulty: 'easy',
    topic: 'statistics',
    max: 15,
    make(r) {
      const old = r.pick([20, 40, 60, 80, 100, 200, 400, 500]);
      const nw = old + r.int(-8, 12) * (old / 20);
      if (nw === old || nw <= 0) return this.make(r);
      const pct = ((nw - old) * 100) / old;
      return {
        code: `old, new = ${old}, ${nw}\nprint((new - old) * 100 / old)`,
        expected: pyFloat(pct),
        distractors: [pyFloat(((nw - old) * 100) / nw), String(nw - old), pyFloat(-pct), pyFloat((nw * 100) / old)],
        explanation: `Percent change = (new − old) / old × 100 = ${nw - old} / ${old} × 100 = ${pyFloat(pct)}%. Always divide by the old value.`,
      };
    },
  }),
  T({
    id: 'ai3-dice',
    difficulty: 'easy',
    topic: 'statistics',
    max: 11,
    make(r) {
      const s = r.int(2, 12);
      const count = 6 - Math.abs(7 - s);
      return {
        code: `count = sum(1 for a in range(1, 7) for b in range(1, 7) if a + b == ${s})\nprint(count, '/ 36')`,
        expected: `${count} / 36`,
        distractors: [`1 / 36`, `${count} / 12`, `${s} / 36`, `${count + 1} / 36`],
        explanation: `Two dice give 6 × 6 = 36 equally likely outcomes. ${count} of them add up to ${s}, so the probability is ${count}/36. Sums near 7 are the most likely.`,
      };
    },
  }),
  T({
    id: 'ai3-one-hot',
    difficulty: 'easy',
    topic: 'python-data',
    max: 15,
    make(r) {
      const cats = r.sample(['red', 'green', 'blue', 'black', 'white'], r.int(3, 5));
      const x = r.pick(cats);
      const out = cats.map((c) => (c === x ? 1 : 0));
      const idx = cats.indexOf(x);
      return {
        code: `cats = ${pyStrs(cats)}\nx = '${x}'\nprint([1 if c == x else 0 for c in cats])`,
        expected: pyList(out),
        distractors: [pyList(out.map((b) => 1 - b)), pyList(cats.map((_, i) => (i === (idx + 1) % cats.length ? 1 : 0))), String(idx), pyList(cats.map((_, i) => i))],
        explanation: `One-hot encoding turns a category into a vector with a single 1 at its position (index ${idx}) and 0s elsewhere, so models don't read a false order into category numbers.`,
      };
    },
  }),
  T({
    id: 'ai3-relu-grad',
    difficulty: 'easy',
    topic: 'activation-functions',
    max: 15,
    make(r) {
      const xs = r.shuffle([...r.distinctInts(2, -9, -1), ...r.distinctInts(2, 1, 9)]);
      const g = xs.map((x) => (x > 0 ? 1 : 0));
      return {
        code: `xs = ${pyList(xs)}\nprint([1 if x > 0 else 0 for x in xs])`,
        expected: pyList(g),
        distractors: [pyList(xs.map((x) => Math.max(0, x))), pyList(g.map((b) => 1 - b)), pyList(xs.map(() => 1))],
        explanation: 'This is the derivative (gradient) of ReLU: 1 where the input is positive, 0 where it is negative. Neurons stuck at 0 stop learning ("dead ReLUs").',
      };
    },
  }),
  T({
    id: 'ai3-list-methods',
    difficulty: 'easy',
    topic: 'python-data',
    max: 15,
    make(r) {
      const xs = r.distinctInts(4, 1, 30);
      const x = r.int(31, 60);
      const kind = r.pick(['append', 'pop', 'insert', 'index']);
      if (kind === 'append') {
        return {
          code: `xs = ${pyList(xs)}\nxs.append(${x})\nprint(len(xs), xs[-1])`,
          expected: `5 ${x}`,
          distractors: [`4 ${x}`, `5 ${xs[3]}`, `5 ${xs[0]}`],
          explanation: `append adds ${x} to the end, so the list has 5 items and xs[-1] (the last one) is ${x}.`,
        };
      }
      if (kind === 'pop') {
        return {
          code: `xs = ${pyList(xs)}\nlast = xs.pop()\nprint(last, len(xs))`,
          expected: `${xs[3]} 3`,
          distractors: [`${xs[0]} 3`, `${xs[3]} 4`, `None 3`],
          explanation: `pop() removes and returns the last item (${xs[3]}), leaving 3.`,
        };
      }
      if (kind === 'insert') {
        const ys = [...xs];
        ys.splice(1, 0, x);
        return {
          code: `xs = ${pyList(xs)}\nxs.insert(1, ${x})\nprint(xs)`,
          expected: pyList(ys),
          distractors: [pyList([x, ...xs]), pyList([xs[0], xs[1], x, ...xs.slice(2)]), pyList([...xs.slice(0, 1), ...xs.slice(2)])],
          explanation: `insert(1, ${x}) puts ${x} at index 1 and shifts the rest right.`,
        };
      }
      const i = r.int(0, 3);
      return {
        code: `xs = ${pyList(xs)}\nprint(xs.index(${xs[i]}))`,
        expected: String(i),
        distractors: [i + 1, xs[i], -1],
        explanation: `index returns the position of the first match, counting from 0: ${i}.`,
      };
    },
  }),
  T({
    id: 'ai3-accuracy-from-counts',
    difficulty: 'easy',
    topic: 'metrics',
    max: 15,
    make(r) {
      const total = r.pick([20, 25, 40, 50, 100]);
      const tp = r.int(2, total / 2);
      const tn = r.int(1, total - tp - 2);
      const fp = r.int(1, total - tp - tn - 1);
      const fn = total - tp - tn - fp;
      const acc = (tp + tn) / total;
      return {
        code: `tp, fp, fn, tn = ${tp}, ${fp}, ${fn}, ${tn}\nprint((tp + tn) / (tp + fp + fn + tn))`,
        expected: pyFloat(acc),
        distractors: [pyFloat(tp / total), pyFloat((fp + fn) / total), pyFloat(tp / (tp + fp)), String(tp + tn)],
        explanation: `Accuracy counts every correct prediction, positive or negative: (${tp} + ${tn}) / ${total} = ${pyFloat(acc)}.`,
      };
    },
  }),

  // ===================================================================== MEDIUM
  T({
    id: 'ai3-moving-average',
    difficulty: 'medium',
    topic: 'statistics',
    max: 15,
    make(r) {
      const xs = r.distinctInts(5, 1, 30);
      const out = xs.slice(1).map((x, i) => (xs[i] + x) / 2);
      return {
        code: `xs = ${pyList(xs)}\nprint([(xs[i] + xs[i + 1]) / 2 for i in range(len(xs) - 1)])`,
        expected: pyFloats(out),
        distractors: [pyFloats(xs.map((x) => x / 2)), pyFloats([...out, xs.at(-1) / 2]), pyList(out.map(Math.floor)), pyFloats(out.slice(1))],
        explanation: `Each output averages a value with its neighbour, so 5 inputs give 4 averages: ${pyFloats(out)}. Moving averages smooth noisy series such as training loss curves.`,
      };
    },
  }),
  T({
    id: 'ai3-matmul',
    difficulty: 'medium',
    topic: 'neural-networks',
    max: 15,
    make(r) {
      const A = [0, 1].map(() => [r.int(-3, 5), r.int(-3, 5)]);
      const B = [0, 1].map(() => [r.int(-3, 5), r.int(-3, 5)]);
      const mul = (P, Q) => P.map((row) => [0, 1].map((j) => row[0] * Q[0][j] + row[1] * Q[1][j]));
      const C2 = mul(A, B);
      const fmt = (M) => `[${M.map(pyList).join(', ')}]`;
      const ew = A.map((row, i) => row.map((v, j) => v * B[i][j]));
      return {
        code: `A = ${fmt(A)}\nB = ${fmt(B)}\nC = [[sum(A[i][k] * B[k][j] for k in range(2)) for j in range(2)] for i in range(2)]\nprint(C)`,
        expected: fmt(C2),
        distractors: [fmt(ew), fmt(mul(B, A)), fmt(C2.map((row) => row.map((v) => v + 1))), fmt([[C2[0][0], C2[1][0]], [C2[0][1], C2[1][1]]])],
        explanation: `Each entry is a row of A times a column of B: C[0][0] = ${A[0][0]}×${B[0][0]} + ${A[0][1]}×${B[1][0]} = ${C2[0][0]}. Matrix multiplication (not element-wise) is the core operation of every neural network layer. Note A×B ≠ B×A in general.`,
      };
    },
  }),
  T({
    id: 'ai3-neuron-forward',
    difficulty: 'medium',
    topic: 'neural-networks',
    max: 15,
    make(r) {
      const x = [r.int(-3, 4), r.int(-3, 4), r.int(-3, 4)];
      const w = [r.int(-3, 3), r.int(-3, 3), r.int(-3, 3)];
      const b = r.int(-5, 5);
      const z = sum(x.map((v, i) => v * w[i])) + b;
      const out = Math.max(0, z);
      if (out === z && r.bool(0.4)) return this.make(r); // show more cases where ReLU clips
      return {
        code: `x = ${pyList(x)}\nw = ${pyList(w)}\nb = ${b}\nz = sum(xi * wi for xi, wi in zip(x, w)) + b\nprint(max(0, z))`,
        expected: String(out),
        distractors: [z, z - b, sum(x) + sum(w) + b, out + 1],
        explanation: `A neuron takes a weighted sum plus bias, z = ${x.map((v, i) => `${v}×${w[i]}`).join(' + ')} + ${b} = ${z}, then applies its activation: ReLU(${z}) = ${out}.`,
      };
    },
  }),
  C({
    id: 'ai3-bayes',
    difficulty: 'medium',
    topic: 'statistics',
    max: 15,
    make(r) {
      const n = r.pick([1000, 2000, 10000]);
      const sick = r.pick([10, 20, 50, 100]);
      const caught = Math.round(sick * r.pick([0.8, 0.9, 1]));
      const falsePos = r.int(2, 20) * 5;
      return {
        prompt: `Of ${n} people, ${sick} have a condition. A test flags ${caught} of them, and also wrongly flags ${falsePos} healthy people. If someone tests positive, what is the chance they have the condition?`,
        verify: py(`print(f"${caught}/{${caught} + ${falsePos}}")`),
        expected: `${caught}/${caught + falsePos}`,
        distractors: [`${caught}/${sick}`, `${sick}/${n}`, `${n - sick - falsePos}/${n - sick}`, `${falsePos}/${caught + falsePos}`],
        explanation: `Only the positives matter: ${caught} true positives and ${falsePos} false positives. So the chance is ${caught}/${caught + falsePos}, far lower than the test's ${Math.round((caught / sick) * 100)}% detection rate, because the condition is rare. This is Bayes' rule.`,
      };
    },
  }),

  // ======================================================================= HARD
  T({
    id: 'ai3-backprop-step',
    difficulty: 'hard',
    topic: 'gradient-descent',
    max: 15,
    make(r) {
      const x = r.int(1, 4);
      const w0 = r.int(-3, 4);
      const t = r.int(-6, 10);
      const lr = r.pick([0.125, 0.0625]);
      const y = w0 * x;
      if (y === t) return this.make(r);
      const grad = 2 * (y - t) * x;
      const w1 = w0 - lr * grad;
      return {
        code: `x, t = ${x}, ${t}\nw = ${w0}\ny = w * x\ngrad = 2 * (y - t) * x  # d/dw of (y - t) ** 2\nw = w - ${lr} * grad\nprint(grad, w)`,
        expected: `${grad} ${pyFloat(w1)}`,
        distractors: [`${grad} ${pyFloat(w0 + lr * grad)}`, `${2 * (y - t)} ${pyFloat(w0 - lr * 2 * (y - t))}`, `${grad} ${pyFloat(t / x)}`, `${-grad} ${pyFloat(w1)}`],
        explanation: `The prediction is ${y} and the target ${t}. By the chain rule, d/dw (wx − t)² = 2(wx − t)·x = ${grad}. Gradient descent moves against it: w = ${w0} − ${lr} × ${grad} = ${pyFloat(w1)}.`,
      };
    },
  }),
  T({
    id: 'ai3-entropy',
    difficulty: 'hard',
    topic: 'decision-trees',
    max: 9,
    make(r) {
      // Power-of-two proportions only: log2 is then exact in both languages.
      const counts = r.pick([[4, 4], [8, 8], [4, 2, 2], [2, 2, 2, 2], [8, 4, 2, 2], [4, 4, 4, 4], [8, 4, 4], [4, 2, 1, 1], [2, 1, 1]]);
      const n = sum(counts);
      const h = -sum(counts.map((c) => (c / n) * Math.log2(c / n)));
      const gini = 1 - sum(counts.map((c) => (c / n) ** 2));
      return {
        code: `import math\ncounts = ${pyList(counts)}\nn = sum(counts)\nprint(-sum(c / n * math.log2(c / n) for c in counts))`,
        expected: pyFloat(h),
        distractors: [pyFloat(gini), pyFloat(Math.log2(counts.length) + 1), pyFloat(-h), '0.0', pyFloat(counts.length)],
        explanation: `Entropy = −Σ p·log₂(p) measures how mixed a node is, in bits. With proportions ${counts.map((c) => `${c}/${n}`).join(', ')} it is ${pyFloat(h)}. A pure node has 0; ${counts.length} equally likely classes give log₂(${counts.length}).`,
      };
    },
  }),
  T({
    id: 'ai3-threshold-precision',
    difficulty: 'hard',
    topic: 'metrics',
    max: 15,
    make(r) {
      const n = 8;
      const probs = r.distinctInts(n, 5, 95).map((v) => v / 100);
      const ys = Array.from({ length: n }, () => r.int(0, 1));
      const t = r.pick([0.3, 0.5, 0.7]);
      const pred = probs.map((p) => (p >= t ? 1 : 0));
      const tp = pred.filter((p, i) => p === 1 && ys[i] === 1).length;
      const fp = pred.filter((p, i) => p === 1 && ys[i] === 0).length;
      const fn = pred.filter((p, i) => p === 0 && ys[i] === 1).length;
      if (tp === 0 || tp + fn === 0) return this.make(r);
      const prec = tp / (tp + fp);
      const rec = tp / (tp + fn);
      const askRecall = r.bool();
      return {
        code: `probs = [${probs.map(String).join(', ')}]\ny = ${pyList(ys)}\npred = [1 if p >= ${t} else 0 for p in probs]\ntp = sum(1 for a, b in zip(pred, y) if a == 1 and b == 1)\n${askRecall ? 'fn = sum(1 for a, b in zip(pred, y) if a == 0 and b == 1)\nprint(tp / (tp + fn))' : 'fp = sum(1 for a, b in zip(pred, y) if a == 1 and b == 0)\nprint(tp / (tp + fp))'}`,
        expected: pyFloat(askRecall ? rec : prec),
        distractors: [pyFloat(askRecall ? prec : rec), pyFloat(pred.filter((p, i) => p === ys[i]).length / n), String(tp), pyFloat(tp / n)],
        explanation: askRecall
          ? `At threshold ${t} the model finds ${tp} of the ${tp + fn} real positives: recall = ${tp}/${tp + fn}. Lowering the threshold usually raises recall and lowers precision.`
          : `At threshold ${t} the model flags ${tp + fp} examples, ${tp} correctly: precision = ${tp}/${tp + fp}. Raising the threshold usually raises precision and lowers recall.`,
      };
    },
  }),
];

export const AI_SET3_QUOTA = Object.freeze({ easy: 150, medium: 35, hard: 30 });
export const AI_CODEFREE3_QUOTA = Object.freeze({ easy: 0, medium: 15, hard: 0 });
