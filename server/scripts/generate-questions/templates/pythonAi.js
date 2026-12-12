// AI arena: Python output-prediction templates on the maths behind ML.
import { pyFloat, pyList, pyRound } from '../lib.js';

const T = (o) => ({ arena: 'ai', language: 'python', ...o });
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const LABELS = ['cat', 'dog', 'fox', 'owl', 'bee', 'cow', 'bat', 'yak'];
const paren = (x) => (x < 0 ? `(${x})` : String(x));
const bits = (r, n) => Array.from({ length: n }, () => r.int(0, 1));

/** tp ≥ 1 so precision and recall are always defined. */
function counts(r) {
  return { tp: r.int(2, 20), fp: r.int(1, 10), fn: r.int(1, 10) };
}

export const pythonAi = [
  // ------------------------------------------------------------------ easy
  T({
    id: 'ai-relu',
    difficulty: 'easy',
    topic: 'activation-functions',
    make(r) {
      const xs = r.shuffle([...r.distinctInts(2, -9, -1), ...r.distinctInts(2, 1, 9), r.int(-9, 9)]);
      const relu = xs.map((x) => Math.max(0, x));
      if (r.bool()) {
        return {
          code: `xs = ${pyList(xs)}\nprint([max(0, x) for x in xs])`,
          expected: pyList(relu),
          distractors: [pyList(xs.map(Math.abs)), pyList(xs.map((x) => Math.min(0, x))), pyList(xs), pyList(xs.filter((x) => x > 0))],
          explanation: `ReLU, max(0, x), keeps positive values and turns negatives into 0: ${pyList(relu)}. It is the most common activation function in neural networks.`,
        };
      }
      return {
        code: `xs = ${pyList(xs)}\nprint(sum(max(0, x) for x in xs))`,
        expected: String(sum(relu)),
        distractors: [sum(xs), sum(xs.map(Math.abs)), sum(xs.map((x) => Math.min(0, x))), sum(relu) + 1],
        explanation: `ReLU turns negatives into 0, giving ${pyList(relu)}. Their sum is ${sum(relu)}.`,
      };
    },
  }),
  T({
    id: 'ai-argmax',
    difficulty: 'easy',
    topic: 'classification',
    make(r) {
      const labels = r.sample(LABELS, r.int(3, 4));
      const scores = r.distinctInts(labels.length, 1, 18).map((k) => k / 20);
      const entries = labels.map((l, i) => `"${l}": ${scores[i]}`).join(', ');
      const best = labels[scores.indexOf(Math.max(...scores))];
      const worst = labels[scores.indexOf(Math.min(...scores))];
      return {
        code: `scores = {${entries}}\nprint(max(scores, key=scores.get))`,
        expected: best,
        distractors: [String(Math.max(...scores)), worst, ...labels.filter((l) => l !== best && l !== worst)],
        explanation: `max with key=scores.get compares the values but returns the key, so it picks the label with the highest score: ${best} (${Math.max(...scores)}). This "argmax" is how a classifier turns scores into a prediction.`,
      };
    },
  }),
  T({
    id: 'ai-accuracy',
    difficulty: 'easy',
    topic: 'metrics',
    make(r) {
      const n = r.int(4, 8);
      const labels = bits(r, n);
      const preds = labels.map((y) => (r.bool(0.7) ? y : 1 - y));
      const c = preds.filter((p, i) => p === labels[i]).length;
      return {
        code: `preds  = ${pyList(preds)}\nlabels = ${pyList(labels)}\ncorrect = sum(p == y for p, y in zip(preds, labels))\nprint(correct / len(labels))`,
        expected: pyFloat(c / n),
        distractors: [pyFloat((n - c) / n), String(c), pyFloat(Math.min(n, c + 1) / n), pyFloat(Math.max(0, c - 1) / n)],
        explanation: `${c} of the ${n} predictions match their labels (each True counts as 1 in sum), so accuracy = ${c} / ${n} = ${pyFloat(c / n)}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- medium
  T({
    id: 'ai-dot',
    difficulty: 'medium',
    topic: 'embeddings',
    make(r) {
      const a = [r.int(-5, 5), r.int(1, 5), r.int(-5, 5)];
      const b = [r.int(1, 5), r.int(-5, 5), r.int(-5, 5)];
      const terms = a.map((x, i) => x * b[i]);
      const dot = sum(terms);
      return {
        code: `a = ${pyList(a)}\nb = ${pyList(b)}\nprint(sum(x * y for x, y in zip(a, b)))`,
        expected: String(dot),
        distractors: [sum(a) + sum(b), sum(terms.map(Math.abs)), sum(a) * sum(b), -dot || dot + 2],
        explanation: `Multiply matching positions and add them up: ${a.map((x, i) => `${paren(x)}×${paren(b[i])}`).join(' + ')} = ${terms.map(paren).join(' + ')} = ${dot}. The dot product (and the cosine similarity built on it) is how embeddings measure how alike two vectors are.`,
      };
    },
  }),
  T({
    id: 'ai-minmax',
    difficulty: 'medium',
    topic: 'feature-scaling',
    make(r) {
      const lo = r.int(0, 20);
      const d = r.pick([2, 4, 5, 8, 10]);
      const hi = lo + d;
      const v = r.int(lo + 1, hi - 1);
      const xs = r.shuffle([lo, hi, v, r.int(lo, hi)]);
      const res = (v - lo) / (hi - lo);
      return {
        code: `xs = ${pyList(xs)}\nlo, hi = min(xs), max(xs)\nv = ${v}\nprint((v - lo) / (hi - lo))`,
        expected: pyFloat(res),
        distractors: [pyFloat((hi - v) / d), pyFloat(v / hi), pyFloat((v - lo) / hi), pyFloat((v - lo + 1) / d)],
        explanation: `Min-max scaling maps the smallest value to 0 and the largest to 1: (v − min) / (max − min) = (${v} − ${lo}) / (${hi} − ${lo}) = ${pyFloat(res)}. It keeps features with big ranges from dominating training.`,
      };
    },
  }),
  T({
    id: 'ai-precision-recall',
    difficulty: 'medium',
    topic: 'metrics',
    make(r) {
      const { tp, fp, fn } = counts(r);
      const P = pyRound(100 * (tp / (tp + fp)));
      const R = pyRound(100 * (tp / (tp + fn)));
      const A = pyRound(100 * (tp / (tp + fp + fn)));
      return {
        code: `tp, fp, fn = ${tp}, ${fp}, ${fn}\nprecision = tp / (tp + fp)\nrecall = tp / (tp + fn)\nprint(round(100 * precision), round(100 * recall))`,
        expected: `${P} ${R}`,
        distractors: [`${R} ${P}`, `${P} ${A}`, `${A} ${R}`, `${P} ${P}`, `${R} ${R}`],
        explanation: `Precision = TP / (TP + FP) = ${tp}/${tp + fp}, about ${P}%: of everything flagged, how much was right. Recall = TP / (TP + FN) = ${tp}/${tp + fn}, about ${R}%: of everything real, how much was caught.`,
      };
    },
  }),

  // ------------------------------------------------------------------ hard
  T({
    id: 'ai-f1',
    difficulty: 'hard',
    topic: 'metrics',
    make(r) {
      const { tp, fp, fn } = counts(r);
      const p = tp / (tp + fp);
      const rc = tp / (tp + fn);
      const F = pyRound(100 * ((2 * p * rc) / (p + rc)));
      const avg = pyRound(100 * ((p + rc) / 2));
      return {
        code: `tp, fp, fn = ${tp}, ${fp}, ${fn}\np = tp / (tp + fp)\nr = tp / (tp + fn)\nf1 = 2 * p * r / (p + r)\nprint(round(100 * f1))`,
        expected: String(F),
        distractors: [avg, pyRound(100 * p), pyRound(100 * rc), pyRound(100 * p * rc)],
        explanation: `F1 is the harmonic mean of precision (${pyRound(100 * p)}%) and recall (${pyRound(100 * rc)}%): 2·p·r / (p + r), about ${F}%. ${avg === F ? 'Here the two are close, so F1 is near their plain average. If either one dropped, F1 would drop with it.' : `Unlike the plain average (${avg}%), it stays low when either one is low.`}`,
      };
    },
  }),
  T({
    id: 'ai-mse',
    difficulty: 'hard',
    topic: 'loss-functions',
    make(r) {
      const n = r.pick([2, 4, 5]);
      const y = Array.from({ length: n }, () => r.int(0, 10));
      const p = y.map((v) => v + r.pick([-3, -2, -1, 0, 1, 2, 3]));
      const diffs = y.map((v, i) => v - p[i]);
      const sq = diffs.map((d) => d * d);
      const mse = sum(sq) / n;
      return {
        code: `y = ${pyList(y)}\np = ${pyList(p)}\nmse = sum((a - b) ** 2 for a, b in zip(y, p)) / len(y)\nprint(mse)`,
        expected: pyFloat(mse),
        distractors: [pyFloat(sum(diffs.map(Math.abs)) / n), String(sum(sq)), pyFloat(sum(diffs) ** 2 / n), pyFloat(mse + 1)],
        explanation: `The errors are ${diffs.join(', ')}. Squared, they are ${sq.join(', ')}. Their mean is ${sum(sq)} / ${n} = ${pyFloat(mse)}. Squaring makes big misses cost far more than small ones.`,
      };
    },
  }),
  T({
    id: 'ai-confusion',
    difficulty: 'hard',
    topic: 'metrics',
    make(r) {
      const n = r.int(6, 8);
      const labels = bits(r, n);
      const preds = bits(r, n);
      const cells = { tp: [1, 1], fp: [1, 0], fn: [0, 1], tn: [0, 0] };
      const count = ([pv, yv]) => preds.filter((p, i) => p === pv && labels[i] === yv).length;
      const which = r.pick(['fp', 'fn', 'tp']);
      const [pv, yv] = cells[which];
      const where = preds.map((p, i) => (p === pv && labels[i] === yv ? i : -1)).filter((i) => i >= 0);
      const name = { tp: 'true positive', fp: 'false positive', fn: 'false negative' }[which];
      return {
        code: `preds  = ${pyList(preds)}\nlabels = ${pyList(labels)}\n${which} = sum(1 for p, y in zip(preds, labels) if p == ${pv} and y == ${yv})\nprint(${which})`,
        expected: String(count(cells[which])),
        distractors: Object.keys(cells)
          .filter((k) => k !== which)
          .map((k) => count(cells[k])),
        explanation: `A ${name} is predicted ${pv} when the true label is ${yv}. That happens at ${where.length ? `index ${where.join(', ')}` : 'no index'}, so the count is ${where.length}.`,
      };
    },
  }),
];
