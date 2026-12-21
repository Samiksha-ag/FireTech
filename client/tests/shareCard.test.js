import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { cardFacts, shareText } from '../src/lib/shareCard.js';

describe('share card', () => {
  test('a win, a placing and a team result say what the result screen says', () => {
    const win = cardFacts({ username: 'ana', placement: 1, of: 8, won: true, arena: 'dsa', right: 9, answered: 10, level: 4 });
    assert.deepEqual([win.headline, win.place, win.arena, win.score], ['Champion', 'Last one standing', 'DSA Arena', '9/10 right']);
    assert.equal(shareText(win, 'https://firetech.example'), 'I won a DSA Arena battle on FireTech (9/10 right). Think you can beat me? https://firetech.example');

    const third = cardFacts({ username: 'ana', placement: 3, of: 8, arena: 'debugging', right: 4, answered: 7 });
    assert.deepEqual([third.headline, third.place], ['#3', 'Placed 3 of 8']);
    assert.match(shareText(third, 'https://x'), /^I placed #3 in a Debugging Arena battle on FireTech \(4\/7 right\)/);

    const team = cardFacts({ username: 'ana', placement: 2, of: 4, team: true, arena: 'core-cs', right: 0, answered: 0 });
    assert.deepEqual([team.place, team.score], ['Team placed 2 of 4', null]);
    assert.doesNotMatch(shareText(team, 'https://x'), /right/);
  });
});
