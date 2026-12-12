import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MatchmakingQueue } from '../../src/matchmaking/MatchmakingQueue.js';
import { createTicket, partyRating } from '../../src/matchmaking/Ticket.js';

const solo = (uid, joinedAt, rating = 1200, extra = {}) =>
  createTicket({ id: uid, members: [{ uid, rating, ...extra }], joinedAt });
const party = (id, size, joinedAt, rating = 1200) =>
  createTicket({ id, members: Array.from({ length: size }, (_, i) => ({ uid: `${id}-${i}`, rating })), joinedAt });

test('a party of 4 is never split and never squeezed into 3 slots', () => {
  const q = new MatchmakingQueue();
  q.enqueue(solo('s1', 0));
  q.enqueue(party('P', 4, 1));
  q.enqueue(solo('s2', 2));
  q.enqueue(party('Q', 4, 3));
  q.enqueue(solo('s3', 4));

  assert.deepEqual(q.tryForm(0), [], 'nobody has waited long enough for bots yet');

  const [first, ...rest] = q.tryForm(20_000);
  assert.equal(rest.length, 0);
  assert.deepEqual(first.tickets.map((t) => t.id).sort(), ['P', 's1', 's2', 's3']);
  assert.equal(first.bots, 1);
  assert.ok(q.hasPlayer('Q-0'), 'Q waits rather than being split');

  const [second] = q.tryForm(3 + 20_000);
  assert.deepEqual(second.tickets.map((t) => t.id), ['Q']);
  assert.equal(second.tickets[0].members.length, 4);
});

test('a full lobby forms immediately without bots', () => {
  const q = new MatchmakingQueue();
  for (let i = 0; i < 8; i++) q.enqueue(solo(`u${i}`, i, 1200 + i * 10));
  const [formed] = q.tryForm(10);
  assert.equal(formed.tickets.length, 8);
  assert.equal(formed.bots, 0);
  assert.equal(q.size, 0);
});

test('a lone player waits for the hard start, then gets bots up to the minimum', () => {
  const q = new MatchmakingQueue();
  q.enqueue(solo('lonely', 0));
  assert.deepEqual(q.tryForm(44_999), []);
  const [formed] = q.tryForm(45_000);
  assert.equal(formed.bots, 3);
});

test('the rating window widens while waiting and must accept both players', () => {
  const q = new MatchmakingQueue({ config: { BACKFILL_AFTER_MS: 0 } });
  q.enqueue(solo('low', 0, 1000));
  q.enqueue(solo('high', 0, 1300));
  assert.deepEqual(q.tryForm(1000), [], 'a 300 gap exceeds a 125 window');
  const [formed] = q.tryForm(8000); // window 100 + 25*8 = 300
  assert.deepEqual(formed.tickets.map((t) => t.id).sort(), ['high', 'low']);
});

test('block lists are hard: blocked players never share a match', () => {
  const q = new MatchmakingQueue();
  q.enqueue(solo('a', 0, 1200, { blocked: ['b'] }));
  q.enqueue(solo('b', 1));
  q.enqueue(solo('c', 2));
  const formed = q.tryForm(20_000);
  for (const group of formed) {
    const ids = group.tickets.map((t) => t.id);
    assert.ok(!(ids.includes('a') && ids.includes('b')));
  }
});

test('a player cannot be queued twice, and leaving removes the whole party', () => {
  const q = new MatchmakingQueue();
  q.enqueue(party('P', 2, 0));
  assert.throws(() => q.enqueue(solo('P-0', 1)), /already queued/);
  assert.equal(q.removePlayer('P-1'), true);
  assert.equal(q.hasPlayer('P-0'), false);
});

test('party rating sits above the average, toward the strongest member', () => {
  assert.equal(partyRating([1200, 1200, 1200, 1600]), 1300 + 0.25 * 300);
});
