// The Tech Pass (shared/constants/pass.js): every finished match adds Pass XP,
// every 100 XP is a tier, and each tier's reward (coins or a season-exclusive
// item) is claimed once. Rewards go through profiles.grant: the cache changes
// first, so a tier can't be taken twice, then one database update adds the
// coins and items and marks the tiers. When a season ends, any tier reached
// but not claimed is paid out by itself the next time the player is seen.
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { PASS_XP_PER_TIER, passSeasonAt, passSeasonById, nextPassSeason, passTierOf, passXpFor, passReady } from '@firetech/shared/constants';

export class PassService {
  /**
   * @param {object} a
   * @param {import('./profileStore.js').ProfileStore} a.profiles
   * @param {object} a.out
   * @param {{ now(): number }} a.clock
   * @param {object} a.log
   */
  constructor({ profiles, out, clock, log }) {
    Object.assign(this, { profiles, out, clock, log });
  }

  /** A tab opened: start this season's pass (paying out the last one), then send it. */
  async connected(uid) {
    await this.#settle(uid);
    this.#send(uid);
  }

  /** Each human who finished the match earns Pass XP. Custom Rooms give none. */
  matchFinished(summary) {
    if (summary.void || summary.custom) return;
    for (const r of summary.players) {
      if (r.isBot || r.left) continue;
      const xp = passXpFor({ placement: r.placement ?? 99, correct: r.correct });
      this.#settle(r.uid)
        .then(() => this.#addXp(r.uid, xp))
        .catch((err) => this.log?.error('could not add Pass XP', { uid: r.uid, err }));
    }
  }

  /**
   * pass:claim. One tier's reward, or (tier null) every tier reached and not
   * yet claimed. Resolves to an error code or null.
   */
  async claim(uid, tier) {
    await this.#settle(uid);
    const p = this.profiles.get(uid);
    if (!p) return ERR.INTERNAL;
    const season = passSeasonAt(this.clock.now());
    if (!season || p.pass?.season !== season.id) return ERR.NO_PASS_SEASON;
    const ready = passReady(p.pass.xp, p.passClaimed);
    if (tier !== null && tier > passTierOf(p.pass.xp)) return ERR.PASS_TIER_LOCKED;
    const tiers = tier === null ? ready : ready.filter((t) => t === tier);
    if (!tiers.length) return ERR.NOTHING_TO_CLAIM;
    const { coins, items } = rewardsOf(season, tiers);
    const claimed = [...(p.passClaimed ?? []), ...tiers].sort((a, b) => a - b);
    if (!(await this.profiles.grant(uid, coins, { passClaimed: claimed }, items))) return ERR.INTERNAL;
    this.#paid(uid, tier === null ? 'all' : String(tier), coins, items);
    this.#send(uid);
    return null;
  }

  /** What the player sees: the season, their XP and tier, and the tiers claimed. Rewards come from shared/constants. */
  view(uid) {
    const p = this.profiles.get(uid);
    if (!p) return null;
    const now = this.clock.now();
    const season = passSeasonAt(now);
    const next = nextPassSeason(now);
    const mine = season && p.pass?.season === season.id;
    const xp = mine ? p.pass.xp : 0;
    return {
      season: season ? { id: season.id, number: season.number, name: season.name, endsInMs: season.endsAt - now } : null,
      next: next ? { id: next.id, number: next.number, name: next.name, startsInMs: next.startsAt - now } : null,
      xp,
      tier: passTierOf(xp),
      perTier: PASS_XP_PER_TIER,
      claimed: mine ? [...(p.passClaimed ?? [])] : [],
    };
  }

  /**
   * Makes the player's record this season's. A record from an older season
   * first pays out what was reached but never claimed, so a season ending
   * never takes a reward away.
   */
  async #settle(uid) {
    const p = this.profiles.get(uid);
    if (!p) return;
    const season = passSeasonAt(this.clock.now());
    const rec = p.pass;
    if (rec && rec.season === season?.id) return;
    const old = rec ? passSeasonById(rec.season) : null;
    const owed = old ? passReady(rec.xp, p.passClaimed) : [];
    if (!season && !owed.length) return; // between seasons, nothing owed
    const { coins, items } = rewardsOf(old, owed);
    const set = season ? { pass: { season: season.id, xp: 0 }, passClaimed: [] } : { passClaimed: [...(p.passClaimed ?? []), ...owed] };
    // The cache changes inside grant before it waits, so a second settle at the same time finds nothing to do.
    if (!(await this.profiles.grant(uid, coins, set, items))) return; // tried again next time
    if (owed.length) this.#paid(uid, `${old.id}-end`, coins, items);
  }

  #addXp(uid, xp) {
    const p = this.profiles.get(uid);
    const season = passSeasonAt(this.clock.now());
    if (!p || !season || p.pass?.season !== season.id) return;
    this.profiles.setPass(uid, { season: season.id, xp: p.pass.xp + xp });
    this.#send(uid);
  }

  #paid(uid, id, coins, items) {
    this.out.toUser(uid, S.REWARD_CLAIMED, { kind: 'pass', id, coins, items });
    this.out.toUser(uid, S.PROFILE_UPDATE, this.profiles.view(uid));
  }

  #send(uid) {
    const v = this.view(uid);
    if (v) this.out.toUser(uid, S.PASS, v);
  }
}

/** The coins and items on some of a season's tiers. */
function rewardsOf(season, tiers) {
  let coins = 0;
  const items = [];
  for (const t of tiers) {
    const r = season?.rewards[t - 1];
    if (!r) continue;
    coins += r.coins;
    if (r.item) items.push(r.item);
  }
  return { coins, items };
}
