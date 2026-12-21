import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { COVER_FACTOR } from '@firetech/shared/constants';
import { damageForRound } from '../../src/game/scoring.js';
import { packTeams, assignTeams } from '../../src/matchmaking/teams.js';
import { MatchmakingQueue } from '../../src/matchmaking/MatchmakingQueue.js';
import { createTicket } from '../../src/matchmaking/Ticket.js';
import { xpForMatch } from '../../src/game/rating.js';
import { makeMatch, startMatch, playRound, playToEnd, ofType } from '../helpers.js';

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
