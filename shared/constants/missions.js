// Daily Missions and the 7-day Login Calendar: reasons to come back every day.
// Rewards are coins only (spent in the Store); XP still comes from playing.
// A day runs midnight to midnight India time (IST, UTC+5:30), when most players are.

const IST_OFFSET_MS = 330 * 60_000;
const DAY_MS = 86_400_000;

/** 'YYYY-MM-DD' of the India-time day a moment falls in. */
export function missionDay(at) {
  return new Date(at + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** Milliseconds until the next India-time midnight, when missions and the calendar move on. */
export function msToNextDay(at) {
  const local = at + IST_OFFSET_MS;
  return DAY_MS - (local % DAY_MS);
}

/** The day before a 'YYYY-MM-DD'. */
export function dayBefore(day) {
  return new Date(Date.parse(day) - DAY_MS).toISOString().slice(0, 10);
}

/**
 * Every mission a day can draw. `counts` says what moves it:
 *   match: one finished match · win: finishing 1st · top3: finishing in the top 3 ·
 *   correct: right answers · team: a Duo or Squad match · friend: a team match beside a friend ·
 *   arenas: different arenas played today · practice: a finished practice session · ranked: a ranked match.
 */
export const MISSIONS = Object.freeze([
  { id: 'play-3', title: 'Play 3 matches', counts: 'match', goal: 3, coins: 60 },
  { id: 'play-5', title: 'Play 5 matches', counts: 'match', goal: 5, coins: 100 },
  { id: 'win-1', title: 'Win a match', counts: 'win', goal: 1, coins: 100 },
  { id: 'top3-2', title: 'Finish in the top 3 twice', counts: 'top3', goal: 2, coins: 80 },
  { id: 'correct-15', title: 'Answer 15 questions right', counts: 'correct', goal: 15, coins: 70 },
  { id: 'correct-30', title: 'Answer 30 questions right', counts: 'correct', goal: 30, coins: 120 },
  { id: 'team-2', title: 'Play 2 Duo or Squad matches', counts: 'team', goal: 2, coins: 70 },
  { id: 'friend-1', title: 'Play on a team with a friend', counts: 'friend', goal: 1, coins: 90 },
  { id: 'arenas-2', title: 'Play in 2 different arenas', counts: 'arenas', goal: 2, coins: 80 },
  { id: 'practice-1', title: 'Finish a practice session', counts: 'practice', goal: 1, coins: 60 },
  { id: 'ranked-1', title: 'Play a ranked match', counts: 'ranked', goal: 1, coins: 90, minLevel: 5 },
].map(Object.freeze));

export const MISSIONS_PER_DAY = 3;
/** Finishing all of the day's missions opens a bonus chest. */
export const MISSION_BONUS_COINS = 150;
/** Day 1 to day 7 of the login calendar; missing a day starts again at day 1. */
export const LOGIN_REWARDS = Object.freeze([50, 75, 100, 125, 150, 200, 400]);

const BY_ID = new Map(MISSIONS.map((m) => [m.id, m]));
export const missionById = (id) => BY_ID.get(id) ?? null;

/** A small, stable hash, so a player's missions for a day are the same on every server start. */
function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * The day's missions for a player: three different kinds, picked by a hash of
 * uid and day. Ranked missions only once ranked is open (level 5).
 */
export function pickMissions(uid, day, level = 0) {
  const pool = MISSIONS.filter((m) => (m.minLevel ?? 0) <= level);
  const picked = [];
  let n = hash(`${uid}:${day}`);
  while (picked.length < MISSIONS_PER_DAY && pool.length) {
    const i = n % pool.length;
    const m = pool.splice(i, 1)[0];
    if (!picked.some((p) => p.counts === m.counts)) picked.push(m);
    n = hash(`${n}`);
  }
  return picked.map((m) => m.id);
}

/** A fresh day's record: { day, ids, progress, claimed, bonus, arenas }. */
export function newDaily(uid, day, level) {
  return { day, ids: pickMissions(uid, day, level), progress: {}, claimed: [], bonus: false, arenas: [] };
}

/**
 * What one finished match adds to each mission kind.
 * @param {{ placement: number, correct: number, mode: string, ranked: boolean, arena: string, withFriend: boolean }} m
 */
export function matchCounts({ placement, correct, mode, ranked, withFriend }) {
  const team = mode === 'duo' || mode === 'squad';
  return { match: 1, win: placement === 1 ? 1 : 0, top3: placement <= 3 ? 1 : 0, correct: correct ?? 0, team: team ? 1 : 0, friend: team && withFriend ? 1 : 0, ranked: ranked ? 1 : 0 };
}

/** A daily record with `counts` added (capped at each goal). Arenas are counted as distinct names. */
export function addProgress(daily, counts, arena = null) {
  const next = { ...daily, progress: { ...daily.progress }, arenas: [...(daily.arenas ?? [])] };
  if (arena && !next.arenas.includes(arena)) next.arenas.push(arena);
  for (const id of next.ids) {
    const m = missionById(id);
    if (!m) continue;
    const add = m.counts === 'arenas' ? next.arenas.length - (next.progress[id] ?? 0) : counts[m.counts] ?? 0;
    if (add > 0) next.progress[id] = Math.min(m.goal, (next.progress[id] ?? 0) + add);
  }
  return next;
}

export const missionDone = (daily, id) => (daily.progress[id] ?? 0) >= (missionById(id)?.goal ?? Infinity);

/** The login calendar for `today`: which day's reward is next, and whether it is waiting. */
export function loginState(login, today) {
  const claimedToday = login?.last === today;
  const continues = login?.last === dayBefore(today);
  const streak = claimedToday ? login.streak : continues ? (login.streak % LOGIN_REWARDS.length) + 1 : 1;
  return { streak, claimedToday, coins: LOGIN_REWARDS[streak - 1] };
}
