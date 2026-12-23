import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchReducer, initialState } from '../src/realtime/matchReducer.js';
import { soundFor } from '../src/lib/sound.js';
import { SERVER_EVENTS as S } from '@firetech/shared/events';

const me = { uid: '100000001', username: 'ana' };
const ev = (type, payload, receivedAt = 10_000) => ({ type, payload, receivedAt });
const run = (state, ...actions) => actions.reduce(matchReducer, state);
const player = (uid, team, alive = true) => ({ uid, username: uid, isBot: false, team, alive, hp: alive ? 50 : 0, score: 0 });
const question = { format: 'mcq', prompt: 'Q?', codeBlock: null, options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }] };
const found = ev(S.MATCH_FOUND, { matchId: 'm1', mode: 'squad', arena: 'dsa', difficulty: 'easy', ranked: false, players: [player(me.uid, 'team-1'), player('mate', 'team-1'), player('foe', 'team-2')] });

test('knocked out with the team still in: the next rounds are revive rounds until you are back', () => {
  let s = run(initialState(me), found, ev(S.PLAYER_ELIMINATED, { uid: me.uid, placement: null, reason: 'hp', team: 'team-1', canRevive: true }));
  assert.equal(s.reviveChance, true);
  s = run(s, ev(S.ROUND_START, { roundIndex: 3, totalRounds: 12, difficulty: 'easy', damage: 15, question, deadlineAt: 40_000, serverNow: 10_000, revive: { streak: 0, needed: 2, hp: 30 } }));
  assert.deepEqual(s.round.revive, { streak: 0, needed: 2, hp: 30 });

  const players = [player(me.uid, 'team-1', true), player('mate', 'team-1'), player('foe', 'team-2')];
  s = run(s, ev(S.ROUND_RESULT, { roundIndex: 3, players, eliminated: [], revived: [me.uid], you: { correct: true, points: 0, damage: 0, hp: 30, revive: { streak: 2, needed: 2, revived: true } } }));
  assert.equal(s.reviveChance, false, 'back in');
  assert.deepEqual(s.feed.at(-1), { uid: me.uid, revived: true });
  assert.equal(soundFor(S.ROUND_RESULT, { you: { correct: true, revive: { revived: true } } }, me.uid), 'victory');
});

test('the chance ends when the last teammate falls, and a new match starts without it', () => {
  let s = run(initialState(me), found, ev(S.PLAYER_ELIMINATED, { uid: me.uid, placement: null, reason: 'hp', team: 'team-1', canRevive: true }));
  s = run(s, ev(S.ROUND_RESULT, { roundIndex: 4, players: [player(me.uid, 'team-1', false), player('mate', 'team-1', false), player('foe', 'team-2')], eliminated: ['mate'], revived: [] }));
  assert.equal(s.reviveChance, false);
  s = run(s, ev(S.PLAYER_ELIMINATED, { uid: me.uid, placement: 2, reason: 'left' }));
  assert.equal(s.reviveChance, false, 'no flag: no chance');
});

test('a rejoin restores the revive round', () => {
  const s = run(
    initialState(me),
    ev(S.MATCH_STATE, {
      matchId: 'm1', mode: 'squad', arena: 'dsa', difficulty: 'easy', ranked: false, phase: 'ROUND_ACTIVE', roundIndex: 5, totalRounds: 12, serverNow: 10_000, phaseEndsAt: 30_000,
      you: { hp: 0, alive: false, canRevive: true }, players: [player(me.uid, 'team-1', false)],
      round: { roundIndex: 5, question, deadlineAt: 30_000, damage: 18, answered: false, revive: { streak: 1, needed: 2, hp: 30 } },
    }),
  );
  assert.deepEqual([s.reviveChance, s.round.revive.streak], [true, 1]);
});
