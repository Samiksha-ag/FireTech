import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ABILITIES, unlockedAbilities, chaptersPassed, abilitiesAllowed, scanRemoves } from '@firetech/shared/constants';
import { Match } from '../../src/game/Match.js';
import { makeMatch, startMatch, answer, playRound, advance, ofType, errorCodes } from '../helpers.js';

describe('unlocking', () => {
  test('chapters passed in practice unlock Scan, then Shield, then Overclock, per arena', () => {
    assert.deepEqual(unlockedAbilities([], 'dsa'), []);
    assert.deepEqual(unlockedAbilities(['dsa:0'], 'dsa'), ['scan']);
    assert.deepEqual(unlockedAbilities(['dsa:0', 'dsa:2', 'web:0'], 'dsa'), ['scan', 'shield']);
    assert.deepEqual(unlockedAbilities(['dsa:0', 'dsa:2', 'dsa:4'], 'dsa'), ['scan', 'shield', 'overclock']);
    assert.deepEqual(unlockedAbilities(['dsa:0', 'dsa:2', 'dsa:4'], 'development'), [], 'another arena: its own chapters');
    assert.equal(chaptersPassed(['dsa:0', 'ai:0', 'dsa:0'], 'mixed-tech'), 2, 'Mixed Tech counts every arena, once each');
    assert.deepEqual(ABILITIES.map((a) => a.chapters), [1, 2, 3]);
  });

  test('casual Solo, Duo and Squad only', () => {
    assert.equal(abilitiesAllowed({ mode: 'solo', ranked: false }), true);
    assert.equal(abilitiesAllowed({ mode: 'squad', ranked: false }), true);
    assert.equal(abilitiesAllowed({ mode: 'solo', ranked: true }), false);
    assert.equal(abilitiesAllowed({ mode: 'solo', ranked: false, showdown: '2026-12-24' }), false);
    assert.equal(abilitiesAllowed({ mode: 'war', ranked: false, war: {} }), false);
    assert.equal(abilitiesAllowed({ mode: 'solo', ranked: false, cup: { id: 'c' } }), false);
  });

  test('Scan removes two wrong options, and always leaves two on screen', () => {
    assert.deepEqual(scanRemoves(['a', 'b', 'c', 'd'], 'c'), ['a', 'b']);
    assert.deepEqual(scanRemoves(['a', 'b', 'c'], 'a'), ['b']);
    assert.deepEqual(scanRemoves(['a', 'b'], 'a'), []);
  });
});

/** A casual match where `a` brought every ability. */
function casual() {
  const m = makeMatch({ ranked: false });
  m.players.get('a').abilities = ['scan', 'shield', 'overclock'];
  startMatch(m);
  return m;
}
const use = (m, uid, ability, at = m.round.dispatchedAt + 100) => m.useAbility(uid, { roundIndex: m.roundIndex, ability }, at);

describe('in a match', () => {
  test('the round start lists your abilities', () => {
    const m = makeMatch({ ranked: false });
    m.players.get('a').abilities = ['scan', 'shield'];
    const start = ofType(startMatch(m), 'round:start');
    const mine = start.find((e) => e.to.player === 'a').payload;
    assert.deepEqual(mine.abilities, [{ id: 'scan', used: false }, { id: 'shield', used: false }]);
    assert.equal(start.find((e) => e.to.player === 'b').payload.abilities, undefined, 'b brought none');
  });

  test('Scan: two wrong options go, the right one never; once a match', () => {
    const m = casual();
    const events = use(m, 'a', 'scan');
    const mine = ofType(events, 'ability:used')[0].payload;
    assert.equal(mine.removed.length, 2);
    assert.ok(!mine.removed.includes(m.questionFor('a').correctOptionId));
    assert.deepEqual(mine.abilities.find((x) => x.id === 'scan'), { id: 'scan', used: true });
    assert.deepEqual(ofType(events, 'player:ability')[0].payload, { uid: 'a', roundIndex: 0, ability: 'scan' });
    assert.deepEqual(m.stateFor('a', 0).round.removed, mine.removed, 'a rejoin still shows them gone');
    assert.deepEqual(errorCodes(use(m, 'a', 'shield')), ['ABILITY_ONE_PER_ROUND']);
    playRound(m, { a: true, b: true, c: true, d: true });
    advance(m);
    assert.deepEqual(errorCodes(use(m, 'a', 'scan')), ['ABILITY_SPENT']);
  });

  test('Shield: a wrong answer costs no HP and keeps the streak', () => {
    const m = casual();
    playRound(m, { a: true, b: true, c: true, d: true });
    advance(m);
    use(m, 'a', 'shield');
    const result = ofType(playRound(m, { a: false, b: false, c: true, d: true }), 'round:result');
    const a = m.players.get('a');
    const b = m.players.get('b');
    assert.deepEqual([a.hp, a.streak], [100, 1]);
    assert.ok(b.hp < 100);
    assert.deepEqual(result.find((e) => e.to.player === 'a').payload.you, { correct: false, points: 0, damage: 0, hp: 100, ability: 'shield', shielded: true });
    assert.equal(m.history[1].answers.find((x) => x.uid === 'a').ability, 'shield', 'kept with the match');
  });

  test('Overclock: double points for a right answer', () => {
    const m = casual();
    use(m, 'a', 'overclock');
    playRound(m, { a: true, b: true, c: true, d: true });
    assert.equal(m.players.get('a').score, 2 * m.players.get('b').score);
  });

  test('refused: after answering, without the ability, when out, and in another round', () => {
    const m = casual();
    answer(m, 'a', true, m.round.dispatchedAt + 50);
    assert.deepEqual(errorCodes(use(m, 'a', 'scan')), ['ABILITY_NOT_NOW']);
    assert.deepEqual(errorCodes(use(m, 'b', 'scan')), ['ABILITY_UNAVAILABLE']);
    assert.deepEqual(errorCodes(m.useAbility('a', { roundIndex: 5, ability: 'scan' }, 0)), ['STALE_ROUND']);
    m.players.get('a').alive = false;
    assert.deepEqual(errorCodes(use(m, 'a', 'scan')), ['PLAYER_ELIMINATED']);
  });

  test('a restart keeps what was used and what is in effect', () => {
    const m = casual();
    use(m, 'a', 'shield');
    const back = Match.fromSnapshot(m.snapshot(), 50_000);
    const a = back.players.get('a');
    assert.deepEqual([a.usedAbilities, a.activeAbility], [['shield'], { roundIndex: 0, id: 'shield' }]);
  });
});
