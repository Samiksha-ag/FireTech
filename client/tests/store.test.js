import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { WARDROBE, itemById, cleanOutfit, legendCount, buyBlocked } from '@firetech/shared/constants';
import { itemStatus, tryOn, unlockText } from '../src/features/store/storeText.js';

const me = (extra = {}) => ({ level: { level: 0 }, matchesPlayed: 0, coins: 0, owned: [], outfit: {}, ...extra });

describe('store', () => {
  test('every slot has items from common to legend, and legends need a high level and many matches', () => {
    for (const slot of ['top', 'legs', 'feet', 'head', 'eyes', 'hand']) {
      const items = WARDROBE.filter((i) => i.slot === slot);
      assert.ok(items.some((i) => i.rarity === 'common'), slot);
      const legends = items.filter((i) => i.rarity === 'legend');
      assert.equal(legends.length, 1, slot);
      assert.ok(legends[0].minLevel >= 50 && legends[0].minMatches >= 300, slot);
    }
    assert.equal(new Set(WARDROBE.map((i) => i.id)).size, WARDROBE.length, 'ids are unique');
  });

  test('a card says wear, buy, need more coins, or locked', () => {
    const ember = itemById('tee-ember');
    assert.deepEqual(itemStatus(ember, me()), { kind: 'short', need: 150 });
    assert.deepEqual(itemStatus(ember, me({ coins: 500 })), { kind: 'buy' });
    assert.deepEqual(itemStatus(ember, me({ owned: ['tee-ember'] })), { kind: 'owned' });
    assert.deepEqual(itemStatus(ember, me({ owned: ['tee-ember'], outfit: { top: 'tee-ember' } })), { kind: 'wearing' });
    assert.deepEqual(itemStatus(itemById('tee-starter'), me()), { kind: 'owned' }, 'the starter tee is free');
    const coat = itemById('coat-forgemaster');
    assert.deepEqual(itemStatus(coat, me({ coins: 99_999, level: { level: 70 } })), { kind: 'locked', why: 'LV 50 · 300 matches' });
    assert.equal(unlockText(itemById('blade-byte')), 'LV 10');
    assert.deepEqual(buyBlocked(coat, { level: 70, matchesPlayed: 300, coins: 4500, owned: [] }), null);
  });

  test('trying on swaps one slot; a clean outfit drops what you do not own', () => {
    assert.deepEqual(tryOn({ top: 'tee-ember', hand: 'bat-bug' }, itemById('tee-binary')), { top: 'tee-binary', hand: 'bat-bug' });
    assert.deepEqual(cleanOutfit({ top: 'tee-ember', hand: 'tee-binary', head: 'nope', eyes: 'specs-round' }, ['tee-ember']), { top: 'tee-ember' });
    assert.equal(legendCount({ top: 'coat-forgemaster', hand: 'sword-inferno', head: 'cap-shipit' }), 2);
  });
});

describe('install', () => {
  test('the button prompts where the browser can, explains on iPhone, and hides once installed', async () => {
    const { installMode, isIos, isInstalled } = await import('../src/lib/install.js');
    assert.equal(installMode({ installed: false, ios: false, canPrompt: true }), 'prompt');
    assert.equal(installMode({ installed: false, ios: true, canPrompt: false }), 'ios');
    assert.equal(installMode({ installed: true, ios: true, canPrompt: true }), null);
    assert.equal(installMode({ installed: false, ios: false, canPrompt: false }), null);
    assert.equal(isIos({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' }), true);
    assert.equal(isIos({ userAgent: 'Mozilla/5.0 (Linux; Android 14)', platform: 'Linux' }), false);
    assert.equal(isInstalled({ matchMedia: () => ({ matches: true }), navigator: {} }), true);
  });
});

describe('missions page', () => {
  test('the badge counts what is waiting; the calendar marks claimed, today and later', async () => {
    const { claimableCount, resetText, calendarTiles, missionIcon } = await import('../src/features/missions/missionsText.js');
    const missions = {
      missions: [{ id: 'play-3', goal: 3, progress: 3, claimed: false }, { id: 'win-1', goal: 1, progress: 1, claimed: true }, { id: 'correct-15', goal: 15, progress: 4, claimed: false }],
      bonus: { ready: false },
      login: { claimedToday: false },
    };
    assert.equal(claimableCount(missions), 2);
    assert.equal(claimableCount(null), 0);
    assert.equal(resetText(5 * 3_600_000 + 12 * 60_000), 'Resets in 5h 12m');
    assert.equal(resetText(59_000), 'Resets in 1m');
    const tiles = calendarTiles({ streak: 3, claimedToday: false, rewards: [50, 75, 100, 125, 150, 200, 400] });
    assert.deepEqual(tiles.map((t) => t.state), ['claimed', 'claimed', 'today', 'later', 'later', 'later', 'later']);
    assert.deepEqual(calendarTiles({ streak: 3, claimedToday: true, rewards: [1, 2, 3, 4, 5, 6, 7] }).map((t) => t.state).slice(0, 4), ['claimed', 'claimed', 'claimed', 'later']);
    assert.equal(missionIcon('win-1'), '🏆');
  });
});
