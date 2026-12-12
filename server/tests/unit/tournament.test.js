import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSeedOrder, buildKnockout } from '../../src/tournaments/bracket.js';
import { TournamentRunner } from '../../src/tournaments/TournamentRunner.js';
import { InMemoryJobStore, sweep } from '../../src/tournaments/scheduler.js';

const entrants = (n) => Array.from({ length: n }, (_, i) => ({ id: `e${i + 1}`, rating: 2000 - i * 10 }));

test('seed order for 16 matches the standard bracket', () => {
  assert.deepEqual(buildSeedOrder(16), [1, 16, 8, 9, 4, 13, 5, 12, 2, 15, 7, 10, 3, 14, 6, 11]);
});

test('a 12-entrant knockout gives its 4 byes to the top 4 seeds', () => {
  const bracket = buildKnockout(entrants(12));
  assert.equal(bracket.size, 16);
  const byes = bracket.rounds[0].pairings.filter((p) => p.bye);
  assert.equal(byes.length, 4);
  assert.deepEqual(byes.map((p) => p.winner).sort(), ['e1', 'e2', 'e3', 'e4']);
});

test('a round transition runs exactly once even when the sweeper fires twice', () => {
  const runner = new TournamentRunner({ id: 't1', bracket: buildKnockout(entrants(4)), interRoundGapMs: 60_000 });
  const store = new InMemoryJobStore();

  assert.equal(runner.startRound(0, 0).length, 2);
  runner.recordResult('r0p0', 'e1', 1000);
  const [scheduled] = runner.recordResult('r0p1', 'e2', 2000);
  assert.equal(scheduled.type, 'tournament:schedule');
  store.upsert(scheduled.payload.job);
  store.upsert(scheduled.payload.job); // scheduling twice is harmless

  const handle = (job, now) => runner.handleJob(job, now);
  const job = scheduled.payload.job;
  // A crash between running a job and marking it done means it runs again.
  assert.equal(handle(job, job.dueAt).length, 1);
  assert.deepEqual(handle(job, job.dueAt), []);

  // And the sweeper itself never re-runs a job it has completed.
  const firstSweep = sweep({ store, now: job.dueAt, handle });
  assert.equal(firstSweep.length, 1);
  assert.deepEqual(firstSweep[0].events, [], 'already started, so the guarded handler does nothing');
  assert.deepEqual(sweep({ store, now: job.dueAt + 10_000, handle }), []);
});

test('a 6-entrant tournament runs through byes to a single champion', () => {
  const runner = new TournamentRunner({ id: 't2', bracket: buildKnockout(entrants(6)), interRoundGapMs: 0 });
  let now = 0;
  let round = 0;
  runner.startRound(round, now);
  while (runner.status !== 'COMPLETE') {
    const open = runner.bracket.rounds[round].pairings.filter((p) => !p.winner);
    let events = [];
    for (const p of open) events = runner.recordResult(p.id, p.a, ++now); // higher seed always wins
    const schedule = events.find((e) => e.type === 'tournament:schedule');
    if (schedule) {
      round = schedule.payload.job.roundIndex;
      runner.handleJob(schedule.payload.job, ++now);
    }
  }
  assert.equal(runner.championId, 'e1');
  assert.deepEqual(runner.recordResult('r0p1', 'e8', now), [], 'late results are ignored');
});
