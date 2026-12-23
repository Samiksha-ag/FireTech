// Campus Wars: colleges compete through their verified students. A college is
// its email domain (iitb.ac.in), created the first time a student verifies
// with it. A player counts for their college only after enough ranked matches,
// so a fresh account can't be made to pad a board.

const DAY_MS = 86_400_000;

export const CAMPUS = Object.freeze({
  /** College email domains end in one of these. */
  DOMAIN_SUFFIXES: Object.freeze(['.ac.in', '.edu.in']),
  CODE_DIGITS: 6,
  CODE_TTL_MS: 10 * 60_000,
  CODE_ATTEMPTS: 5,
  /** Between two codes to one player. */
  RESEND_MS: 60_000,
  /** Codes one player can ask for per UTC day. */
  CODES_PER_DAY: 5,
  /** A verified player may move to another college after this long. */
  CHANGE_MS: 90 * DAY_MS,
  /** Ranked matches before a player counts for their college. */
  COUNT_AFTER_RANKED: 20,
  /** Active: a ranked match in this window. */
  ACTIVE_MS: 30 * DAY_MS,
  /** Elite board: the mean rating of a college's best this many active players... */
  ELITE_TOP: 10,
  /** ...and a college needs at least this many active players to be on it. */
  ELITE_MIN_ACTIVE: 10,
  /** Most improved: the mean rating gain this season of at least this many players. */
  IMPROVED_MIN_PLAYERS: 5,
  BOARD_SIZE: 20,
  /** A computed set of boards is reused this long. */
  BOARD_CACHE_MS: 5 * 60_000,
  /** Graduation years offered: this many back and ahead of this year. */
  GRAD_YEARS_BACK: 1,
  GRAD_YEARS_AHEAD: 6,
});

/** The college of an email address ('cs.iitb.ac.in' → 'iitb.ac.in'), or null when it isn't a college address. */
export function collegeOf(email) {
  const domain = String(email ?? '').trim().toLowerCase().split('@')[1] ?? '';
  const suffix = CAMPUS.DOMAIN_SUFFIXES.find((s) => domain.endsWith(s));
  if (!suffix) return null;
  const label = domain.slice(0, -suffix.length).split('.').pop();
  return label && /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label) ? label + suffix : null;
}

/** Seasons are calendar quarters (UTC): '2026-Q4'. Boards reset when one ends. */
export function seasonOf(at) {
  const d = new Date(at);
  return `${d.getUTCFullYear()}-Q${Math.floor(d.getUTCMonth() / 3) + 1}`;
}

/** When the season of `at` ends, as a time. */
export function seasonEndsAt(at) {
  const d = new Date(at);
  return Date.UTC(d.getUTCFullYear(), (Math.floor(d.getUTCMonth() / 3) + 1) * 3, 1);
}

/** A player's season record after one more finished match. */
export function nextSeason(prev, { season, ratingBefore }) {
  if (prev?.id === season) return { ...prev, matches: prev.matches + 1 };
  return { id: season, matches: 1, ratingStart: ratingBefore };
}

/** The graduation years a student can pick in the year of `now`. */
export function graduationYears(now) {
  const y = new Date(now).getUTCFullYear();
  return Array.from({ length: CAMPUS.GRAD_YEARS_BACK + CAMPUS.GRAD_YEARS_AHEAD + 1 }, (_, i) => y - CAMPUS.GRAD_YEARS_BACK + i);
}

/** Counts for their college: verified, and played enough ranked matches. */
export const countsForCampus = (p) => Boolean(p.campus?.college) && (p.rankedMatches ?? 0) >= CAMPUS.COUNT_AFTER_RANKED;

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const ranked = (rows) =>
  rows
    .sort((a, b) => b.score - a.score || b.players - a.players || (a.college < b.college ? -1 : 1))
    .slice(0, CAMPUS.BOARD_SIZE)
    .map((r, i) => ({ position: i + 1, ...r }));

/**
 * The three boards from every verified player: `{ campus, rating,
 * rankedMatches, lastRankedAt, season }`.
 *   elite: mean rating of each college's top 10 active players (10 active needed)
 *   activity: matches played this season by counted players
 *   improved: mean rating gain this season (5 players needed)
 */
export function campusBoards(players, { now }) {
  const season = seasonOf(now);
  const byCollege = new Map();
  for (const p of players) {
    if (!countsForCampus(p)) continue;
    const list = byCollege.get(p.campus.college) ?? [];
    list.push(p);
    byCollege.set(p.campus.college, list);
  }
  const elite = [];
  const activity = [];
  const improved = [];
  for (const [college, list] of byCollege) {
    const active = list.filter((p) => p.lastRankedAt != null && now - p.lastRankedAt <= CAMPUS.ACTIVE_MS);
    if (active.length >= CAMPUS.ELITE_MIN_ACTIVE) {
      const top = active.map((p) => p.rating).sort((a, b) => b - a).slice(0, CAMPUS.ELITE_TOP);
      elite.push({ college, score: Math.round(mean(top)), players: active.length });
    }
    const thisSeason = list.filter((p) => p.season?.id === season && p.season.matches > 0);
    const matches = thisSeason.reduce((n, p) => n + p.season.matches, 0);
    if (matches > 0) activity.push({ college, score: matches, players: thisSeason.length });
    if (thisSeason.length >= CAMPUS.IMPROVED_MIN_PLAYERS) {
      improved.push({ college, score: Math.round(mean(thisSeason.map((p) => p.rating - p.season.ratingStart))), players: thisSeason.length });
    }
  }
  return { season, endsInMs: seasonEndsAt(now) - now, elite: ranked(elite), activity: ranked(activity), improved: ranked(improved) };
}
