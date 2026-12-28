import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { PASS_SEASONS, PASS_TIERS, WARDROBE, passSeasonAt, passTierOf, passXpFor, passReady, passRewardOf, buyBlocked, itemById, cleanOutfit } from '@firetech/shared/constants';
import { SERVER_EVENTS as S } from '@firetech/shared/events';
import { PassService } from '../../src/services/passService.js';
import { WardrobeService } from '../../src/services/wardrobeService.js';
import { ProfileStore } from '../../src/services/profileStore.js';
import { MemoryUserRepo } from '../../src/repos/memory.js';

const S1 = PASS_SEASONS[0];
const IN_S1 = S1.startsAt + 3 * 86_400_000;

async function setup({ now = IN_S1, repo = new MemoryUserRepo() } = {}) {
  const profiles = new ProfileStore({ repo });
  const sent = [];
  const out = { toUser: (uid, type, payload) => sent.push({ uid, type, payload }) };
  const clock = { t: now, now() { return this.t; } };
  const pass = new PassService({ profiles, out, clock, log: null });
  const join = async (uid) => {
    await repo.create({ uid, email: `${uid}@x.in`, username: `p${uid}`, passwordHash: 'x' });
    await profiles.load({ uid, username: `p${uid}` });
    await pass.connected(uid);
  };
  const last = (type, uid) => sent.filter((e) => e.type === type && e.uid === uid).at(-1)?.payload;
  const play = (uid, row = {}) => pass.matchFinished({ void: false, players: [{ uid, isBot: false, placement: 5, correct: 10, ...row }] });
  const settle = () => new Promise((r) => setImmediate(r));
  return { profiles, repo, pass, clock, sent, join, last, play, settle };
}

describe('Tech Pass: the rules', () => {
  test('seasons follow each other without overlap, and each has 30 tiers with a reward on every one', () => {
    for (const [i, s] of PASS_SEASONS.entries()) {
      assert.ok(s.startsAt < s.endsAt);
      if (i > 0) assert.ok(PASS_SEASONS[i - 1].endsAt <= s.startsAt);
      assert.equal(s.rewards.length, PASS_TIERS);
      for (const r of s.rewards) assert.ok((r.coins > 0) !== Boolean(r.item), `tier ${r.tier}: coins or an item`);
    }
    assert.equal(passSeasonAt(IN_S1)?.id, 's1');
    assert.equal(passSeasonAt(S1.endsAt), PASS_SEASONS[1] ?? null);
  });

  test('every pass item is a real Wardrobe item of its season, on exactly one tier, and can never be bought', () => {
    const passItems = WARDROBE.filter((i) => i.pass);
    assert.ok(passItems.length >= 6);
    for (const it of passItems) {
      const from = passRewardOf(it.id);
      assert.ok(from, `${it.id} is on a tier`);
      assert.equal(from.season.id, it.pass);
      assert.equal(it.price, null);
      assert.deepEqual(buyBlocked(it, { level: 99, matchesPlayed: 9999, coins: 1e9, owned: [] }), { code: 'PASS' });
      assert.deepEqual(cleanOutfit({ [it.slot]: it.id }, []), {}, 'not worn unless owned');
    }
    for (const s of PASS_SEASONS) for (const r of s.rewards) if (r.item) assert.equal(itemById(r.item)?.pass, s.id, `${r.item} belongs to ${s.id}`);
  });

  test('Pass XP: a base, right answers (capped), top 3 and a win; 100 XP a tier, 30 tiers at most', () => {
    assert.equal(passXpFor({ placement: 8, correct: 0 }), 25);
    assert.equal(passXpFor({ placement: 3, correct: 4 }), 25 + 4 + 10);
    assert.equal(passXpFor({ placement: 1, correct: 99 }), 25 + 15 + 10 + 15);
    assert.equal(passTierOf(99), 0);
    assert.equal(passTierOf(100), 1);
    assert.equal(passTierOf(1e6), PASS_TIERS);
    assert.deepEqual(passReady(350, [2]), [1, 3]);
  });
});

describe('PassService', () => {
  test('matches add Pass XP; Custom Rooms, void matches and leavers add none', async () => {
    const t = await setup();
    await t.join('100000901');
    const first = t.last(S.PASS, '100000901');
    assert.deepEqual({ ...first, next: undefined }, { season: { id: 's1', number: 1, name: S1.name, endsInMs: S1.endsAt - IN_S1 }, next: undefined, xp: 0, tier: 0, perTier: 100, claimed: [] });
    assert.deepEqual(first.next, PASS_SEASONS[1] ? { id: PASS_SEASONS[1].id, number: 2, name: PASS_SEASONS[1].name, startsInMs: PASS_SEASONS[1].startsAt - IN_S1 } : null, 'the next season is announced');
    t.play('100000901', { placement: 1, correct: 20 });
    await t.settle();
    assert.equal(t.last(S.PASS, '100000901').xp, 65);
    t.pass.matchFinished({ void: false, custom: true, players: [{ uid: '100000901', isBot: false, placement: 1, correct: 20 }] });
    t.pass.matchFinished({ void: true, players: [{ uid: '100000901', isBot: false, placement: 1, correct: 20 }] });
    t.play('100000901', { left: true });
    await t.settle();
    assert.equal(t.profiles.get('100000901').pass.xp, 65);
    assert.equal((await t.repo.findProfile('100000901')).pass.xp, 65, 'written through');
  });

  test('a reached tier is claimed once; a tier not reached is refused; items land in the Wardrobe', async () => {
    const t = await setup();
    const uid = '100000911';
    await t.join(uid);
    t.profiles.setPass(uid, { season: 's1', xp: 120 });
    assert.equal(await t.pass.claim(uid, 2), 'PASS_TIER_LOCKED');
    assert.equal(await t.pass.claim(uid, 1), null);
    assert.deepEqual(t.last(S.REWARD_CLAIMED, uid), { kind: 'pass', id: '1', coins: S1.rewards[0].coins, items: [] });
    assert.equal(await t.pass.claim(uid, 1), 'NOTHING_TO_CLAIM');
    assert.equal(t.profiles.get(uid).coins, S1.rewards[0].coins, 'never twice');

    t.profiles.setPass(uid, { season: 's1', xp: 560 });
    const both = await Promise.all([t.pass.claim(uid, null), t.pass.claim(uid, null)]);
    assert.deepEqual(both.sort(), ['NOTHING_TO_CLAIM', null].sort(), 'two taps at once claim once');
    const p = t.profiles.get(uid);
    assert.deepEqual(p.passClaimed, [1, 2, 3, 4, 5]);
    assert.equal(p.coins, S1.rewards.slice(0, 4).reduce((n, r) => n + r.coins, 0));
    assert.ok(p.owned.includes(S1.rewards[4].item), 'the tier-5 item is yours');
    const stored = await t.repo.findProfile(uid);
    assert.ok(stored.owned.includes(S1.rewards[4].item));
    assert.deepEqual(stored.passClaimed, [1, 2, 3, 4, 5]);

    // Now it can be worn, but still never bought.
    const wardrobe = new WardrobeService({ profiles: t.profiles, out: { toUser() {} }, parties: { refresh() {}, of: () => null }, log: null });
    assert.equal(wardrobe.wear(uid, { head: S1.rewards[4].item }), null);
    assert.equal(await wardrobe.buy(uid, S1.rewards[9].item), 'PASS_ITEM');
    assert.equal(wardrobe.emote(uid, S1.rewards[9].item), 'ITEM_NOT_OWNED', 'a pass emote not earned yet');
  });

  test('a failed save takes the reward back, items included', async () => {
    const repo = new MemoryUserRepo();
    const t = await setup({ repo });
    const uid = '100000921';
    await t.join(uid);
    t.profiles.setPass(uid, { season: 's1', xp: 500 });
    repo.grant = async () => false;
    assert.equal(await t.pass.claim(uid, null), 'INTERNAL');
    const p = t.profiles.get(uid);
    assert.equal(p.coins, 0);
    assert.deepEqual(p.passClaimed, []);
    assert.ok(!p.owned.includes(S1.rewards[4].item));
  });

  test('when the season ends, what was reached and not claimed is paid out by itself', async () => {
    const t = await setup();
    const uid = '100000931';
    await t.join(uid);
    t.profiles.setPass(uid, { season: 's1', xp: 1050 }); // tiers 1-10
    assert.equal(await t.pass.claim(uid, 1), null);
    t.clock.t = S1.endsAt + 1000;
    await t.pass.connected(uid);
    const paid = t.last(S.REWARD_CLAIMED, uid);
    assert.equal(paid.id, 's1-end');
    assert.equal(paid.coins, S1.rewards.slice(1, 10).reduce((n, r) => n + r.coins, 0));
    assert.deepEqual(paid.items.sort(), [S1.rewards[4].item, S1.rewards[9].item].sort());
    const view = t.last(S.PASS, uid);
    assert.equal(view.season?.id ?? null, passSeasonAt(t.clock.t)?.id ?? null);
    if (!view.season) assert.equal(await t.pass.claim(uid, null), 'NO_PASS_SEASON');

    const before = t.profiles.get(uid).coins;
    await t.pass.connected(uid);
    assert.equal(t.profiles.get(uid).coins, before, 'paid once');
  });
});
