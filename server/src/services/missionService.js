// Daily Missions and the Login Calendar. A player's missions for the day are
// picked from their uid and the India-time day, so they are the same on every
// device; progress comes from finished matches and practice sessions. Rewards
// are coins, granted once: the cache checks first (one process owns live state)
// and the repository adds the coins and the claim mark in one update.
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { missionDay, msToNextDay, newDaily, addProgress, matchCounts, missionById, missionDone, loginState, MISSION_BONUS_COINS, LOGIN_REWARDS, levelForXp } from '@firetech/shared/constants';

export class MissionService {
  /**
   * @param {object} a
   * @param {import('./profileStore.js').ProfileStore} a.profiles
   * @param {{ areFriends(a, b): boolean }} a.friends
   * @param {object} a.out
   * @param {{ now(): number }} a.clock
   * @param {object} a.log
   */
  constructor({ profiles, friends, out, clock, log }) {
    Object.assign(this, { profiles, friends, out, clock, log });
  }

  /** Today's record for a player: yesterday's is replaced by a fresh one. */
  #today(uid) {
    const p = this.profiles.get(uid);
    if (!p) return null;
    const day = missionDay(this.clock.now());
    if (p.daily?.day === day) return { p, day, daily: p.daily };
    const daily = newDaily(uid, day, levelForXp(p.xp ?? 0));
    this.profiles.setDaily(uid, daily);
    return { p, day, daily };
  }

  /** What the player sees: the day's missions, the bonus chest and the calendar. */
  view(uid) {
    const t = this.#today(uid);
    if (!t) return null;
    const { p, day, daily } = t;
    const missions = daily.ids.map((id) => {
      const m = missionById(id);
      return { id, title: m.title, goal: m.goal, coins: m.coins, progress: daily.progress[id] ?? 0, claimed: daily.claimed.includes(id) };
    });
    const login = loginState(p.login, day);
    return {
      day,
      resetsInMs: msToNextDay(this.clock.now()),
      missions,
      bonus: { coins: MISSION_BONUS_COINS, claimed: daily.bonus, ready: !daily.bonus && missions.every((m) => m.claimed) },
      login: { ...login, rewards: [...LOGIN_REWARDS] },
    };
  }

  #send(uid) {
    const v = this.view(uid);
    if (v) this.out.toUser(uid, S.MISSIONS, v);
  }

  connected(uid) {
    this.#send(uid);
  }

  /** missions:get: the page asks again (a day may have turned while it was open). */
  get(uid) {
    this.#send(uid);
    return null;
  }

  /** Each human's missions move with what they did in the match. */
  matchFinished(summary) {
    if (summary.void || summary.custom) return; // Custom Rooms give no rewards, missions included
    for (const r of summary.players) {
      if (r.isBot || r.left) continue;
      const t = this.#today(r.uid);
      if (!t) continue;
      const mates = r.team ? summary.players.filter((o) => !o.isBot && o.uid !== r.uid && o.team === r.team) : [];
      const withFriend = mates.some((o) => this.friends.areFriends(r.uid, o.uid));
      const counts = matchCounts({ placement: r.placement ?? 99, correct: r.correct, mode: summary.mode, ranked: Boolean(summary.ranked), withFriend });
      this.profiles.setDaily(r.uid, addProgress(t.daily, counts, summary.arena));
      this.#send(r.uid);
    }
  }

  /** A whole practice session counts for the practice mission. */
  practiceFinished(uid) {
    const t = this.#today(uid);
    if (!t) return;
    this.profiles.setDaily(uid, addProgress(t.daily, { practice: 1 }));
    this.#send(uid);
  }

  /**
   * reward:claim. `kind` 'mission' (with `id`), 'bonus' (all three done) or
   * 'login' (today's calendar reward). Resolves to an error code or null.
   */
  async claim(uid, { kind, id }) {
    const t = this.#today(uid);
    if (!t) return ERR.INTERNAL;
    const { p, day, daily } = t;
    let coins;
    let patch;
    if (kind === 'mission') {
      if (!daily.ids.includes(id) || daily.claimed.includes(id)) return ERR.NOTHING_TO_CLAIM;
      if (!missionDone(daily, id)) return ERR.MISSION_NOT_DONE;
      coins = missionById(id).coins;
      patch = { daily: { ...daily, claimed: [...daily.claimed, id] } };
    } else if (kind === 'bonus') {
      if (daily.bonus || !daily.ids.every((m) => daily.claimed.includes(m))) return ERR.NOTHING_TO_CLAIM;
      coins = MISSION_BONUS_COINS;
      patch = { daily: { ...daily, bonus: true } };
    } else {
      const login = loginState(p.login, day);
      if (login.claimedToday) return ERR.NOTHING_TO_CLAIM;
      coins = login.coins;
      patch = { login: { last: day, streak: login.streak } };
    }
    if (!(await this.profiles.grant(uid, coins, patch))) return ERR.INTERNAL;
    this.out.toUser(uid, S.REWARD_CLAIMED, { kind, id: id ?? null, coins });
    this.out.toUser(uid, S.PROFILE_UPDATE, this.profiles.view(uid));
    this.#send(uid);
    return null;
  }
}
