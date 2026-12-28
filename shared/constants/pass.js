// The Tech Pass: a season of 30 tiers, climbed only by playing matches. Every
// tier has a reward (coins, or a season-exclusive Wardrobe item you can't buy
// in the Store). There is one free track and nothing in it is sold: the pass is
// earned, never bought. Custom Room matches give no Pass XP, like other rewards.
// A season's dates are India time (IST), like Daily Missions.
import { itemById } from './wardrobe.js';

export const PASS_TIERS = 30;
export const PASS_XP_PER_TIER = 100;

/** Pass XP for one finished match: a base, a point per right answer (capped), and more for the top 3 and a win. */
export const PASS_XP = Object.freeze({ match: 25, perCorrect: 1, correctMax: 15, top3: 10, win: 15 });

const ist = (day) => Date.parse(`${day}T00:00:00+05:30`);

/** The coins on tiers that don't hold an item (index 0 is tier 1). Item tiers are skipped. */
const COINS = Object.freeze([40, 40, 50, 50, 0, 60, 60, 70, 70, 0, 80, 80, 90, 90, 0, 100, 100, 110, 110, 0, 120, 120, 130, 130, 0, 150, 150, 175, 200, 0]);

function season({ id, number, name, tagline, starts, ends, items }) {
  const rewards = Array.from({ length: PASS_TIERS }, (_, i) => {
    const tier = i + 1;
    const item = items[tier] ?? null;
    return Object.freeze(item ? { tier, coins: 0, item } : { tier, coins: COINS[i], item: null });
  });
  return Object.freeze({ id, number, name, tagline, startsAt: ist(starts), endsAt: ist(ends), rewards: Object.freeze(rewards) });
}

/**
 * Every season, oldest first. A new season needs its own items in
 * shared/constants/wardrobe.js (with `pass` set to the season id) and an entry
 * here, starting when the last one ends.
 */
export const PASS_SEASONS = Object.freeze([
  season({
    id: 's1',
    number: 1,
    name: 'Ignition',
    tagline: 'The first season of FireTech. Play, climb 30 tiers, and wear the Ignition set.',
    starts: '2026-12-26',
    ends: '2027-03-01',
    items: { 5: 'cap-ignition', 10: 'emote-salute', 15: 'hoodie-ignition', 20: 'hitops-afterburner', 25: 'blade-ignition', 30: 'varsity-ignition' },
  }),
  season({
    id: 's2',
    number: 2,
    name: 'Neon Circuit',
    tagline: 'Season 2 lights up in teal and violet. Climb 30 tiers and wear the Circuit set.',
    starts: '2027-03-01',
    ends: '2027-05-01',
    items: { 5: 'shades-circuit', 10: 'emote-typing', 15: 'joggers-circuit', 20: 'headset-signal', 25: 'staff-packet', 30: 'coat-circuit' },
  }),
]);

const BY_ID = new Map(PASS_SEASONS.map((s) => [s.id, s]));
export const passSeasonById = (id) => BY_ID.get(id) ?? null;

/** The season running at `now`, or null between seasons. */
export const passSeasonAt = (now) => PASS_SEASONS.find((s) => s.startsAt <= now && now < s.endsAt) ?? null;

/** The next season to start after `now`, or null when none is planned yet. */
export const nextPassSeason = (now) => PASS_SEASONS.find((s) => s.startsAt > now) ?? null;

/** Tiers reached with this much Pass XP (0 to 30). */
export const passTierOf = (xp) => Math.min(PASS_TIERS, Math.floor(Math.max(0, xp ?? 0) / PASS_XP_PER_TIER));

/** The Pass XP one finished match gives. */
export function passXpFor({ placement, correct }) {
  let xp = PASS_XP.match + Math.min(PASS_XP.correctMax, Math.max(0, correct ?? 0)) * PASS_XP.perCorrect;
  if (placement <= 3) xp += PASS_XP.top3;
  if (placement === 1) xp += PASS_XP.win;
  return xp;
}

/** Tiers reached but not yet claimed, lowest first. */
export function passReady(xp, claimed = []) {
  const done = new Set(claimed);
  return Array.from({ length: passTierOf(xp) }, (_, i) => i + 1).filter((t) => !done.has(t));
}

/** Where a pass item comes from: { season, tier }, or null for anything the Store sells. */
export function passRewardOf(itemId) {
  const it = itemById(itemId);
  if (!it?.pass) return null;
  const s = passSeasonById(it.pass);
  const r = s?.rewards.find((x) => x.item === itemId);
  return r ? { season: s, tier: r.tier } : null;
}
