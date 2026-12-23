// Daily Showdown: one match a day for everyone, at a fixed time. Every lobby
// starts at the same moment with the same questions, and all of them feed one
// daily leaderboard. Casual (no rating change), with the match-window XP bonus.
//
// Everything a later change might touch is here: the time, the join window,
// which questions it uses, and the streak rules.

const DAY_MS = 86_400_000;

export const SHOWDOWN = Object.freeze({
  /** Start time, minutes after midnight UTC. 15:30 UTC is 21:00 in India. */
  START_UTC_MINUTES: 15 * 60 + 30,
  /** Joining opens this long before the start. */
  JOIN_OPENS_MS: 10 * 60_000,
  /** After the start the Showdown counts as live this long (a match takes about 6 minutes). */
  LIVE_MS: 15 * 60_000,
  /** Mixed Tech: language-free questions from every arena, so nobody meets code they didn't pick. */
  ARENA: 'mixed-tech',
  /** The difficulty ramp: easy rounds, then medium from round 4. */
  TIER: 'learner',
  /** Questions only from chapters open at this level, so a brand-new player can play too. */
  CHAPTER_LEVEL: 8,
  /** Players per lobby; bots fill the empty seats. */
  LOBBY_SIZE: 8,
  /** Rows on the daily leaderboard. */
  BOARD_SIZE: 20,
  /** A streak survives one missed day. The shield is used up then, and comes back every this many days in a row. */
  SHIELD_EVERY: 7,
});

export const SHOWDOWN_PHASES = Object.freeze({ UPCOMING: 'upcoming', OPEN: 'open', LIVE: 'live' });

/** 'YYYY-MM-DD' (UTC) of a moment. A Showdown is named by the day it starts on. */
export function showdownDay(at) {
  return new Date(at).toISOString().slice(0, 10);
}

/**
 * The Showdown that matters at `now`: today's until it has finished, then
 * tomorrow's. `startUtcMinutes` lets a server move it (local testing).
 */
export function showdownAt(now, startUtcMinutes = SHOWDOWN.START_UTC_MINUTES) {
  let startsAt = Math.floor(now / DAY_MS) * DAY_MS + startUtcMinutes * 60_000;
  if (now >= startsAt + SHOWDOWN.LIVE_MS) startsAt += DAY_MS;
  const joinOpensAt = startsAt - SHOWDOWN.JOIN_OPENS_MS;
  const phase = now < joinOpensAt ? SHOWDOWN_PHASES.UPCOMING : now < startsAt ? SHOWDOWN_PHASES.OPEN : SHOWDOWN_PHASES.LIVE;
  return { day: showdownDay(startsAt), previousDay: showdownDay(startsAt - DAY_MS), startsAt, joinOpensAt, endsAt: startsAt + SHOWDOWN.LIVE_MS, phase };
}

/** Whole days from one 'YYYY-MM-DD' to another. */
export function daysBetween(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}

/**
 * The streak after playing the Showdown of `day`.
 * @param {{ day: string, count: number, best: number, shield: boolean } | null} prev
 */
export function nextStreak(prev, day) {
  if (prev?.day === day) return { ...prev };
  const gap = prev?.day ? daysBetween(prev.day, day) : Infinity;
  let count = 1;
  let shield = true;
  if (gap === 1) {
    count = prev.count + 1;
    shield = prev.shield;
  } else if (gap === 2 && prev.shield) {
    count = prev.count + 1; // one missed day: the shield saves the streak
    shield = false;
  }
  if (count % SHOWDOWN.SHIELD_EVERY === 0) shield = true;
  return { day, count, best: Math.max(prev?.best ?? 0, count), shield };
}

/**
 * What the streak looks like before the Showdown of `day` is played: still
 * going (`count`) or gone (count 0). `atRisk`: missing this one ends it.
 * `played` when `day` is already done.
 */
export function streakBefore(streak, day) {
  if (!streak?.day) return { count: 0, best: streak?.best ?? 0, played: false, atRisk: false, shield: true };
  const gap = daysBetween(streak.day, day);
  const base = { best: streak.best, shield: streak.shield };
  if (gap <= 0) return { ...base, count: streak.count, played: true, atRisk: false };
  if (gap === 1) return { ...base, count: streak.count, played: false, atRisk: !streak.shield };
  if (gap === 2 && streak.shield) return { ...base, count: streak.count, played: false, atRisk: true };
  return { count: 0, best: streak.best, played: false, atRisk: false, shield: true };
}
