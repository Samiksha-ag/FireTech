import { test } from 'node:test';
import assert from 'node:assert/strict';
import { headline, scoreboard, seconds, teamName } from '../src/features/results/resultText.js';

const p = (uid, team, placement, score) => ({ uid, username: uid, team, placement, score });

test('the scoreboard puts your team first against the others, with names and colours', () => {
  const board = scoreboard([p('a', 'team-2', 1, 500), p('b', 'team-2', 1, 300), p('me', 'team-1', 2, 400), p('c', 'team-1', 2, 100)], 'me');
  assert.equal(board.kind, 'teams');
  assert.equal(board.mine.name, 'Byte Wolves');
  assert.deepEqual(board.mine.players.map((x) => x.uid), ['me', 'c']);
  assert.equal(board.mine.placement, 2);
  assert.equal(board.mine.score, 500);
  assert.equal(board.rivals.length, 1);
  assert.equal(board.rivals[0].name, 'Null Hawks');
  assert.notEqual(board.rivals[0].hue, board.mine.hue);
});

test('a solo scoreboard splits the standings into two columns', () => {
  const board = scoreboard(Array.from({ length: 7 }, (_, i) => p(i ? `u${i}` : 'me', null, i + 1, 100 - i)), 'me');
  assert.equal(board.kind, 'solo');
  assert.deepEqual(board.columns.map((c) => c.length), [4, 3]);
});

test('result words', () => {
  assert.equal(headline({ won: true, placement: 1 }), 'Victory');
  assert.equal(headline({ won: false, placement: 3 }), '#3');
  assert.equal(seconds(2480), '2.5s');
  assert.equal(seconds(null), '—');
  assert.equal(teamName('team-7'), 'Byte Wolves');
  assert.equal(teamName(null), 'Squad');
});
