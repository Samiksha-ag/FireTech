import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { PASS_SEASONS, showcaseOf } from '@firetech/shared/constants';
import { ProfileStore } from '../../src/services/profileStore.js';

describe('public profile', () => {
  test('the showcase: owned legend and Tech Pass pieces, rarest first, at most 8', () => {
    assert.deepEqual(showcaseOf(['tee-ember', 'crown-ember', 'cap-ignition', 'varsity-ignition', 'nope']), ['varsity-ignition', 'crown-ember', 'cap-ignition']);
    assert.deepEqual(showcaseOf([]), []);
  });

  test('MVPs count up from match summaries (never in a Custom Room); the pass tier shows only for the running season', async () => {
    const profiles = new ProfileStore();
    profiles.ensure({ uid: '100000961', username: 'star' });
    const summary = (extra = {}) => ({ void: false, rated: false, endedAt: 0, mvp: '100000961', players: [{ uid: '100000961', isBot: false, xp: 10, coins: 5, placement: 1 }], ...extra });
    profiles.applyMatchSummary(summary());
    profiles.applyMatchSummary(summary({ mvp: null }));
    profiles.applyMatchSummary(summary({ custom: true }));
    const s1 = PASS_SEASONS[0];
    profiles.setPass('100000961', { season: 's1', xp: 730 });
    const during = await profiles.publicProfile('100000961', s1.startsAt + 1);
    assert.deepEqual([during.mvps, during.wins, during.matchesPlayed], [1, 2, 2]);
    assert.deepEqual(during.pass, { season: 1, tier: 7 });
    assert.equal((await profiles.publicProfile('100000961', s1.endsAt + 1)).pass, null, 'last season is not shown');
  });
});
