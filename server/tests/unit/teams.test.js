import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { COVER_FACTOR, REVIVE } from '@firetech/shared/constants';
import { damageForRound } from '../../src/game/scoring.js';
import { packTeams, assignTeams } from '../../src/matchmaking/teams.js';
import { MatchmakingQueue } from '../../src/matchmaking/MatchmakingQueue.js';
import { createTicket } from '../../src/matchmaking/Ticket.js';
import { xpForMatch } from '../../src/game/rating.js';
import { makeMatch, startMatch, playRound, playToEnd, ofType, answer, advance } from '../helpers.js';

const DUOS = { a: 'team-1', b: 'team-1', c: 'team-2', d: 'team-2' };

describe('splitting a lobby into teams', () => {
  test('parties stay whole; a mix that cannot split is refused', () => {
    assert.deepEqual(packTeams([2, 1, 1, 2], 2, 4), [[0], [3], [1, 2], []]);
    assert.deepEqual(packTeams([3, 1, 4], 4, 2), [[2], [0, 1]]);
    assert.equal(packTeams([3, 3, 2], 4, 2), null, 'two trios and a pair do not make two squads');
    assert.equal(packTeams([2, 2, 2, 2, 1], 2, 4), null, 'one too many');
  });

  test('bots take the empty seats, team by team', () => {
    const t = (...uids) => ({ members: uids.map((uid) => ({ uid })) });
    const teams = assignTeams([t('a', 'b'), t('c')], ['bot-1', 'bot-2', 'bot-3', 'bot-4', 'bot-5'], 2);
    assert.deepEqual(Object.fromEntries(teams), {
      a: 'team-1', b: 'team-1', c: 'team-2', 'bot-1': 'team-2', 'bot-2': 'team-3', 'bot-3': 'team-3', 'bot-4': 'team-4', 'bot-5': 'team-4',
    });
    assert.throws(() => assignTeams([t('a')], ['bot-1', 'bot-2'], 2), /divide/);
  });

  test('a team queue fills the lobby with bots, never splits a party, and refuses one bigger than a team', () => {
    const q = new MatchmakingQueue({ key: 'duo:dsa:casual', teamSize: 2 });
    const ticket = (id, uids, joinedAt = 0) => createTicket({ id, members: uids.map((uid) => ({ uid, rating: 1200 })), joinedAt });
    assert.throws(() => q.enqueue(ticket('big', ['x', 'y', 'z'])), /team of 2/);
    q.enqueue(ticket('p1', ['a', 'b']));
    q.enqueue(ticket('s1', ['c']));
    assert.deepEqual(q.tryForm(1_000), [], 'waits for more players first');
    const [formed] = q.tryForm(20_000);
    assert.deepEqual(formed.tickets.map((t) => t.id), ['p1', 's1']);
    assert.equal(formed.bots, 5, 'every empty seat: 8 − 3');

    const squads = new MatchmakingQueue({ key: 'squad:dsa:casual', teamSize: 4 });
    for (const [id, uids] of [['t1', ['a', 'b', 'c']], ['t2', ['d', 'e', 'f']], ['p', ['g', 'h']]]) squads.enqueue(ticket(id, uids));
    const [lobby] = squads.tryForm(20_000);
    assert.deepEqual(lobby.tickets.map((t) => t.id), ['t1', 't2'], 'the pair waits: 3 + 3 + 2 cannot be two squads');
    assert.equal(lobby.bots, 2);
  });
});

describe('team matches', () => {
  test('cover: a wrong answer costs half the damage when a teammate got theirs right', () => {
    const m = makeMatch({ mode: 'duo', ranked: false, teams: DUOS });
    startMatch(m);
    const results = ofType(playRound(m, { a: true, b: false, c: false, d: false }), 'round:result');
    const you = (uid) => results.find((e) => e.to.player === uid).payload.you;
    const full = damageForRound(1);
    assert.deepEqual(you('b'), { correct: false, points: 0, damage: Math.round(full * COVER_FACTOR), hp: 100 - Math.round(full * COVER_FACTOR), covered: true });
    assert.equal(you('c').damage, full, 'nobody on team 2 was right');
    assert.equal(you('c').covered, undefined);
    assert.equal(results[0].payload.players.find((p) => p.uid === 'a').team, 'team-1', 'teams are public');
  });

  test('a fallen player whose team plays on has no placement yet, then shares the team\'s', () => {
    const m = makeMatch({ mode: 'duo', ranked: false, teams: DUOS });
    startMatch(m);
    // a and c always right, b and d always wrong: b and d fall (slowly, covered), their partners play on.
    const events = playToEnd(m, (uid) => uid === 'a' || uid === 'c');
    const fell = ofType(events, 'player:eliminated');
    assert.deepEqual(fell.map((e) => [e.payload.uid, e.payload.placement, e.payload.team]).sort(), [['b', null, 'team-1'], ['d', null, 'team-2']]);
    const end = ofType(events, 'match:end')[0].payload.placements;
    const placeOf = Object.fromEntries(end.map((p) => [p.uid, p.placement]));
    assert.equal(placeOf.a, placeOf.b);
    assert.equal(placeOf.c, placeOf.d);
    assert.deepEqual([placeOf.a, placeOf.c].sort(), [1, 2]);
    assert.equal(m.history.length, 12, 'two teams stood to the last round');
  });

  test('a whole team falling at once ends it for that team; the last team standing wins', () => {
    const m = makeMatch({ mode: 'duo', ranked: false, teams: DUOS });
    startMatch(m);
    const events = playToEnd(m, (uid) => uid === 'a');
    const end = ofType(events, 'match:end')[0].payload.placements;
    assert.deepEqual(Object.fromEntries(end.map((p) => [p.uid, [p.team, p.placement]])), { a: ['team-1', 1], b: ['team-1', 1], c: ['team-2', 2], d: ['team-2', 2] });
    assert.equal(m.players.get('b').alive, true, 'covered every round, b outlasted team 2');
  });

  test('the match goes on while any two teams have someone standing, and XP counts a team place as its best seat', () => {
    const m = makeMatch({ mode: 'duo', ranked: false, humans: ['a', 'b', 'c', 'd', 'e', 'f'], teams: { ...DUOS, e: 'team-3', f: 'team-3' } });
    startMatch(m);
    const events = playToEnd(m, (uid) => uid === 'a' || uid === 'c');
    const end = ofType(events, 'match:end');
    const place = (uid) => end.find((e) => e.to.player === uid).payload.you;
    assert.equal(place('e').placement, 3);
    assert.ok(m.history.length > 1, 'two teams were still in after team 3 fell');
    const winner = [place('a').placement, place('c').placement].sort();
    assert.deepEqual(winner, [1, 2]);
    const second = ['a', 'c'].find((u) => place(u).placement === 2);
    const p = m.players.get(second);
    assert.equal(place(second).xp, xpForMatch({ correct: p.correctCount, placement: 3 }), '2nd of the duos earns like 3rd of a solo match');
  });

  test('leaving while your teammate plays on: no placement yet, you share the team\'s, minus the penalty', () => {
    const m = makeMatch({ mode: 'duo', ranked: false, teams: DUOS });
    startMatch(m);
    const [left] = ofType(m.leave('b', m.round.dispatchedAt + 10), 'match:left');
    assert.equal(left.payload.placement, null);
    assert.ok(left.payload.penalty, 'quitting alive still costs');
    const events = playToEnd(m, (uid) => uid === 'a');
    assert.equal(m.players.get('b').placement, 1, 'a carried the team to the win');
    const { summary } = ofType(events, 'match:finished')[0].payload;
    assert.ok(summary.players.find((p) => p.uid === 'b').xp < 0, 'the leaver still pays');
    assert.ok(summary.players.find((p) => p.uid === 'a').xp > 0);
  });

  test('solo is unchanged: every player is their own side', () => {
    const m = makeMatch({ ranked: false });
    startMatch(m);
    const events = playToEnd(m, (uid) => uid === 'a');
    const placements = ofType(events, 'match:end')[0].payload.placements;
    assert.deepEqual(placements.map((p) => p.placement), [1, 2, 3, 4]);
    assert.ok(placements.every((p) => p.team === null));
  });
});

describe('squad revive round', () => {
  const SQUADS = { a: 'team-1', b: 'team-1', c: 'team-2', d: 'team-2' };
  /** b falls in round 1 (5 HP, wrong answer) while a, c and d stay in. */
  function knockedOut({ mode = 'squad' } = {}) {
    const m = makeMatch({ mode, ranked: false, teams: SQUADS });
    startMatch(m);
    m.players.get('b').hp = 5;
    const events = playRound(m, { a: true, b: false, c: true, d: true });
    const next = advance(m);
    return { m, events, next };
  }
  /** b answers (a revive answer), then the others; returns the events of the closed round. */
  function reviveRound(m, correct) {
    const mine = answer(m, 'b', correct, m.round.dispatchedAt + 500);
    return [...mine, ...playRound(m, { a: true, c: true, d: true })];
  }
  const resultFor = (events, uid) => ofType(events, 'round:result').find((e) => e.to.player === uid).payload;

  test('a knocked-out player keeps answering; two right in a row bring them back with 30 HP', () => {
    const { m, events, next } = knockedOut();
    assert.equal(ofType(events, 'player:eliminated')[0].payload.canRevive, true);
    const start = ofType(next, 'round:start').find((e) => e.to.player === 'b');
    assert.deepEqual(start.payload.revive, { streak: 0, needed: REVIVE.STREAK, hp: REVIVE.HP });

    let r = reviveRound(m, true);
    assert.deepEqual(resultFor(r, 'b').you.revive, { streak: 1, needed: 2, revived: false });
    assert.equal(m.players.get('b').alive, false);
    advance(m);
    const score = m.players.get('b').score;
    r = reviveRound(m, true);
    const b = m.players.get('b');
    assert.deepEqual([b.alive, b.hp, b.revived, b.placement], [true, REVIVE.HP, true, null]);
    assert.deepEqual(resultFor(r, 'a').revived, ['b']);
    assert.equal(resultFor(r, 'b').you.revive.revived, true);
    assert.equal(b.score, score, 'revive answers score nothing');
    assert.equal(b.correctCount, 0, 'and earn no XP');
    assert.ok(m.history.at(-1).answers.find((x) => x.uid === 'b').revive, 'kept for Battle Notes');
  });

  test('a wrong answer starts the count again; the round waits for the reviver; and it works once a match', () => {
    const { m } = knockedOut();
    assert.equal(playRound(m, { a: true, c: true, d: true }).length > 0, true);
    assert.equal(m.phase, 'ROUND_RESOLVE');
    advance(m);
    reviveRound(m, true);
    advance(m);
    reviveRound(m, false);
    assert.equal(m.players.get('b').reviveStreak, 0);
    advance(m);
    reviveRound(m, true);
    advance(m);
    reviveRound(m, true);
    assert.equal(m.players.get('b').alive, true);
    advance(m);
    m.players.get('b').hp = 5;
    const out = playRound(m, { a: true, b: false, c: true, d: true });
    assert.equal(ofType(out, 'player:eliminated')[0].payload.canRevive, undefined, 'the one revive is used');
    assert.ok(!ofType(advance(m), 'round:start').some((e) => e.to.player === 'b'));
  });

  test('no revive in Duo or Solo, after leaving, or once the team is out', () => {
    const duo = knockedOut({ mode: 'duo' });
    assert.ok(!ofType(duo.next, 'round:start').some((e) => e.to.player === 'b'));
    assert.equal(ofType(duo.events, 'player:eliminated')[0].payload.canRevive, undefined);

    const left = knockedOut();
    left.m.leave('b', left.m.round.dispatchedAt);
    assert.equal(ofType(answer(left.m, 'b', true, left.m.round.dispatchedAt + 1), 'error')[0].payload.code, 'PLAYER_ELIMINATED');
    playRound(left.m, { a: true, c: true, d: true });
    assert.equal(left.m.phase, 'ROUND_RESOLVE', 'the round does not wait for someone who left');
    assert.ok(!ofType(advance(left.m), 'round:start').some((e) => e.to.player === 'b'));

    const wiped = knockedOut();
    wiped.m.players.get('a').hp = 5;
    wiped.m.players.get('b').reviveStreak = 1; // this answer would be the second in a row
    answer(wiped.m, 'b', true, wiped.m.round.dispatchedAt + 500);
    playRound(wiped.m, { a: false, c: true, d: true });
    advance(wiped.m);
    assert.equal(wiped.m.isLive(), false, "team 1 fell, so the match is over and b can't come back");
    assert.equal(wiped.m.players.get('b').alive, false);
  });
});
