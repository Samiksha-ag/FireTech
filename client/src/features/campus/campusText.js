// What the campus page says. Plain functions, so they are tested without a browser.
import { CAMPUS } from '@firetech/shared/constants';

export const CAMPUS_BOARDS = Object.freeze([
  { id: 'elite', label: 'Elite', unit: 'avg rating', hint: `Average rating of each college's best ${CAMPUS.ELITE_TOP} active players. A college needs ${CAMPUS.ELITE_MIN_ACTIVE} players active in the last 30 days.` },
  { id: 'activity', label: 'Activity', unit: 'matches', hint: "Matches played this season by the college's counted players. Every match counts, win or lose." },
  { id: 'improved', label: 'Most improved', unit: 'avg gain', hint: `Average rating gained this season, among at least ${CAMPUS.IMPROVED_MIN_PLAYERS} players who played this season.` },
]);

/** '2026-Q4' → 'Oct–Dec 2026' */
export function seasonLabel(id) {
  const m = /^(\d{4})-Q([1-4])$/.exec(id ?? '');
  if (!m) return id ?? '';
  return `${['Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec'][Number(m[2]) - 1]} ${m[1]}`;
}

/** Days left, rounded up: "ends in 9 days", "ends today". */
export function endsText(ms) {
  const days = Math.ceil(Math.max(0, ms) / 86_400_000);
  return days <= 1 ? 'ends today' : `ends in ${days} days`;
}

/** Where you stand, in one line. */
export function youText(you) {
  if (!you?.college) return 'Verify your college email to play for your college.';
  if (you.counted) return `You count for ${you.college}. Every match you play this season helps.`;
  const left = you.needed - you.rankedMatches;
  return `You play for ${you.college}. ${left} more ranked ${left === 1 ? 'match' : 'matches'} and you count on the boards.`;
}

/** A board score as shown: rating, matches, or a signed gain. */
export function scoreText(board, score) {
  return board === 'improved' ? `${score > 0 ? '+' : ''}${score}` : String(score);
}
