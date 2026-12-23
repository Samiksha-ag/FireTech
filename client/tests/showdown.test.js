import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchReducer, initialState } from '../src/realtime/matchReducer.js';
import { countdownText, streakText, showdownLine } from '../src/features/showdown/showdownText.js';
import { SERVER_EVENTS as S } from '@firetech/shared/events';

const me = { uid: '100000001', username: 'ana' };
const board = { day: '2026-03-01', total: 0, entries: [] };

test('showdown:status turns durations into local times on receipt', () => {
  const s = matchReducer(initialState(me), {
    type: S.SHOWDOWN_STATUS,
    payload: { day: '2026-03-02', phase: 'open', startsInMs: 60_000, joinOpensInMs: 0, endsInMs: 960_000, players: 3, board },
    receivedAt: 5_000,
  });
  assert.deepEqual([s.showdown.startsAt, s.showdown.joinOpensAt, s.showdown.endsAt, s.showdown.players], [65_000, 5_000, 965_000, 3]);
  assert.equal(s.showdown.startsInMs, undefined);
  const e = matchReducer(s, { type: S.SHOWDOWN_ENTRY, payload: { day: '2026-03-02', joined: true, playing: false, missed: false, result: null }, receivedAt: 6_000 });
  assert.equal(e.showdownEntry.joined, true);
});

test('a Showdown lobby is remembered on the match', () => {
  const s = matchReducer(initialState(me), {
    type: S.MATCH_FOUND,
    payload: { matchId: 'm1', mode: 'solo', arena: 'mixed-tech', difficulty: 'learner', ranked: false, showdown: { day: '2026-03-02' }, players: [{ uid: me.uid, username: 'ana', isBot: false }] },
    receivedAt: 1,
  });
  assert.equal(s.match.showdown, '2026-03-02');
});

test('countdowns stay short', () => {
  assert.equal(countdownText(5 * 3600_000 + 12 * 60_000), '5h 12m');
  assert.equal(countdownText(9 * 60_000 + 5_000), '9m 05s');
  assert.equal(countdownText(41_200), '42s');
  assert.equal(countdownText(-5), '0s');
});

test('the card line follows the phase and your entry', () => {
  const status = (phase, extra = {}) => ({ day: '2026-03-02', phase, startsAt: 600_000, players: 4, board, ...extra });
  assert.match(showdownLine(status('upcoming'), null, 0), /^Starts in 10m 00s · joining opens 10 min before$/);
  assert.match(showdownLine(status('open'), { joined: false }, 540_000), /Joining is open · starts in 1m 00s · 4 players in/);
  assert.match(showdownLine(status('open'), { joined: true }, 540_000), /^You're in!/);
  assert.match(showdownLine(status('live'), { playing: true }, 0), /match is on/);
  assert.match(showdownLine(status('live'), { missed: true }, 0), /missed/);
  assert.match(showdownLine(status('live'), { result: { day: '2026-03-02', position: 2, of: 9 } }, 0), /#2 of 9/);
  assert.match(showdownLine(status('live', { players: 1 }), null, 0), /1 player ·/);
});

test('the streak line: going, protected, at risk, done, or ended', () => {
  const streak = { day: '2026-03-01', count: 4, best: 6, shield: true };
  assert.match(streakText(streak, '2026-03-02'), /4-day streak · 🛡/);
  assert.match(streakText(streak, '2026-03-03'), /play today or it ends/);
  assert.match(streakText(streak, '2026-03-01'), /done for today/);
  assert.match(streakText(streak, '2026-03-09'), /Streak ended · best 6/);
  assert.equal(streakText(null, '2026-03-09'), null);
});
