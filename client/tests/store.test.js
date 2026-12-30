import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { WARDROBE, itemById, cleanOutfit, legendCount, buyBlocked } from '@firetech/shared/constants';
import { itemStatus, tryOn, unlockText } from '../src/features/store/storeText.js';

const me = (extra = {}) => ({ level: { level: 0 }, matchesPlayed: 0, coins: 0, owned: [], outfit: {}, ...extra });

describe('store', () => {
  test('every slot has items from common to legend, and legends need a high level and many matches', () => {
    for (const slot of ['top', 'legs', 'feet', 'head', 'eyes', 'hand']) {
      const items = WARDROBE.filter((i) => i.slot === slot && !i.pass); // the Store's own: Tech Pass items are earned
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
  test('the button prompts where the browser can, explains on iPhone and Android, and hides once installed', async () => {
    const { installMode, isIos, isInstalled, isMobile, isInApp } = await import('../src/lib/install.js');
    assert.equal(installMode({ installed: false, ios: false, canPrompt: true }), 'prompt');
    assert.equal(installMode({ installed: false, ios: true, canPrompt: false }), 'ios');
    assert.equal(installMode({ installed: true, ios: true, canPrompt: true }), null);
    assert.equal(installMode({ installed: false, ios: false, canPrompt: false }), null, 'desktop with no dialog: nothing to show');
    assert.equal(installMode({ installed: false, ios: false, canPrompt: false, mobile: true }), 'android', 'a phone with no dialog still gets the steps');
    assert.equal(installMode({ installed: false, ios: false, canPrompt: true, inApp: true, mobile: true }), 'inapp');
    assert.equal(installMode({ installed: true, ios: false, canPrompt: false, inApp: true, mobile: true }), null);
    assert.equal(isMobile({ userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-A146B) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36' }), true);
    assert.equal(isMobile({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131' }), false);
    assert.equal(isInApp({ userAgent: 'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Instagram 350.0' }), true);
    assert.equal(isInApp({ userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile Safari/537.36' }), false);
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

describe('emotes and the MVP card', async () => {
  const { WARDROBE: W, emotesOwned, legendCount: legends, EMOTE_PLAY_MS } = await import('@firetech/shared/constants');
  const { EMOTE_MOVES, EMOTE_ICONS } = await import('../src/components/emoteMoves.js');
  const { playingEmote } = await import('../src/features/home/lobbyText.js');
  const { mvpEmote, mvpStats } = await import('../src/features/results/mvpText.js');

  test('every emote has a move and an icon; one is free, one is a legend for veterans', () => {
    const emotes = W.filter((i) => i.slot === 'emote');
    for (const e of emotes) {
      assert.ok(EMOTE_MOVES[e.style], e.id);
      assert.ok(EMOTE_ICONS[e.style], e.id);
      for (const part of [e.style].map((s) => EMOTE_MOVES[s])) {
        assert.equal(part.left.at(-1), 0, `${e.id} ends at rest`);
        assert.equal(part.right.at(-1), 0, `${e.id} ends at rest`);
      }
    }
    assert.deepEqual(emotesOwned([]).map((e) => e.id), ['emote-hello']);
    assert.deepEqual(emotesOwned(['emote-cheer', 'tee-ember']).map((e) => e.id), ['emote-hello', 'emote-cheer']);
    const legend = emotes.find((e) => e.rarity === 'legend');
    assert.ok(legend.minLevel >= 50 && legend.minMatches >= 300);
    assert.equal(legends({ emote: legend.id }), 0, 'an emote never makes you look Pro standing still');
  });

  test('an emote plays for its length, then the stage forgets it', () => {
    const played = { id: 'emote-cheer', at: 10_000 };
    assert.deepEqual(playingEmote(played, 10_500), { style: 'cheer', name: 'All Tests Pass', icon: '🙌', key: 10_000 });
    assert.equal(playingEmote(played, 10_000 + EMOTE_PLAY_MS), null);
    assert.equal(playingEmote({ id: 'tee-ember', at: 10_000 }, 10_100), null, 'only emotes');
    assert.equal(playingEmote(undefined, 1), null);
  });

  test('the MVP card plays their equipped emote, else a victory pose', () => {
    assert.equal(mvpEmote({ emote: 'emote-dance' }), 'dance');
    assert.equal(mvpEmote({ top: 'tee-ember' }), 'victory');
    assert.equal(mvpEmote(null), 'victory');
    assert.deepEqual(mvpStats({ score: 420, correct: 5, avgLatencyMs: 2350 }).map((s) => s.value), ['420', '5', '2.4s']);
    assert.equal(mvpStats({ score: 10, correct: 1, avgLatencyMs: null })[2].value, '—');
  });
});
