import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { PASS_SEASONS, WARDROBE } from '@firetech/shared/constants';
import { SERVER_EVENTS as S } from '@firetech/shared/events';
import { passClaimable, tierProgress, tierState, rewardAt, startTier, timeLeftText } from '../src/features/pass/passText.js';
import { itemStatus, shelf } from '../src/features/store/storeText.js';
import { matchReducer, initialState, rewardMessage } from '../src/realtime/matchReducer.js';
import { EMOTE_MOVES, EMOTE_ICONS } from '../src/components/emoteMoves.js';

const S1 = PASS_SEASONS[0];
const pass = (xp, claimed = []) => ({ season: { id: 's1', number: 1, name: S1.name, endsAt: 0 }, next: null, xp, tier: Math.min(30, Math.floor(xp / 100)), perTier: 100, claimed });

describe('Tech Pass page', () => {
  test('tiers to claim, the bar to the next tier, and where each tier stands', () => {
    const p = pass(345, [1]);
    assert.equal(passClaimable(p), 2);
    assert.deepEqual(tierProgress(p), { tier: 3, into: 45, need: 100, pct: 45, maxed: false });
    assert.equal(tierProgress(pass(5000)).maxed, true);
    assert.deepEqual([1, 2, 4].map((t) => tierState(p, t)), ['claimed', 'ready', 'locked']);
    assert.equal(startTier(p), 2, 'opens on the first tier waiting');
    assert.equal(startTier(pass(345, [1, 2, 3])), 4, 'else the next to reach');
    assert.equal(passClaimable({ ...p, season: null }), 0);
  });

  test('rewards come from the season, items looked up; each item emote has a move', () => {
    assert.equal(rewardAt('s1', 1).coins, S1.rewards[0].coins);
    assert.equal(rewardAt('s1', 30).item.id, S1.rewards[29].item);
    for (const it of WARDROBE.filter((i) => i.pass && i.slot === 'emote')) {
      assert.ok(EMOTE_MOVES[it.style] && EMOTE_ICONS[it.style], it.id);
    }
  });

  test('time left reads in days, hours or minutes', () => {
    assert.equal(timeLeftText(5 * 86_400_000), 'Ends in 5 days');
    assert.equal(timeLeftText(3 * 3_600_000 + 5), 'Ends in 3 h');
    assert.equal(timeLeftText(90_000, 'Starts'), 'Starts in 2 min');
  });

  test('the Store shows pass items as a Tech Pass tier, and hides them once their season is over unless owned', () => {
    const cap = WARDROBE.find((i) => i.id === S1.rewards[4].item);
    assert.deepEqual(itemStatus(cap, { level: { level: 99 }, coins: 1e6, owned: [], outfit: {} }), { kind: 'pass', season: 1, tier: 5 });
    assert.equal(itemStatus(cap, { owned: [cap.id], outfit: {} }).kind, 'owned');
    const during = shelf(WARDROBE, 'head', [], S1.startsAt + 1).map((i) => i.id);
    assert.ok(during.includes(cap.id));
    assert.ok(!shelf(WARDROBE, 'head', [], S1.endsAt + 1).some((i) => i.id === cap.id), 'gone after the season');
    assert.ok(shelf(WARDROBE, 'head', [cap.id], S1.endsAt + 1).some((i) => i.id === cap.id), 'still yours');
    const s2 = PASS_SEASONS[1];
    const headset = WARDROBE.find((i) => i.pass === 's2' && i.slot === 'head');
    assert.ok(!shelf(WARDROBE, 'head', [], S1.startsAt + 1).some((i) => i.id === headset.id), 'next season stays a surprise');
    assert.ok(shelf(WARDROBE, 'head', [], s2.startsAt + 1).some((i) => i.id === headset.id), 'shown once it starts');
  });

  test('the reducer keeps the pass with local times; the reward toast names the items', () => {
    const s = matchReducer(initialState({ uid: '1', username: 'me' }), { type: S.PASS, payload: { season: { id: 's1', number: 1, name: 'Ignition', endsInMs: 1000 }, next: null, xp: 10, tier: 0, perTier: 100, claimed: [] }, receivedAt: 5000 });
    assert.equal(s.pass.season.endsAt, 6000);
    assert.equal(s.pass.xp, 10);
    assert.equal(rewardMessage({ coins: 40 }), '+40 coins! Spend them in the Store.');
    assert.match(rewardMessage({ coins: 90, items: [S1.rewards[4].item] }), /\+90 coins and Ignition Cap!/);
    assert.match(rewardMessage({ coins: 0, items: [S1.rewards[4].item] }), /^You got Ignition Cap!/);
  });
});
