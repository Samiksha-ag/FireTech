import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { COLLEGE_WAR } from '@firetech/shared/constants';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { startHarness } from './harness.js';

let h;
beforeEach(async () => {
  h = await startHarness();
  h.clock.advance(Date.UTC(2026, 11, 23) - h.clock.now()); // the harness clock starts in 1970; this is a Wednesday
});
afterEach(async () => {
  await h.stop();
});

const START = Date.UTC(2026, 11, 27) + COLLEGE_WAR.START_UTC_MINUTES * 60_000; // Sunday
const jumpTo = (t) => h.clock.advance(t - h.clock.now());
const settle = () => new Promise((r) => setTimeout(r, 15));

/** A connected player verified at `college`, with the ranked matches that make them count. */
async function student(uid, name, college, ranked = 20) {
  const p = await h.player(uid, name);
  await p.inbox.waitFor(S.WAR_STATUS);
  await h.profiles.setCampus(uid, { college, emailHash: `hash-${uid}`, graduationYear: 2028, verifiedAt: h.clock.now() });
  for (let i = 0; i < ranked; i++) {
    h.profiles.applyMatchSummary({ rated: true, endedAt: h.clock.now(), players: [{ uid, isBot: false, xp: 0, coins: 0, placement: 2, ratingBefore: 1200, ratingAfter: 1200 }] });
  }
  return p;
}

test('before joining opens, and without 20 ranked matches, the war says no', async () => {
  const p = await student('100000701', 'Early', 'nitk.ac.in', 3);
  const entry = await p.inbox.waitFor(S.WAR_ENTRY);
  assert.deepEqual([entry.day, entry.joined, entry.state], ['2026-12-27', false, null]);
  p.socket.emit(C.WAR_JOIN, {});
  assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'WAR_NOT_OPEN');
  jumpTo(START - 60_000);
  p.socket.emit(C.WAR_JOIN, {});
  assert.equal((await p.inbox.waitFor(S.ERROR, (e) => e.code !== 'WAR_NOT_OPEN')).code, 'WAR_NOT_COUNTED');
});

test('two colleges of five: a 5v5 match with no bots, and the winner on the season standings', async () => {
  const a = [];
  const b = [];
  for (let i = 0; i < 5; i++) a.push(await student(`10000071${i}`, `Alpha${i}`, 'alpha.ac.in'));
  for (let i = 0; i < 5; i++) b.push(await student(`10000072${i}`, `Beta${i}`, 'beta.edu.in'));
  const everyone = [...a, ...b];
  jumpTo(START - COLLEGE_WAR.JOIN_OPENS_MS + 1);
  for (const p of everyone) p.socket.emit(C.WAR_JOIN, {});
  await Promise.all(everyone.map((p) => p.inbox.waitFor(S.WAR_ENTRY, (e) => e.joined)));
  h.app.war.tick(); // the earlier joiners hear how many of their college joined after them
  await settle();
  for (const p of everyone) assert.equal(p.inbox.all.filter((e) => e.type === S.WAR_ENTRY).at(-1).payload.collegeJoined, 5);
  const open = await a[0].inbox.waitFor(S.WAR_STATUS, (s) => s.players === 10);
  assert.deepEqual([open.phase, open.colleges, open.teamSize], ['open', 2, 5]);

  jumpTo(START);
  h.app.war.tick();
  const found = await Promise.all(everyone.map((p) => p.inbox.waitFor(S.MATCH_FOUND)));
  const f = found[0];
  assert.equal(new Set(found.map((x) => x.matchId)).size, 1, 'one match');
  assert.deepEqual([f.mode, f.arena, f.ranked, f.players.length], ['war', COLLEGE_WAR.ARENA, false, 10]);
  assert.ok(f.players.every((p) => !p.isBot), 'no bots in a war');
  assert.deepEqual(Object.values(f.war.colleges).sort(), ['alpha.ac.in', 'beta.edu.in']);
  const teamOf = new Map(f.players.map((p) => [p.uid, p.team]));
  assert.equal(new Set(a.map((p) => teamOf.get(p.uid))).size, 1, 'a college plays as one team');
  assert.equal(f.war.colleges[teamOf.get(a[0].uid)], 'alpha.ac.in');
  const entry = await a[0].inbox.waitFor(S.WAR_ENTRY, (e) => e.state === 'playing');
  assert.equal(entry.opponent, 'beta.edu.in');

  // Alpha answers every question right; Beta stays silent.
  for (const p of a) {
    p.socket.on(S.ROUND_START, (r) => p.socket.emit(C.ANSWER_SUBMIT, { matchId: f.matchId, roundIndex: r.roundIndex, optionId: h.oracle.optionsFor(r.question).correct }));
  }
  for (const p of everyone) p.socket.emit(C.MATCH_READY, { matchId: f.matchId });
  await Promise.all(everyone.map((p) => p.inbox.waitFor(S.MATCH_COUNTDOWN)));
  for (let i = 0; i < 1500 && h.app.service.matchIdFor(a[0].uid); i++) {
    h.tick(1000);
    await settle();
  }
  assert.equal(h.app.service.matchIdFor(a[0].uid), null, 'the match finished');

  await h.app.service.flush();
  const summary = h.persistence.summaries.find((s) => s.matchId === f.matchId);
  assert.deepEqual([summary.war.day, summary.war.season, summary.inMatchWindow ?? true], ['2026-12-27', '2026-Q4', true]);
  assert.deepEqual(await h.persistence.warResults('2026-Q4'), [
    { matchId: f.matchId, day: '2026-12-27', college: f.war.colleges['team-1'], won: f.war.colleges['team-1'] === 'alpha.ac.in' },
    { matchId: f.matchId, day: '2026-12-27', college: f.war.colleges['team-2'], won: f.war.colleges['team-2'] === 'alpha.ac.in' },
  ]);

  h.app.war.tick();
  const won = await a[0].inbox.waitFor(S.WAR_ENTRY, (e) => e.state === 'done');
  assert.deepEqual([won.won, won.opponent], [true, 'beta.edu.in']);
  assert.equal((await b[0].inbox.waitFor(S.WAR_ENTRY, (e) => e.state === 'done')).won, false);
  const status = await a[0].inbox.waitFor(S.WAR_STATUS, (s) => s.standings.length === 2);
  assert.deepEqual(
    status.standings.map((r) => [r.position, r.college, r.wins, r.losses]),
    [
      [1, 'alpha.ac.in', 1, 0],
      [2, 'beta.edu.in', 0, 1],
    ],
  );
});
