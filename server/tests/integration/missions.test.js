import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { LOGIN_REWARDS } from '@firetech/shared/constants';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { startHarness } from './harness.js';

let h;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.stop();
});

describe('missions over the socket', () => {
  test('missions arrive on connect; the login reward is claimed once; bad claims are refused', async () => {
    const a = await h.player('100000951', 'daily_a');
    const first = await a.inbox.waitFor(S.MISSIONS);
    assert.equal(first.missions.length, 3);
    assert.deepEqual(first.login, { streak: 1, claimedToday: false, coins: LOGIN_REWARDS[0], rewards: [...LOGIN_REWARDS] });

    a.socket.emit(C.REWARD_CLAIM, { kind: 'login' });
    assert.deepEqual(await a.inbox.waitFor(S.REWARD_CLAIMED), { kind: 'login', id: null, coins: LOGIN_REWARDS[0] });
    assert.equal((await a.inbox.waitFor(S.PROFILE_UPDATE, (v) => v.coins > 0)).coins, LOGIN_REWARDS[0]);
    assert.equal((await a.inbox.waitFor(S.MISSIONS, (v) => v.login.claimedToday)).login.streak, 1);
    a.socket.emit(C.REWARD_CLAIM, { kind: 'login' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'NOTHING_TO_CLAIM');

    a.socket.emit(C.REWARD_CLAIM, { kind: 'mission', id: first.missions[0].id });
    assert.equal((await a.inbox.waitFor(S.ERROR, (e) => e.code === 'MISSION_NOT_DONE')).code, 'MISSION_NOT_DONE');
    a.socket.emit(C.REWARD_CLAIM, { kind: 'jackpot' });
    assert.equal((await a.inbox.waitFor(S.ERROR, (e) => e.code === 'INVALID_PAYLOAD')).code, 'INVALID_PAYLOAD');
  });
});
