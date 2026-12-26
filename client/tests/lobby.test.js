import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { stageSlots, setupSummary } from '../src/features/home/lobbyText.js';

const me = { uid: '100000001', username: 'ana' };
const member = (uid, extra = {}) => ({ uid, username: `p${uid}`, characterId: 'pixel', level: 4, ...extra });

describe('lobby stage', () => {
  test('alone: you stand in the middle with your picked character, two open seats beside you', () => {
    const slots = stageSlots({ me, party: null, characterId: 'cipher', level: 7 });
    assert.equal(slots.length, 3);
    assert.deepEqual(
      slots.map((s) => [s.kind, s.x]),
      [
        ['player', 50],
        ['open', 19],
        ['open', 81],
      ],
    );
    assert.equal(slots[0].self, true);
    assert.equal(slots[0].characterId, 'cipher');
    assert.equal(slots[0].level, 7);
    assert.equal(slots[0].leader, false);
  });

  test('in a party: you first, then the others in party order, the leader starred, invites shown', () => {
    const party = { leader: '100000002', members: [member('100000002'), { ...me, characterId: 'kernel', level: 1 }], invited: ['100000009'] };
    const slots = stageSlots({ me, party, characterId: 'vector', level: 1 });
    assert.deepEqual(
      slots.map((s) => s.uid),
      ['100000001', '100000002', 'open-0'],
    );
    assert.equal(slots[0].characterId, 'vector', 'your own seat shows the character you picked, not the one the party last saw');
    assert.equal(slots[1].leader, true);
    assert.equal(slots[2].invited, true);
  });

  test('a full party of four fills the row with no open seats', () => {
    const party = { leader: me.uid, members: [{ ...me }, member('2'), member('3'), member('4')], invited: [] };
    const slots = stageSlots({ me, party, characterId: 'kernel' });
    assert.equal(slots.length, 4);
    assert.ok(slots.every((s) => s.kind === 'player'));
    assert.equal(slots[0].leader, true);
    assert.equal(new Set(slots.map((s) => s.x)).size, 4, 'nobody stands on top of anybody');
  });

  test('the match summary leaves out the language when there is no choice', () => {
    assert.equal(setupSummary({ arenaName: 'DSA', modeName: 'Squad', languageName: 'Python' }), 'DSA · Squad · Python');
    assert.equal(setupSummary({ arenaName: 'Core CS', modeName: 'Solo' }), 'Core CS · Solo');
  });
});

describe('character looks', () => {
  test('the look grows every step and never skips one', async () => {
    const { lookTier, nextLook, LOOK_TIERS, lookFor } = await import('../src/components/characterLook.js');
    assert.deepEqual(
      [0, 9, 10, 19, 20, 39, 40, 59, 60, 79, 80, 100].map(lookTier),
      [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5],
    );
    assert.equal(nextLook(0).level, 10);
    assert.equal(nextLook(45).name, 'Orbit ring');
    assert.equal(nextLook(100), null);
    assert.ok(LOOK_TIERS.every((t, i) => i === 0 || t.level > LOOK_TIERS[i - 1].level));
    assert.deepEqual(lookFor('nobody-by-this-id'), lookFor('kernel'), 'an unknown character falls back to the default look');
  });

  test('every character has a look', async () => {
    const { CHARACTERS } = await import('@firetech/shared/constants');
    const { lookFor } = await import('../src/components/characterLook.js');
    for (const c of CHARACTERS) assert.ok(lookFor(c.id).skin && lookFor(c.id).style, c.id);
  });
});

describe('find a player', () => {
  test('a pasted UID keeps its digits only, nine at most', async () => {
    const { cleanUid, isUid } = await import('../src/features/friends/findText.js');
    assert.equal(cleanUid('UID 1234 56789'), '123456789');
    assert.equal(cleanUid('12345678901'), '123456789');
    assert.equal(cleanUid('abc'), '');
    assert.equal(isUid('123456789'), true);
    assert.equal(isUid('12345678'), false);
    assert.equal(isUid('12345678a'), false);
  });
});
