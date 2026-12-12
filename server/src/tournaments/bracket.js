// Pure knockout bracket maths: seeding, byes, pairing.

export function nextPowerOfTwo(n) {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

/** Standard seed order: 1 meets the lowest seed, 2 the second-lowest, and 1 and 2 can only meet in the final. */
export function buildSeedOrder(size) {
  if (size < 2 || nextPowerOfTwo(size) !== size) throw new RangeError(`Bracket size must be a power of two, got ${size}`);
  let order = [1];
  while (order.length < size) {
    const total = order.length * 2 + 1;
    order = order.flatMap((seed) => [seed, total - seed]);
  }
  return order;
}

/** Highest rating gets seed 1; ties break on id so seeding is deterministic. */
export function seedEntries(entries) {
  return [...entries]
    .sort((a, b) => b.rating - a.rating || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((e, i) => ({ ...e, seed: i + 1 }));
}

function makePairing(roundIndex, i, a, b) {
  const bye = !a || !b;
  return {
    id: `r${roundIndex}p${i}`,
    a: a ?? null,
    b: b ?? null,
    bye,
    winner: bye ? a ?? b ?? null : null,
  };
}

/**
 * @param {{id: string, rating: number}[]} entries
 * @returns {{ size: number, seeds: object[], rounds: {index: number, pairings: object[]}[] }}
 */
export function buildKnockout(entries) {
  if (entries.length < 2) throw new RangeError('A knockout needs at least two entrants');
  const seeds = seedEntries(entries);
  const size = nextPowerOfTwo(seeds.length);
  const order = buildSeedOrder(size);
  const idBySeed = new Map(seeds.map((e) => [e.seed, e.id]));

  const pairings = [];
  for (let i = 0; i < size / 2; i++) {
    pairings.push(makePairing(0, i, idBySeed.get(order[2 * i]), idBySeed.get(order[2 * i + 1])));
  }
  return { size, seeds, rounds: [{ index: 0, pairings }] };
}

/** Winners of adjacent pairings meet next, which preserves the seeding structure. */
export function pairUp(roundIndex, winners) {
  const pairings = [];
  for (let i = 0; i < winners.length; i += 2) {
    pairings.push(makePairing(roundIndex, i / 2, winners[i], winners[i + 1]));
  }
  return pairings;
}
