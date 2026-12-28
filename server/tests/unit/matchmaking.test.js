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

test('a lone player waits for the hard start, then bots fill the whole lobby', () => {
  const q = new MatchmakingQueue({ config: { TARGET_PLAYERS: 10 } });
  q.enqueue(solo('lonely', 0));
  assert.deepEqual(q.tryForm(44_999), []);
  const [formed] = q.tryForm(45_000);
  assert.equal(formed.bots, 9);
  const small = new MatchmakingQueue({ config: { FILL_LOBBY: false } });
  small.enqueue(solo('lonely', 0));
  assert.equal(small.tryForm(45_000)[0].bots, 3, 'without FILL_LOBBY: just up to the minimum');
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

const at = (uid, joinedAt, { tier = 0, language = null, rating = 1200 } = {}) =>
  createTicket({ id: uid, members: [{ uid, rating }], tier, language, joinedAt });
const ids = (formed) => formed.tickets.map((t) => t.id).sort();

test('a full lobby of one tier never waits for, or mixes with, other tiers', () => {
  const q = new MatchmakingQueue();
  for (let i = 0; i < 8; i++) q.enqueue(at(`a${i}`, 0, { tier: 2 }));
  q.enqueue(at('b', 0, { tier: 3 }));
  const [formed] = q.tryForm(0);
  assert.equal(formed.tickets.length, 8);
  assert.ok(formed.tickets.every((t) => t.tier === 2));
  assert.ok(q.hasPlayer('b'));
});

test('nearby tiers meet after a short wait; the match plays the lowest tier', () => {
  const q = new MatchmakingQueue({ config: { BACKFILL_AFTER_MS: 1_000 } });
  q.enqueue(at('low', 0, { tier: 1 }));
  q.enqueue(at('high', 0, { tier: 2 }));
  q.enqueue(at('far', 0, { tier: 4 }));
  assert.deepEqual(q.tryForm(7_999), [], 'same tier only, at first');
  const [formed, ...rest] = q.tryForm(8_000);
  assert.equal(rest.length, 0);
  assert.deepEqual(ids(formed), ['high', 'low']);
  assert.equal(formed.tier, 1, "the newer learner's tier");
  assert.ok(q.hasPlayer('far'), 'three tiers away is too far even later');
});

test('the tier reach holds across the whole group, and ranked reaches only one tier', () => {
  const q = new MatchmakingQueue({ config: { BACKFILL_AFTER_MS: 1_000 } });
  q.enqueue(at('t0', 0, { tier: 0 }));
  q.enqueue(at('t2', 0, { tier: 2 }));
  q.enqueue(at('t4', 0, { tier: 4 }));
  const formed = q.tryForm(16_000);
  assert.equal(formed.length, 1, 't0–t2 or t2–t4, never all three');
  assert.ok(formed[0].tickets.length === 2 && formed[0].tickets.some((t) => t.id === 't2'));

  const ranked = new MatchmakingQueue({ config: { BACKFILL_AFTER_MS: 1_000, TIER_REACH_MAX: 1 } });
  ranked.enqueue(at('r0', 0, { tier: 3 }));
  ranked.enqueue(at('r2', 0, { tier: 5 }));
  assert.deepEqual(ranked.tryForm(60_000).flatMap(ids).sort(), ['r0', 'r2'], 'each starts alone with bots instead');
  assert.equal(ranked.size, 0);
});

test('languages mix only after LANGUAGE_MIX_AFTER_MS, and then the match has no language', () => {
  const q = new MatchmakingQueue({ config: { BACKFILL_AFTER_MS: 1_000 } });
  q.enqueue(at('py', 0, { language: 'python' }));
  q.enqueue(at('java', 0, { language: 'java' }));
  assert.deepEqual(q.tryForm(9_999), []);
  const [formed] = q.tryForm(10_000);
  assert.deepEqual(ids(formed), ['java', 'py']);
  assert.equal(formed.language, null);
  assert.equal(formed.mixedLanguages, true);

  const same = new MatchmakingQueue({ config: { BACKFILL_AFTER_MS: 1_000 } });
  same.enqueue(at('p1', 0, { language: 'python' }));
  same.enqueue(at('p2', 0, { language: 'python' }));
  const [together] = same.tryForm(1_000);
  assert.equal(together.language, 'python');
  assert.equal(together.mixedLanguages, false);
});
