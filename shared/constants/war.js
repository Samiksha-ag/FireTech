// College Wars: once a week, colleges meet in 5v5 matches. Counted students
// (Campus Wars, 20 ranked matches) join in the half hour before the start; at
// the start each college's joined players become teams of five, strongest
// first, and teams from different colleges are paired by strength. Results go
// on the season's war standings.
import { SHOWDOWN_PHASES } from './showdown.js';

const DAY_MS = 86_400_000;

/** The match mode of a war: two teams of five. Not a queue mode, so it can't be picked from Home. */
export const WAR_MODE = 'war';

export const COLLEGE_WAR = Object.freeze({
  /** Sunday (0 = Sunday, as Date.getUTCDay). */
  WEEKDAY: 0,
  /** 14:30 UTC is 20:00 in India: before the Daily Showdown at 21:00. */
  START_UTC_MINUTES: 14 * 60 + 30,
  JOIN_OPENS_MS: 30 * 60_000,
  LIVE_MS: 20 * 60_000,
  TEAM_SIZE: 5,
  /** Mixed Tech: language-free questions from every arena. */
  ARENA: 'mixed-tech',
  BOARD_SIZE: 20,
});

export const WAR_PHASES = SHOWDOWN_PHASES; // upcoming → open (joining) → live

/** The war that matters at `now`: this week's until it has finished, then next week's. */
export function warAt(now, { weekday = COLLEGE_WAR.WEEKDAY, startUtcMinutes = COLLEGE_WAR.START_UTC_MINUTES } = {}) {
  const midnight = Math.floor(now / DAY_MS) * DAY_MS;
  const daysAhead = (weekday - new Date(midnight).getUTCDay() + 7) % 7;
  let startsAt = midnight + daysAhead * DAY_MS + startUtcMinutes * 60_000;
  if (now >= startsAt + COLLEGE_WAR.LIVE_MS) startsAt += 7 * DAY_MS;
  const joinOpensAt = startsAt - COLLEGE_WAR.JOIN_OPENS_MS;
  const phase = now < joinOpensAt ? WAR_PHASES.UPCOMING : now < startsAt ? WAR_PHASES.OPEN : WAR_PHASES.LIVE;
  return { day: new Date(startsAt).toISOString().slice(0, 10), startsAt, joinOpensAt, endsAt: startsAt + COLLEGE_WAR.LIVE_MS, phase };
}

/**
 * Each college's joined players as teams of `size`, strongest first. Players
 * left over (fewer than a full team) sit this one out.
 * @param {{ uid: string, college: string, rating: number }[]} players
 */
export function formWarTeams(players, size = COLLEGE_WAR.TEAM_SIZE) {
  const byCollege = new Map();
  for (const p of players) byCollege.set(p.college, [...(byCollege.get(p.college) ?? []), p]);
  const teams = [];
  const bench = [];
  for (const [college, list] of [...byCollege].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const sorted = [...list].sort((a, b) => b.rating - a.rating || (a.uid < b.uid ? -1 : 1));
    const full = Math.floor(sorted.length / size) * size;
    for (let i = 0; i < full; i += size) {
      const members = sorted.slice(i, i + size);
      teams.push({ college, uids: members.map((m) => m.uid), rating: Math.round(members.reduce((n, m) => n + m.rating, 0) / size) });
    }
    bench.push(...sorted.slice(full).map((m) => m.uid));
  }
  return { teams, bench };
}

/**
 * Pairs teams of different colleges, each with the closest-rated one still
 * free. A team nobody can be paired with gets a bye (no match this week).
 */
export function pairWarTeams(teams) {
  const free = [...teams].sort((a, b) => b.rating - a.rating || (a.college < b.college ? -1 : 1));
  const pairs = [];
  const byes = [];
  while (free.length) {
    const team = free.shift();
    let best = -1;
    for (let i = 0; i < free.length; i++) {
      if (free[i].college === team.college) continue;
      if (best < 0 || Math.abs(free[i].rating - team.rating) < Math.abs(free[best].rating - team.rating)) best = i;
    }
    if (best < 0) byes.push(team);
    else pairs.push([team, free.splice(best, 1)[0]]);
  }
  return { pairs, byes };
}

/** Season standings from war results ({ college, won }): most wins, then best record, then fewest played. */
export function warStandings(results) {
  const rows = new Map();
  for (const r of results) {
    const row = rows.get(r.college) ?? { college: r.college, wins: 0, losses: 0 };
    if (r.won) row.wins += 1;
    else row.losses += 1;
    rows.set(r.college, row);
  }
  return [...rows.values()]
    .sort((a, b) => b.wins - a.wins || b.wins / (b.wins + b.losses) - a.wins / (a.wins + a.losses) || a.wins + a.losses - (b.wins + b.losses) || (a.college < b.college ? -1 : 1))
    .slice(0, COLLEGE_WAR.BOARD_SIZE)
    .map((r, i) => ({ position: i + 1, ...r }));
}
