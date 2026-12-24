import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchReducer, initialState } from '../src/realtime/matchReducer.js';
import { abilityHint, toggleLoadout } from '../src/features/home/abilityText.js';
import { ABILITIES } from '@firetech/shared/constants';
import { SERVER_EVENTS as S } from '@firetech/shared/events';

const me = { uid: '100000001', username: 'ana' };
const ev = (type, payload, receivedAt = 1_000) => ({ type, payload, receivedAt });
const run = (state, ...actions) => actions.reduce(matchReducer, state);
const question = { format: 'mcq', prompt: 'Q', options: ['a', 'b', 'c', 'd'].map((id) => ({ id, text: id })) };

test('abilities in a match: Scan takes two options away, they cannot be picked, and a rejoin keeps it', () => {
  let s = run(
    initialState(me),
    ev(S.MATCH_FOUND, { matchId: 'm1', mode: 'solo', arena: 'dsa', difficulty: 'learner', ranked: false, players: [{ uid: me.uid, username: 'ana' }], abilities: [{ id: 'scan', used: false }] }),
    ev(S.ROUND_START, { roundIndex: 0, totalRounds: 10, difficulty: 'easy', damage: 12, question, deadlineAt: 20_000, serverNow: 1_000, abilities: [{ id: 'scan', used: false }] }),
    { type: 'local:select', payload: { optionId: 'a' } },
  );
  assert.deepEqual(s.match.abilities, [{ id: 'scan', used: false }]);
  s = run(s, ev(S.ABILITY_USED, { roundIndex: 0, ability: 'scan', removed: ['a', 'b'], abilities: [{ id: 'scan', used: true }] }));
  assert.deepEqual([s.round.ability, s.round.removed, s.round.selected], ['scan', ['a', 'b'], null], 'a removed choice is let go');
  s = run(s, { type: 'local:select', payload: { optionId: 'b' } });
  assert.equal(s.round.selected, null, 'a removed option cannot be picked');
  s = run(s, ev(S.PLAYER_ABILITY, { uid: 'x', roundIndex: 0, ability: 'shield' }));
  assert.deepEqual(s.feed.at(-1), { uid: 'x', ability: 'shield', roundIndex: 0 });

  s = run(
    s,
    ev(S.MATCH_STATE, {
      matchId: 'm1', mode: 'solo', arena: 'dsa', difficulty: 'learner', ranked: false, phase: 'ROUND_ACTIVE', serverNow: 2_000, phaseEndsAt: 20_000,
      players: [], you: { abilities: [{ id: 'scan', used: true }] },
      round: { roundIndex: 0, question, deadlineAt: 20_000, damage: 12, answered: false, ability: 'scan', removed: ['a', 'b'] },
    }),
  );
  assert.deepEqual([s.match.abilities[0].used, s.round.removed], [true, ['a', 'b']]);
});

test('the loadout picker', () => {
  assert.deepEqual(toggleLoadout([], 'scan'), ['scan']);
  assert.deepEqual(toggleLoadout(['scan', 'shield'], 'overclock'), ['shield', 'overclock'], 'a third replaces the oldest');
  assert.deepEqual(toggleLoadout(['scan', 'shield'], 'scan'), ['shield']);
  const [scan, shield] = ABILITIES;
  assert.equal(abilityHint(scan, ['dsa:0'], 'dsa', 'DSA'), scan.blurb);
  assert.equal(abilityHint(shield, ['dsa:0'], 'dsa', 'DSA'), 'Pass 1 more chapter in practice in DSA to unlock.');
  assert.equal(abilityHint(shield, [], 'mixed-tech', 'Mixed Tech'), 'Pass 2 more chapters in practice (any arena) to unlock.');
});
