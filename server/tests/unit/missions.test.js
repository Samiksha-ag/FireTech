import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { missionDay, msToNextDay, pickMissions, newDaily, addProgress, loginState, missionById, LOGIN_REWARDS, xpForLevel } from '@firetech/shared/constants';
import { MissionService } from '../../src/services/missionService.js';
import { ProfileStore } from '../../src/services/profileStore.js';

// 2026-12-27 10:00 IST
const NOON_IST = Date.parse('2026-12-27T04:30:00Z');

function setup({ now = NOON_IST, friends = [] } = {}) {
  const profiles = new ProfileStore();
  const sent = [];
  const out = { toUser: (uid, type, payload) => sent.push({ uid, type, payload }) };
  const clock = { t: now, now() { return this.t; } };
  const pair = new Set(friends.map(([a, b]) => [a, b].sort().join(':')));
  const missions = new MissionService({ profiles, friends: { areFriends: (a, b) => pair.has([a, b].sort().join(':')) }, out, clock, log: null });
  const join = (uid) => profiles.ensure({ uid, username: `p${uid}` });
  const last = (type, uid) => sent.filter((e) => e.type === type && e.uid === uid).at(-1)?.payload;
  return { profiles, missions, clock, sent, join, last };
}

describe('missions: the rules', () => {
  test('the day turns at midnight India time', () => {
    assert.equal(missionDay(Date.parse('2026-12-27T18:29:00Z')), '2026-12-27'); // 23:59 IST
    assert.equal(missionDay(Date.parse('2026-12-27T18:31:00Z')), '2026-12-28'); // 00:01 IST
    assert.equal(msToNextDay(Date.parse('2026-12-27T18:29:00Z')), 60_000);
  });

  test('three different kinds a day, the same for a player all day, ranked only from level 5', () => {
    const ids = pickMissions('100000001', '2026-12-27', 0);
    assert.equal(ids.length, 3);
    assert.equal(new Set(ids.map((id) => missionById(id).counts)).size, 3);
    assert.deepEqual(pickMissions('100000001', '2026-12-27', 0), ids);
    for (let d = 1; d <= 28; d++) assert.ok(!pickMissions('100000001', `2026-01-${String(d).padStart(2, '0')}`, 0).includes('ranked-1'));
  });

  test('progress adds up to the goal and counts distinct arenas', () => {
    let daily = { ...newDaily('1', '2026-12-27', 0), ids: ['play-3', 'arenas-2', 'correct-15'] };
    daily = addProgress(daily, { match: 1, correct: 9 }, 'dsa');
    daily = addProgress(daily, { match: 1, correct: 9 }, 'dsa');
    assert.deepEqual(daily.progress, { 'play-3': 2, 'arenas-2': 1, 'correct-15': 15 });
    daily = addProgress(daily, { match: 1 }, 'ai');
    daily = addProgress(daily, { match: 1 }, 'ai');
    assert.deepEqual(daily.progress, { 'play-3': 3, 'arenas-2': 2, 'correct-15': 15 });
  });

  test('the login calendar: day 1 to 7, then round again; a missed day starts over', () => {
    assert.deepEqual(loginState(null, '2026-12-27'), { streak: 1, claimedToday: false, coins: LOGIN_REWARDS[0] });
    assert.equal(loginState({ last: '2026-12-26', streak: 3 }, '2026-12-27').streak, 4);
    assert.equal(loginState({ last: '2026-12-26', streak: 7 }, '2026-12-27').streak, 1);
    assert.equal(loginState({ last: '2026-12-25', streak: 5 }, '2026-12-27').streak, 1);
    assert.deepEqual(loginState({ last: '2026-12-27', streak: 4 }, '2026-12-27'), { streak: 4, claimedToday: true, coins: LOGIN_REWARDS[3] });
  });
});

describe('missions: the service', () => {
  test('a match moves missions; claims pay once; the bonus needs all three', async () => {
    const { profiles, missions, join, last } = setup({ friends: [['1', '2']] });
    join('1');
    join('2');
    missions.connected('1');
    const p = profiles.get('1');
    profiles.setDaily('1', { ...p.daily, ids: ['play-3', 'win-1', 'friend-1'] });

    assert.equal(await missions.claim('1', { kind: 'mission', id: 'win-1' }), 'MISSION_NOT_DONE');
    missions.matchFinished({ void: false, mode: 'duo', arena: 'dsa', ranked: false, players: [
      { uid: '1', isBot: false, team: 't1', placement: 1, correct: 6 },
      { uid: '2', isBot: false, team: 't1', placement: 1, correct: 4 },
      { uid: 'bot', isBot: true, team: 't2', placement: 2, correct: 3 },
    ] });
    const view = last('missions', '1');
    assert.deepEqual(view.missions.map((m) => m.progress), [1, 1, 1]);

    assert.equal(await missions.claim('1', { kind: 'mission', id: 'win-1' }), null);
    assert.equal(profiles.get('1').coins, 100);
    assert.equal(await missions.claim('1', { kind: 'mission', id: 'win-1' }), 'NOTHING_TO_CLAIM', 'never twice');
    assert.equal(await missions.claim('1', { kind: 'mission', id: 'play-5' }), 'NOTHING_TO_CLAIM', 'not one of today\'s');
    assert.equal(await missions.claim('1', { kind: 'bonus' }), 'NOTHING_TO_CLAIM');
    assert.equal(await missions.claim('1', { kind: 'mission', id: 'friend-1' }), null);

    for (let i = 0; i < 2; i++) missions.matchFinished({ void: false, mode: 'solo', arena: 'ai', players: [{ uid: '1', isBot: false, placement: 4, correct: 2 }] });
    assert.equal(await missions.claim('1', { kind: 'mission', id: 'play-3' }), null);
    assert.equal(last('missions', '1').bonus.ready, true);
    assert.equal(await missions.claim('1', { kind: 'bonus' }), null);
    assert.equal(profiles.get('1').coins, 100 + 90 + 60 + 150);
    assert.equal(last('missions', '1').bonus.claimed, true);
  });

  test('the login reward once a day; tomorrow is day 2; a new day brings new missions', async () => {
    const { profiles, missions, clock, join, last } = setup();
    join('7');
    profiles.applyMatchSummary({ void: false, rated: false, players: [{ uid: '7', isBot: false, xp: xpForLevel(6), coins: 0, placement: 2 }] });
    assert.equal(await missions.claim('7', { kind: 'login' }), null);
    assert.equal(profiles.get('7').coins, LOGIN_REWARDS[0]);
    assert.equal(await missions.claim('7', { kind: 'login' }), 'NOTHING_TO_CLAIM');
    const today = profiles.get('7').daily.day;

    clock.t += 86_400_000;
    missions.get('7');
    const view = last('missions', '7');
    assert.notEqual(view.day, today);
    assert.equal(view.login.streak, 2);
    assert.equal(view.login.claimedToday, false);
    assert.equal(await missions.claim('7', { kind: 'login' }), null);
    assert.equal(profiles.get('7').coins, LOGIN_REWARDS[0] + LOGIN_REWARDS[1]);
  });

  test('leavers and void matches move nothing; practice counts', () => {
    const { profiles, missions, join } = setup();
    join('3');
    missions.connected('3');
    profiles.setDaily('3', { ...profiles.get('3').daily, ids: ['play-3', 'practice-1', 'win-1'] });
    missions.matchFinished({ void: true, mode: 'solo', arena: 'dsa', players: [{ uid: '3', isBot: false, placement: 1, correct: 5 }] });
    missions.matchFinished({ void: false, mode: 'solo', arena: 'dsa', players: [{ uid: '3', isBot: false, placement: 1, correct: 5, left: true }] });
    missions.practiceFinished('3');
    assert.deepEqual(profiles.get('3').daily.progress, { 'practice-1': 1 });
  });
});
