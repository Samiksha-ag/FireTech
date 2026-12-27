// The match MVP: the best performance of the match, whoever finished where.
// Most points first (points already reward right answers and speed), then most
// right answers, then the faster average answer, then the better placement.
// A player who walked out can't be MVP. Bots can: an honest result beats a
// flattering one, and the standings mark them as bots anyway.

/** @param {Array<{ uid, isBot, score, correct, avgLatencyMs, placement, left, quit }>} results */
export function pickMvp(results) {
  const fair = results.filter((r) => !r.left && !r.quit && r.score > 0);
  if (!fair.length) return null;
  const speed = (r) => r.avgLatencyMs ?? Infinity;
  return [...fair].sort((a, b) => b.score - a.score || b.correct - a.correct || speed(a) - speed(b) || a.placement - b.placement)[0];
}
