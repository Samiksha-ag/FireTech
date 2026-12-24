import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { SKILL_CARD, countedMatches, skillCard } from '@firetech/shared/constants';
import { SERVER_EVENTS as S } from '@firetech/shared/events';
import { SkillCardService } from '../../src/services/skillCardService.js';
import { ratedRowsFrom } from '../../src/services/persistence.js';
import { FakeClock } from '../../src/lib/clock.js';
import { silentLogger } from '../../src/lib/logger.js';

const HOUR = 3_600_000;
const row = (matchId, endedAt, opponents, extra = {}) => ({ matchId, arena: 'dsa', endedAt, placement: 3, opponents, answered: 10, correct: 7, ...extra });

describe('the anti-collusion guard', () => {
  test('the same opponent counts five times a day; the sixth match with them does not', () => {
    const rows = Array.from({ length: 7 }, (_, i) => row(`m${i}`, i * HOUR, ['friend', `stranger${i}`]));
    const counted = countedMatches(rows);
    assert.deepEqual([...counted].sort(), ['m0', 'm1', 'm2', 'm3', 'm4']);
  });

  test('a day later they count again; and order of the input does not matter', () => {
    const rows = [...Array.from({ length: 6 }, (_, i) => row(`m${i}`, i * HOUR, ['friend'])), row('later', 30 * HOUR, ['friend'])].reverse();
    const counted = countedMatches(rows);
    assert.equal(counted.has('m5'), false);
    assert.equal(counted.has('later'), true, 'the earlier matches are more than 24 hours old by then');
  });

  test('uncounted matches still count as meetings, so a farmed run cannot reset itself', () => {
    const rows = Array.from({ length: 12 }, (_, i) => row(`m${i}`, i * 2 * HOUR + 1, ['friend']));
    // m0..m4 count; m5..m11 each have ≥5 meetings in the 24 h before.
    assert.equal(countedMatches(rows).size, 5);
  });
});

describe('the card', () => {
  test('per arena: counted matches, wins, top 3 and accuracy; enough matches to show', () => {
    const rows = [
      ...Array.from({ length: 5 }, (_, i) => row(`d${i}`, i * HOUR, [`o${i}`], { placement: i === 0 ? 1 : 4, answered: 10, correct: 8 })),
      row('w1', 10 * HOUR, ['o1'], { arena: 'web', placement: 2, answered: 4, correct: 1 }),
    ];
    const card = skillCard(rows, 1650);
    assert.equal(typeof card.rank, 'string');
    assert.deepEqual([card.rated, card.counted, card.notCounted, card.opponents], [6, 6, 0, 5]);
    assert.deepEqual(card.arenas[0], { arena: 'dsa', matches: 5, wins: 1, top3: 1, answered: 50, accuracy: 80, enough: true });
    assert.deepEqual(card.arenas[1], { arena: 'web', matches: 1, wins: 0, top3: 1, answered: 4, accuracy: 25, enough: false });
    assert.equal(SKILL_CARD.MIN_ARENA_MATCHES, 5);
  });

  test('saved matches become rows: humans as opponents, revive answers left out', () => {
    const [r] = ratedRowsFrom(
      [
        {
          _id: 'm1',
          arena: 'dsa',
          endedAt: 5,
          players: [
            { uid: 'me', isBot: false, placement: 2 },
            { uid: 'you', isBot: false, placement: 1 },
            { uid: 'bot-1', isBot: true, placement: 3 },
          ],
          rounds: [
            { answers: [{ uid: 'me', correct: true }, { uid: 'you', correct: false }] },
            { answers: [{ uid: 'me', correct: false }] },
            { answers: [{ uid: 'me', correct: true, revive: true }] },
          ],
        },
      ],
      'me',
    );
    assert.deepEqual(r, { matchId: 'm1', arena: 'dsa', endedAt: 5, placement: 2, opponents: ['you'], answered: 2, correct: 1 });
  });
});

function setup() {
  const clock = new FakeClock(1_000_000);
  const profiles = new Map([['me', { uid: 'me', username: 'Ana', characterId: 'c1', level: 7, rating: 1300, college: 'nitk.ac.in', card: null }]]);
  const sent = [];
  let reads = 0;
  let ids = 0;
  const store = {
    cardOwner: async (uid) => (profiles.has(uid) ? structuredClone(profiles.get(uid)) : null),
    setCard: async (uid, card) => void (profiles.get(uid).card = card),
    uidForCard: async (id) => [...profiles.values()].find((p) => p.card?.id === id)?.uid ?? null,
    collegeNames: async () => new Map([['nitk.ac.in', 'NITK Surathkal']]),
    view: (uid) => ({ uid, card: profiles.get(uid).card }),
  };
  const service = new SkillCardService({
    profiles: store,
    persistence: {
      ratedHistory: async () => {
        reads += 1;
        return [row('m1', 1, ['x'])];
      },
    },
    out: { toUser: (uid, type, payload) => sent.push({ uid, type, payload }) },
    clock,
    log: silentLogger,
    newId: () => `card-id-000${++ids}`.slice(-12),
  });
  return { service, clock, profiles, sent, reads: () => reads };
}

describe('SkillCardService', () => {
  test('private until made public; private again kills the link; public again is a new link', async () => {
    const { service, profiles, sent } = setup();
    await service.mine('me');
    assert.deepEqual([sent.at(-1).type, sent.at(-1).payload.card, sent.at(-1).payload.stats.rated], [S.SKILL_CARD, null, 1]);

    await service.setPublic('me', { public: true });
    const first = profiles.get('me').card.id;
    assert.match(first, SKILL_CARD.ID_PATTERN);
    assert.ok(sent.some((m) => m.type === S.PROFILE_UPDATE));
    const card = await service.publicCard(first);
    assert.deepEqual([card.username, card.collegeName, card.stats.counted], ['Ana', 'NITK Surathkal', 1]);
    assert.equal(card.uid, undefined, 'the uid never shows');

    await service.setPublic('me', { public: false });
    assert.equal(await service.publicCard(first), null);
    await service.setPublic('me', { public: true });
    assert.notEqual(profiles.get('me').card.id, first);
    assert.equal(await service.publicCard(first), null, 'an old link stays dead');
    assert.equal(await service.publicCard('../../etc'), null);
  });

  test('stats are cached for a while, and computed again once the rating moves', async () => {
    const { service, clock, profiles, reads } = setup();
    await service.mine('me');
    await service.mine('me');
    assert.equal(reads(), 1);
    profiles.get('me').rating = 1320;
    await service.mine('me');
    assert.equal(reads(), 2);
    clock.advance(SKILL_CARD.CACHE_MS);
    await service.mine('me');
    assert.equal(reads(), 3);
  });
});
