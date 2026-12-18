import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { LEAVE_XP_PENALTY, LEAVE_RATING_PENALTY } from '@firetech/shared/constants';
import { ratingDeltas } from '../../src/game/rating.js';
import { ProfileStore } from '../../src/services/profileStore.js';
import { makeMatch, startMatch, answer, playRound, advance, playToEnd, ofType, errorCodes } from '../helpers.js';

const alwaysWrong = Array.from({ length: 12 }, () => ({ correct: false, latencyMs: 2000 }));
const summaryOf = (events) => ofType(events, 'match:finished')[0]?.payload.summary;

describe('leaving a match (Exit button)', () => {
  test('a player still alive is placed last, told the penalty, and loses XP and rating at the end', () => {
    const m = makeMatch(); // four humans, ranked, no bots: rated
    startMatch(m, 0);
    const events = m.leave('a', 1000);

    const left = ofType(events, 'match:left');
    assert.equal(left.length, 1);
    assert.deepEqual(left[0].to, { player: 'a' });
    assert.deepEqual(left[0].payload.penalty, { xp: LEAVE_XP_PENALTY, rating: LEAVE_RATING_PENALTY });
    assert.equal(left[0].payload.placement, 4, 'last of the four still in');
    const out = ofType(events, 'player:eliminated');
    assert.deepEqual(out.map((e) => e.payload), [{ uid: 'a', placement: 4, reason: 'left' }], 'everyone sees why');

    const rest = playToEnd(m, (uid) => uid === 'b');
    assert.ok(
      rest.every((e) => !(e.to?.player === 'a')),
      'the leaver gets nothing more from this match: no results, no match:end',
    );

    const s = summaryOf(rest);
    const a = s.players.find((p) => p.uid === 'a');
    assert.equal(a.left, true);
    assert.equal(a.placement, 4);
    assert.equal(a.xp, -LEAVE_XP_PENALTY);
    assert.equal(a.coins, 0);
    const elo = ratingDeltas(s.players.map((p) => ({ uid: p.uid, rating: 1200, placement: p.placement, rankedMatches: 20 })));
    assert.equal(a.ratingAfter - a.ratingBefore, elo.get('a') - LEAVE_RATING_PENALTY, 'last-place Elo loss plus the leave penalty');
    const b = s.players.find((p) => p.uid === 'b');
    assert.equal(b.placement, 1);
    assert.ok(b.xp > 0 && !b.left);
  });

  test('in a match with bots rating cannot move, so only XP is at stake', () => {
    const m = makeMatch({ humans: ['a'], bots: [{ uid: 'bot1', performances: alwaysWrong }] });
    startMatch(m, 0);
    const [left] = ofType(m.leave('a', 1000), 'match:left');
    assert.deepEqual(left.payload.penalty, { xp: LEAVE_XP_PENALTY, rating: 0 });
  });

  test('leaving after being knocked out costs nothing: you were only spectating', () => {
    const m = makeMatch({ humans: ['a', 'b', 'c'], ranked: false });
    startMatch(m, 0);
    for (let i = 0; i < 12 && m.players.get('a').alive; i++) {
      playRound(m, { a: false, b: true, c: true });
      if (m.isLive()) advance(m);
    }
    const a = m.players.get('a');
    assert.equal(a.eliminatedReason, 'hp');

    const [left] = ofType(m.leave('a', m.phaseEndsAt - 1), 'match:left');
    assert.equal(left.payload.penalty, null);
    const s = summaryOf(playToEnd(m, () => true));
    const result = s.players.find((p) => p.uid === 'a');
    assert.ok(result.xp > 0, 'normal XP for the place earned');
    assert.equal(result.left, true);
  });

  test('a leaver cannot rejoin or leave twice, and cannot act in the match', () => {
    const m = makeMatch();
    startMatch(m, 0);
    m.leave('a', 1000);
    assert.deepEqual(errorCodes(m.rejoinPlayer('a', 1100)), ['MATCH_OVER']);
    assert.deepEqual(errorCodes(m.leave('a', 1200)), ['MATCH_OVER']);
    assert.deepEqual(errorCodes(answer(m, 'a', true, 1300)), ['PLAYER_ELIMINATED']);
  });

  test('the round closes at once if the leaver was the only one it was waiting for', () => {
    const m = makeMatch({ humans: ['a', 'b', 'c'] });
    startMatch(m, 0);
    answer(m, 'b', true, 1000);
    answer(m, 'c', false, 1000);
    const events = m.leave('a', 1500);
    assert.equal(m.phase, 'ROUND_RESOLVE');
    assert.deepEqual(
      ofType(events, 'round:result').map((e) => e.to.player),
      ['b', 'c'],
      'results go to the players still watching',
    );
  });

  test('leaving the lobby lets the others start without waiting for the timeout', () => {
    const m = makeMatch({ humans: ['a', 'b'] });
    m.open(0);
    m.markReady('b', 100);
    assert.equal(m.phase, 'LOBBY');
    m.leave('a', 200);
    assert.equal(m.phase, 'COUNTDOWN');
  });

  test('when the last human leaves a bot match it ends, and the penalty is recorded', () => {
    const m = makeMatch({ humans: ['a'], bots: [{ uid: 'bot1', performances: alwaysWrong }, { uid: 'bot2', performances: alwaysWrong }] });
    startMatch(m, 0);
    m.leave('a', 1000);
    const s = summaryOf(m.tick(1250));
    assert.ok(s, 'the match finished on the next tick');
    assert.equal(s.void, false);
    assert.equal(s.players.find((p) => p.uid === 'a').xp, -LEAVE_XP_PENALTY);
    assert.equal(ofType(m.tick(1500), 'match:end').length, 0);
  });

  test('a leave penalty never takes a profile below zero XP', () => {
    const profiles = new ProfileStore();
    profiles.ensure({ uid: 'a', username: 'a' });
    profiles.applyMatchSummary({ void: false, rated: false, players: [{ uid: 'a', isBot: false, xp: 20, coins: 4, placement: 3 }] });
    profiles.applyMatchSummary({ void: false, rated: false, players: [{ uid: 'a', isBot: false, xp: -LEAVE_XP_PENALTY, coins: 0, placement: 8, left: true }] });
    const p = profiles.get('a');
    assert.equal(p.xp, 0);
    assert.equal(p.coins, 4);
    assert.equal(p.matchesPlayed, 2);
  });
});
