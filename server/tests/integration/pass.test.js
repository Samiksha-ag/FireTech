import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { PASS_SEASONS } from '@firetech/shared/constants';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { startHarness } from './harness.js';

const S1 = PASS_SEASONS[0];
let h;
beforeEach(async () => {
  h = await startHarness({ startAt: S1.startsAt + 86_400_000 });
});
afterEach(async () => {
  await h.stop();
});

const errorOf = async (p) => (await p.inbox.waitFor(S.ERROR)).code;

describe('Tech Pass over the socket', () => {
  test('the pass arrives on connect; tiers are claimed with pass:claim; pass items are never sold', async () => {
    const a = await h.player('100000951', 'pass_a');
    const first = await a.inbox.waitFor(S.PASS);
    assert.deepEqual([first.season.id, first.xp, first.tier, first.claimed], ['s1', 0, 0, []]);

    a.socket.emit(C.PASS_CLAIM, { tier: 1 });
    assert.equal(await errorOf(a), 'PASS_TIER_LOCKED');
    a.socket.emit(C.PASS_CLAIM, { tier: 31 });
    assert.equal(await errorOf(a), 'INVALID_PAYLOAD');

    h.app.pass.matchFinished({ void: false, players: [{ uid: a.uid, isBot: false, placement: 1, correct: 20 }, { uid: 'bot-1', isBot: true, placement: 2, correct: 5 }] });
    h.app.pass.matchFinished({ void: false, players: [{ uid: a.uid, isBot: false, placement: 1, correct: 20 }] });
    await a.inbox.waitFor(S.PASS, (v) => v.tier === 1);

    a.socket.emit(C.PASS_CLAIM, { tier: null });
    const paid = await a.inbox.waitFor(S.REWARD_CLAIMED);
    assert.deepEqual(paid, { kind: 'pass', id: 'all', coins: S1.rewards[0].coins, items: [] });
    await a.inbox.waitFor(S.PASS, (v) => v.claimed.includes(1));

    a.socket.emit(C.STORE_BUY, { itemId: S1.rewards[4].item });
    assert.equal(await errorOf(a), 'PASS_ITEM');
  });
});
