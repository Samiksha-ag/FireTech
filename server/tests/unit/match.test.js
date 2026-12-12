import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { RECONNECT_GRACE_MS } from '@firetech/shared/constants';
import { Match } from '../../src/game/Match.js';
import {
  makeMatch,
  startMatch,
  answer,
  optionFor,
  playRound,
  advance,
  playToEnd,
  ofType,
  errorCodes,
} from '../helpers.js';

const alwaysWrong = Array.from({ length: 12 }, () => ({ correct: false, latencyMs: 2000 }));

describe('round deadlines', () => {
  test('an answer 50 ms before the round closes scores; one 50 ms after is rejected', () => {
    const m = makeMatch();
    startMatch(m);
    const { closesAt } = m.round;

    const early = answer(m, 'a', true, closesAt - 50);
    assert.equal(ofType(early, 'answer:ack').length, 1);

    const late = answer(m, 'b', true, closesAt + 50);
    assert.deepEqual(errorCodes(late), ['ROUND_CLOSED']);

    m.tick(closesAt + 50);
    assert.equal(m.phase, 'ROUND_RESOLVE');
    const a = m.players.get('a');
    const b = m.players.get('b');
    assert.equal(a.hp, 100);
    assert.equal(a.score, 100, 'answered after the displayed deadline, inside grace: no speed bonus');
    assert.equal(b.hp, 88);
    assert.equal(b.score, 0);
  });

  test('the round resolves as soon as every alive player has answered', () => {
    const m = makeMatch();
    startMatch(m);
    const events = playRound(m, { a: true, b: true, c: true, d: true });
    assert.equal(m.phase, 'ROUND_RESOLVE');
    assert.equal(ofType(events, 'round:result').length, 4);
  });
});

describe('elimination', () => {
  test('two players eliminated in the same round are placed by score', () => {
    const m = makeMatch();
    startMatch(m);
    const eliminated = [];
    const stillIn = () => m.players.get('c').alive || m.players.get('d').alive;
    while (stillIn()) {
      const r = m.roundIndex;
      eliminated.push(...ofType(playRound(m, { a: true, b: true, c: r === 0, d: false }), 'player:eliminated'));
      if (stillIn()) advance(m);
    }
    assert.equal(m.roundIndex, 5, 'both fall in round 6');
    assert.deepEqual(
      eliminated.map((e) => [e.payload.uid, e.payload.placement]),
      [
        ['c', 3],
        ['d', 4],
      ],
    );
  });
});

describe('disconnection', () => {
  test('a player who drops keeps playing (and losing HP), then rejoins with a consistent view', () => {
    const m = makeMatch();
    startMatch(m);
    const t0 = m.round.dispatchedAt;

    const drop = m.dropPlayer('d', t0 + 1000);
    assert.deepEqual(ofType(drop, 'player:connection')[0].payload, { uid: 'd', connected: false });

    playRound(m, { a: true, b: true, c: true });
    assert.equal(m.players.get('d').hp, 88, 'a missed round costs the normal damage');
    assert.equal(m.players.get('d').alive, true);

    advance(m);
    assert.equal(m.phase, 'ROUND_ACTIVE');
    assert.equal(m.roundIndex, 1);

    const rejoinAt = t0 + 40_000;
    const events = m.rejoinPlayer('d', rejoinAt);
    const [state] = ofType(events, 'match:state');
    assert.deepEqual(state.to, { player: 'd' });
    assert.deepEqual(state.payload.players, m.stateFor('a', rejoinAt).players);
    assert.equal(state.payload.you.hp, 88);
    assert.equal(state.payload.round.roundIndex, 1);
    assert.ok(!JSON.stringify(state.payload).includes('correctOptionId'));
    assert.equal(m.players.get('d').connected, true);
  });

  test('a player away past the grace window is eliminated and cannot rejoin', () => {
    const m = makeMatch();
    startMatch(m);
    const droppedAt = m.round.dispatchedAt + 1000;
    m.dropPlayer('d', droppedAt);
    playRound(m, { a: true, b: true, c: true });
    advance(m);

    const events = m.tick(droppedAt + RECONNECT_GRACE_MS);
    assert.deepEqual(ofType(events, 'player:eliminated')[0].payload, { uid: 'd', placement: 4, reason: 'disconnect' });
    assert.deepEqual(errorCodes(m.rejoinPlayer('d', droppedAt + RECONNECT_GRACE_MS + 1)), ['GRACE_EXPIRED']);
  });

  test('when every player disconnects the match is void and no rating moves', () => {
    const m = makeMatch();
    startMatch(m);
    const t = m.round.dispatchedAt + 1000;
    for (const uid of ['a', 'b', 'c', 'd']) m.dropPlayer(uid, t);

    const events = m.tick(t + RECONNECT_GRACE_MS);
    assert.equal(m.phase, 'ABANDONED');
    const [finished] = ofType(events, 'match:finished');
    assert.equal(finished.payload.summary.void, true);
    for (const p of finished.payload.summary.players) assert.equal(p.ratingAfter, p.ratingBefore);
  });
});

describe('restart durability', () => {
  test('a match rehydrated from its snapshot replays the interrupted round and finishes', () => {
    const m = makeMatch();
    startMatch(m);
    playRound(m, { a: true, b: true, c: true, d: false });
    const roundStart = advance(m);
    const snapshotEvent = ofType(roundStart, 'match:snapshot').at(-1);
    const stored = JSON.parse(JSON.stringify(snapshotEvent.payload.snapshot)); // as it would sit in Mongo
    const questionsBefore = ['a', 'b', 'c', 'd'].map((uid) => m.questionFor(uid).id);

    answer(m, 'a', true, m.round.dispatchedAt + 500); // lost in the crash
    const restartAt = m.round.dispatchedAt + 8000;

    const r = Match.fromSnapshot(stored, restartAt);
    assert.equal(r.phase, 'COUNTDOWN');
    assert.equal(r.roundIndex, 1);
    assert.equal(r.players.get('d').hp, 88);
    assert.ok(r.players.get('a').score > 0);

    for (const uid of ['a', 'b', 'c', 'd']) {
      assert.equal(ofType(r.rejoinPlayer(uid, restartAt + 1000), 'match:state').length, 1);
    }

    const replay = advance(r);
    assert.equal(r.phase, 'ROUND_ACTIVE');
    assert.equal(ofType(replay, 'round:start').length, 4);
    assert.deepEqual(
      ['a', 'b', 'c', 'd'].map((uid) => r.questionFor(uid).id),
      questionsBefore,
      'same deterministic plan, not a re-roll',
    );

    const events = playToEnd(r, (uid) => uid === 'a');
    assert.equal(r.phase, 'FINISHED');
    const { summary } = ofType(events, 'match:finished')[0].payload;
    assert.equal(summary.void, false);
    assert.equal(summary.rated, true);
    assert.equal(summary.players[0].uid, 'a');
    assert.equal(summary.players[0].placement, 1);
    const netRating = summary.players.reduce((s, p) => s + p.ratingAfter - p.ratingBefore, 0);
    assert.ok(Math.abs(netRating) <= 4, `rating should be roughly conserved, net ${netRating}`);
  });
});

describe('submission validation', () => {
  test('a duplicate answer for the same round is ignored', () => {
    const m = makeMatch();
    startMatch(m);
    const at = m.round.dispatchedAt + 1000;
    answer(m, 'a', false, at);
    const dup = answer(m, 'a', true, at + 10);
    assert.deepEqual(errorCodes(dup), ['ALREADY_ANSWERED']);
    assert.equal(ofType(dup, 'answer:ack').length, 0);

    playRound(m, { b: true, c: true, d: true });
    assert.equal(m.players.get('a').hp, 88, 'the first (wrong) answer stands');
  });

  test('an answer for a round that has already resolved is rejected', () => {
    const m = makeMatch();
    startMatch(m);
    playRound(m, { a: true, b: true, c: true, d: true });
    const during = m.submitAnswer('a', { roundIndex: 0, optionId: 'a' }, m.phaseEndsAt - 1);
    assert.deepEqual(errorCodes(during), ['WRONG_PHASE']);

    advance(m);
    const optionId = optionFor(m, 'a', true);
    const stale = m.submitAnswer('a', { roundIndex: 0, optionId }, m.round.dispatchedAt + 100);
    assert.deepEqual(errorCodes(stale), ['STALE_ROUND']);
  });

  test('an option outside the player’s own question is rejected', () => {
    const m = makeMatch();
    startMatch(m);
    const bad = m.submitAnswer('a', { roundIndex: 0, optionId: 'zzz' }, m.round.dispatchedAt + 100);
    assert.deepEqual(errorCodes(bad), ['INVALID_OPTION']);
  });
});

describe('answer secrecy', () => {
  test('no client-bound event carries an answer key before the round closes, and acks carry no verdict', () => {
    const m = makeMatch();
    const events = [...m.open(0)];
    for (const uid of ['a', 'b', 'c', 'd']) events.push(...m.markReady(uid, 0));
    events.push(...advance(m));
    events.push(...answer(m, 'a', true, m.round.dispatchedAt + 500));

    for (const e of events.filter((ev) => !ev.to.system)) {
      assert.ok(!JSON.stringify(e.payload).includes('correctOptionId'), `${e.type} leaks the answer`);
    }
    const starts = ofType(events, 'round:start');
    assert.deepEqual(starts.map((e) => e.to.player).sort(), ['a', 'b', 'c', 'd']);
    assert.ok(starts.every((e) => !('id' in e.payload.question)), 'question ids are not exposed');
    const [ack] = ofType(events, 'answer:ack');
    assert.deepEqual(Object.keys(ack.payload).sort(), ['received', 'roundIndex']);
  });

  test('players in the same round get different questions when the pool allows it', () => {
    const m = makeMatch();
    for (const round of m.plan.rounds) {
      const ids = Object.values(round.assignments).map((a) => a.questionId);
      assert.equal(new Set(ids).size, ids.length);
    }
  });
});

describe('bots', () => {
  test('a match with bots finishes, awards reduced XP and changes no rating', () => {
    const m = makeMatch({
      humans: ['a'],
      bots: ['x', 'y', 'z'].map((uid) => ({ uid, performances: alwaysWrong })),
    });
    startMatch(m);
    const events = playToEnd(m, () => true);
    assert.equal(m.phase, 'FINISHED');

    const { summary } = ofType(events, 'match:finished')[0].payload;
    assert.equal(summary.rated, false);
    const a = summary.players.find((p) => p.uid === 'a');
    assert.equal(a.placement, 1);
    assert.equal(a.ratingAfter, a.ratingBefore);
    // 6 correct answers, 1st of 4: (50 + 60 + 25*8 + 100) * 0.4
    assert.equal(a.xp, 164);
    assert.equal(ofType(events, 'match:end').length, 1, 'only the human is sent a result');
  });
});
