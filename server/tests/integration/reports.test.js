import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { startHarness } from './harness.js';

let h;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.stop();
});

const summary = () => h.app.reports.repo.summary(10);

describe('player reports', () => {
  test('a report is stored once per reason, with the name the reporter saw', async () => {
    const a = await h.player('100000401', 'asha');
    const b = await h.player('100000402', 'bad_name');
    const c = await h.player('100000403', 'chirag');

    a.socket.emit(C.PLAYER_REPORT, { uid: b.uid, reason: 'offensive-name', matchId: 'm-1' });
    assert.deepEqual(await a.inbox.waitFor(S.REPORT_RECEIVED), { uid: b.uid });
    a.socket.emit(C.PLAYER_REPORT, { uid: b.uid, reason: 'offensive-name' }); // a repeat changes nothing
    await a.inbox.waitFor(S.REPORT_RECEIVED);
    c.socket.emit(C.PLAYER_REPORT, { uid: b.uid, reason: 'cheating' });
    await c.inbox.waitFor(S.REPORT_RECEIVED);

    const [row, ...rest] = await summary();
    assert.equal(rest.length, 0);
    assert.equal(row.target, b.uid);
    assert.equal(row.username, 'bad_name');
    assert.equal(row.reporters, 2);
    assert.deepEqual(row.reasons, { 'offensive-name': 1, cheating: 1 });
    assert.deepEqual(row.matchIds, ['m-1']);
  });

  test('yourself, unknown players and unknown reasons are refused', async () => {
    const a = await h.player('100000404', 'dia');
    a.socket.emit(C.PLAYER_REPORT, { uid: a.uid, reason: 'cheating' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'REPORT_SELF');
    a.socket.emit(C.PLAYER_REPORT, { uid: '999999999', reason: 'cheating' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'PLAYER_NOT_FOUND');
    a.socket.emit(C.PLAYER_REPORT, { uid: '100000405', reason: 'ugly-hat' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'INVALID_PAYLOAD');
    assert.deepEqual(await summary(), []);
  });

  test('a reporter gets 10 reports, then 10 a day, even after reconnecting', async () => {
    const targets = [];
    for (let i = 0; i < 11; i++) targets.push(await h.player(`1000005${String(i).padStart(2, '0')}`, `target_${i}`));
    let a = await h.player('100000406', 'eshan');
    for (let i = 0; i < 10; i++) {
      a.socket.emit(C.PLAYER_REPORT, { uid: targets[i].uid, reason: 'other' });
      await a.inbox.waitFor(S.REPORT_RECEIVED);
    }
    a.socket.disconnect();
    a = await h.player('100000406', 'eshan');
    a.socket.emit(C.PLAYER_REPORT, { uid: targets[10].uid, reason: 'other' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'RATE_LIMITED');
    h.clock.advance(9_000_000); // 2.5 h: one report back
    a.socket.emit(C.PLAYER_REPORT, { uid: targets[10].uid, reason: 'other' });
    await a.inbox.waitFor(S.REPORT_RECEIVED);
    assert.equal((await h.app.reports.repo.summary(50)).length, 11);
  });
});
