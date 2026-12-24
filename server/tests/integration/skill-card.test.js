import { test, beforeEach, afterEach } from 'node:test';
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

/** A rated match the player already played, as the server saved it. */
const rated = (i, uid, { arena = 'dsa', placement = 2, bots = false, opponent = `10000089${i % 10}` } = {}) => ({
  matchId: `rated-${i}`,
  mode: 'solo',
  arena,
  ranked: true,
  rated: !bots,
  void: false,
  endedAt: 1_000 + i * 60 * 60_000,
  players: [
    { uid, isBot: false, placement },
    { uid: opponent, isBot: false, placement: placement === 1 ? 2 : 1 },
  ],
  rounds: [{ answers: [{ uid, correct: true }, { uid: opponent, correct: false }] }, { answers: [{ uid, correct: i % 2 === 0 }] }],
});

test('make the card public, open its link without signing in, then take it down', async () => {
  const uid = '100000801';
  for (let i = 0; i < 6; i++) h.persistence.summaries.push(rated(i, uid, { placement: i === 0 ? 1 : 2 }));
  h.persistence.summaries.push(rated(9, uid, { bots: true })); // bots: never on the card
  const p = await h.player(uid, 'Prover');

  p.socket.emit(C.SKILL_CARD_GET, {});
  const preview = await p.inbox.waitFor(S.SKILL_CARD);
  assert.equal(preview.card, null, 'private until you say so');
  assert.deepEqual([preview.stats.rated, preview.stats.counted, preview.stats.opponents], [6, 6, 6]);
  assert.deepEqual(preview.stats.arenas[0], { arena: 'dsa', matches: 6, wins: 1, top3: 6, answered: 12, accuracy: 75, enough: true });

  p.socket.emit(C.SKILL_CARD_SET, { public: true });
  const profile = await p.inbox.waitFor(S.PROFILE_UPDATE, (v) => v.card);
  const { card } = await p.inbox.waitFor(S.SKILL_CARD, (x) => x.card);
  assert.equal(card.id, profile.card.id);

  const res = await fetch(`${h.url}/api/v1/card/${card.id}`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store', 'a card made private must not linger in a cache');
  const body = await res.json();
  assert.deepEqual([body.card.username, body.card.stats.counted, body.card.uid], ['Prover', 6, undefined]);
  assert.equal(JSON.stringify(body).includes(uid), false, 'the uid never appears on a public card');

  p.socket.emit(C.SKILL_CARD_SET, { public: false });
  await p.inbox.waitFor(S.SKILL_CARD, (x) => x.card === null);
  assert.equal((await fetch(`${h.url}/api/v1/card/${card.id}`)).status, 404);
  assert.equal((await fetch(`${h.url}/api/v1/card/not-a-card`)).status, 404);
});
