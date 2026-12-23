import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { SHOWDOWN } from '@firetech/shared/constants';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { startHarness } from './harness.js';

let h;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.stop();
});

const START = SHOWDOWN.START_UTC_MINUTES * 60_000; // the harness clock is on 1970-01-01
const DAY = '1970-01-01';
const jumpTo = (t) => h.clock.advance(t - h.clock.now());

async function joined(uid, name) {
  const p = await h.player(uid, name);
  await p.inbox.waitFor(S.SHOWDOWN_STATUS);
  p.socket.emit(C.SHOWDOWN_JOIN, {});
  await p.inbox.waitFor(S.SHOWDOWN_ENTRY, (e) => e.joined);
  return p;
}

test('before joining opens, the Showdown says so', async () => {
  const p = await h.player('100000301', 'Early');
  const status = await p.inbox.waitFor(S.SHOWDOWN_STATUS);
  assert.deepEqual([status.day, status.phase], [DAY, 'upcoming']);
  assert.equal(status.startsInMs, START - h.clock.now());
  p.socket.emit(C.SHOWDOWN_JOIN, {});
  assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'SHOWDOWN_NOT_OPEN');
});

test('every lobby starts at once on the same questions: casual, Mixed Tech, with the XP bonus', async () => {
  jumpTo(START - SHOWDOWN.JOIN_OPENS_MS + 1);
  const players = [];
  for (let i = 0; i < 9; i++) players.push(await joined(`10000031${i}`, `Player${i}`));
  jumpTo(START);
  h.app.showdown.tick();
  const found = await Promise.all(players.map((p) => p.inbox.waitFor(S.MATCH_FOUND)));
  for (const f of found) {
    assert.deepEqual([f.showdown?.day, f.arena, f.ranked, f.difficulty], [DAY, SHOWDOWN.ARENA, false, SHOWDOWN.TIER]);
    assert.equal(f.players.length, SHOWDOWN.LOBBY_SIZE, 'bots fill the empty seats');
  }
  const matchIds = [...new Set(found.map((f) => f.matchId))];
  assert.equal(matchIds.length, 2, '9 players: two lobbies');
  await h.app.service.flush();
  const [a, b] = matchIds.map((id) => h.persistence.snapshots.get(id));
  const questions = (snap) => snap.plan.rounds.map((r) => Object.values(r.assignments)[0].questionId);
  assert.deepEqual(questions(a), questions(b));
  assert.deepEqual([a.showdown, a.inMatchWindow, a.ranked], [DAY, true, false]);
  for (const q of Object.values(a.plan.questions)) assert.ok(q.language == null, 'no code in a language someone did not pick');
  const status = await players[0].inbox.waitFor(S.SHOWDOWN_STATUS, (s) => s.phase === 'live');
  assert.equal(status.players, 9);
});

test('a finished lobby goes on the daily board and starts a streak', async () => {
  jumpTo(START - 60_000);
  const p = await joined('100000321', 'Solo');
  const q = await joined('100000322', 'Duo');
  jumpTo(START);
  h.app.showdown.tick();
  const [found] = await Promise.all([p, q].map((x) => x.inbox.waitFor(S.MATCH_FOUND)));
  for (const x of [p, q]) x.socket.emit(C.MATCH_READY, { matchId: found.matchId });
  await Promise.all([p, q].map((x) => x.inbox.waitFor(S.MATCH_COUNTDOWN)));
  q.socket.emit(C.SHOWDOWN_LEAVE, {});
  assert.equal((await q.inbox.waitFor(S.ERROR)).code, 'SHOWDOWN_STARTED');
  for (let i = 0; i < 4000 && h.app.service.matchIdFor(p.uid); i++) h.tick(500); // nobody answers: the match plays itself out
  assert.equal(h.app.service.matchIdFor(p.uid), null);

  const profile = await p.inbox.waitFor(S.PROFILE_UPDATE, (v) => v.showdown);
  assert.deepEqual(profile.showdown, { day: DAY, count: 1, best: 1, shield: true });
  await h.app.service.flush();
  const summary = h.persistence.summaries.find((s) => s.matchId === found.matchId);
  assert.equal(summary.showdown, DAY);
  assert.deepEqual(summary.players.find((x) => x.uid === p.uid).showdownStreak, profile.showdown);

  h.app.showdown.tick();
  const status = await p.inbox.waitFor(S.SHOWDOWN_STATUS, (s) => s.board.total === 2);
  assert.deepEqual(status.board.entries.map((e) => e.username).sort(), ['Duo', 'Solo']);
  const entry = await p.inbox.waitFor(S.SHOWDOWN_ENTRY, (e) => e.result);
  assert.deepEqual([entry.result.day, entry.result.of], [DAY, 2]);
});
