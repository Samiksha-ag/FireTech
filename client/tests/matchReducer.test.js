import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { matchReducer, initialState, leftMessage } from '../src/realtime/matchReducer.js';
import { SERVER_EVENTS as S } from '@firetech/shared/events';

const me = { uid: '100000001', username: 'ana' };
const run = (state, ...actions) => actions.reduce(matchReducer, state);
const ev = (type, payload, receivedAt = 10_000) => ({ type, payload, receivedAt });

const found = ev('match:found', {
  matchId: 'm1',
  mode: 'solo',
  arena: 'dsa',
  difficulty: 'easy',
  ranked: false,
  players: [
    { uid: me.uid, username: 'ana', isBot: false },
    { uid: 'bot-1', username: 'Bot 1', isBot: true },
  ],
  botFlags: [false, true],
});

const question = { format: 'mcq', prompt: 'Q?', codeBlock: null, options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }] };

describe('match reducer', () => {
  test('server times are converted to local time with the offset measured on receipt', () => {
    // Server clock is 5 s ahead of ours: serverNow 15_000 arrives at local 10_000.
    const s = run(
      initialState(me),
      found,
      ev('round:start', { roundIndex: 0, totalRounds: 12, difficulty: 'easy', damage: 12, question, deadlineAt: 45_000, serverNow: 15_000 }),
    );
    assert.equal(s.round.deadlineAt, 40_000, 'deadline lands 30 s after local receipt');
    assert.equal(s.round.windowMs, 30_000);
  });

  test('a submission locks the round; a second pick is ignored', () => {
    const s = run(
      initialState(me),
      found,
      ev('round:start', { roundIndex: 0, totalRounds: 12, difficulty: 'easy', damage: 12, question, deadlineAt: 40_000, serverNow: 10_000 }),
      { type: 'local:submit', payload: { optionId: 'a' } },
      { type: 'local:submit', payload: { optionId: 'b' } },
      { type: 'local:select', payload: { optionId: 'b' } },
      ev('answer:ack', { roundIndex: 0, received: true }),
    );
    assert.equal(s.round.submitted, 'a');
    assert.equal(s.round.selected, 'a');
    assert.equal(s.round.acked, true);
  });

  test('an ack for another round is ignored', () => {
    const s = run(
      initialState(me),
      found,
      ev('round:start', { roundIndex: 1, totalRounds: 12, difficulty: 'easy', damage: 15, question, deadlineAt: 40_000, serverNow: 10_000 }),
      ev('answer:ack', { roundIndex: 0, received: true }),
    );
    assert.equal(s.round.acked, false);
  });

  test('match:state alone rebuilds a resumable screen after a reload', () => {
    const s = run(
      initialState(me),
      ev('match:state', {
        matchId: 'm1',
        mode: 'solo',
        arena: 'dsa',
        difficulty: 'easy',
        ranked: false,
        phase: 'ROUND_ACTIVE',
        roundIndex: 3,
        totalRounds: 12,
        serverNow: 10_000,
        phaseEndsAt: 30_300,
        players: [{ uid: me.uid, username: 'ana', isBot: false, hp: 70, score: 300, streak: 0, alive: true, placement: null, connected: true, answered: true }],
        round: { roundIndex: 3, question, deadlineAt: 30_000, damage: 21, answered: true },
      }),
    );
    assert.equal(s.screen, 'match');
    assert.equal(s.round.roundIndex, 3);
    assert.equal(s.round.deadlineAt, 30_000);
    assert.ok(s.round.submitted, 'already answered before the reload: stays locked');
    assert.equal(s.players[0].hp, 70);
  });

  test('answered flags reset each round; eliminations land in the feed', () => {
    let s = run(
      initialState(me),
      found,
      ev('round:start', { roundIndex: 0, totalRounds: 12, difficulty: 'easy', damage: 12, question, deadlineAt: 40_000, serverNow: 10_000 }),
      ev('player:answered', { uid: 'bot-1', roundIndex: 0 }),
    );
    assert.equal(s.players.find((p) => p.uid === 'bot-1').answered, true);
    s = run(
      s,
      ev('player:eliminated', { uid: 'bot-1', placement: 2, reason: 'hp' }),
      ev('round:start', { roundIndex: 1, totalRounds: 12, difficulty: 'easy', damage: 15, question, deadlineAt: 70_000, serverNow: 40_000 }),
    );
    assert.equal(s.players.find((p) => p.uid === 'bot-1').answered, false);
    assert.deepEqual(s.feed.map((e) => e.uid), ['bot-1']);
  });

  test('a refused queue:join returns to home; a stale match sends the player home', () => {
    const refused = run(initialState(me), { type: 'local:queue', payload: { arena: 'ai', difficulty: 'easy' } }, ev('error', { code: 'ARENA_UNAVAILABLE', message: 'x' }));
    assert.equal(refused.screen, 'home');
    assert.equal(refused.toast.code, 'ARENA_UNAVAILABLE');

    const stale = run(initialState(me), found, ev('error', { code: 'MATCH_OVER', message: 'x' }));
    assert.equal(stale.screen, 'home');
    assert.equal(stale.match, null);
  });

  test('the profile at match start is kept, so the result screen can show what changed', () => {
    const before = { level: { level: 4 }, rating: 1200 };
    const after = { level: { level: 5 }, rating: 1200 };
    const s = run(initialState(me), ev('profile:update', before), found, ev('profile:update', after));
    assert.equal(s.profileAtStart.level.level, 4);
    assert.equal(s.profile.level.level, 5);
    assert.equal(s.players[0].characterId, undefined, 'roster fields pass through as sent');
  });

  test('Battle Notes keep each answered question with your pick, the answer, the topic and why', () => {
    const start = (i) => ev('round:start', { roundIndex: i, totalRounds: 12, difficulty: 'easy', damage: 12, question, deadlineAt: 40_000, serverNow: 10_000 });
    const result = (i, correct) =>
      ev('round:result', { roundIndex: i, players: [], eliminated: [], correctOptionId: 'a', explanation: 'Because.', topic: 'stack', you: { correct, points: 0, damage: 0, hp: 100 } });
    let s = run(
      initialState(me),
      found,
      start(0),
      { type: 'local:submit', payload: { optionId: 'b' } },
      result(0, false),
      result(0, false), // a duplicate result never doubles a note
      start(1),
      result(1, false), // no answer given: still a note, with no pick
    );
    assert.equal(s.notes.length, 2);
    assert.deepEqual(
      { picked: s.notes[0].picked, correct: s.notes[0].correct, answer: s.notes[0].correctOptionId, topic: s.notes[0].topic, why: s.notes[0].explanation },
      { picked: 'b', correct: false, answer: 'a', topic: 'stack', why: 'Because.' },
    );
    assert.equal(s.notes[1].picked, null);
    assert.equal(s.notes[0].question.prompt, 'Q?');

    s = run(s, ev('match:end', { void: false }));
    assert.equal(s.notes.length, 2, 'notes survive to the result screen');
    s = run(s, found);
    assert.equal(s.notes.length, 0, 'a new match starts a fresh notebook');
  });

  test('a spectator result (no `you`) adds no note; arenas:status is stored', () => {
    const s = run(
      initialState(me),
      ev('arenas:status', { arenas: [{ id: 'dsa', difficulties: ['easy'] }] }),
      found,
      ev('round:start', { roundIndex: 0, totalRounds: 12, difficulty: 'easy', damage: 12, question, deadlineAt: 40_000, serverNow: 10_000 }),
      ev('round:result', { roundIndex: 0, players: [], eliminated: [] }),
    );
    assert.equal(s.notes.length, 0);
    assert.deepEqual(s.arenas, [{ id: 'dsa', difficulties: ['easy'] }]);
  });

  test('queue status never pulls a player out of a live match', () => {
    const s = run(initialState(me), found, ev('queue:status', { position: 1, elapsedMs: 0, searchWidth: 100 }));
    assert.equal(s.screen, 'match');
  });
});

describe('leaving a match', () => {
  test('Duo/Squad: leaving while your team plays on has no placement yet', () => {
    assert.equal(leftMessage({ placement: null, penalty: { xp: 50, rating: 0 } }), 'You left the match. Your team plays on. You lose 50 XP when it ends.');
    assert.equal(leftMessage({ placement: null, penalty: null }), 'You left the match. Your team plays on.');
  });

  test('match:left takes you home with a toast that says what it cost', () => {
    const s = run(initialState(me), found, ev('match:left', { matchId: 'm1', placement: 8, totalPlayers: 8, penalty: { xp: 50, rating: 20 } }));
    assert.equal(s.screen, 'home');
    assert.equal(s.match, null);
    assert.equal(s.toast.message, 'You left the match and were placed #8. You lose 50 XP and 20 rating when it ends.');
  });

  test('no rating line when rating could not move, and no penalty once you were out', () => {
    assert.equal(leftMessage({ placement: 5, penalty: { xp: 50, rating: 0 } }), 'You left the match and were placed #5. You lose 50 XP when it ends.');
    assert.equal(leftMessage({ placement: 3, penalty: null }), 'You left the match. Your #3 finish still counts.');
  });

  test('a match:left for some other match is ignored', () => {
    const s = run(initialState(me), found, ev('match:left', { matchId: 'old', placement: 2, penalty: null }));
    assert.equal(s.screen, 'match');
  });

  test('the chosen language rides along from match:found', () => {
    const s = run(initialState(me), ev('match:found', { ...found.payload, language: 'cpp' }));
    assert.equal(s.match.language, 'cpp');
  });
});

describe('friends', () => {
  const me = { uid: '100000001', username: 'me' };
  const lists = (over = {}) => ({ friends: [], incoming: [], outgoing: [], ...over });
  const card = (uid, extra = {}) => ({ uid, username: `p${uid.slice(-2)}`, characterId: 'kernel', level: 1, rating: 1200, ...extra });

  test('a friends:update replaces the lists, and its notice becomes an info toast', () => {
    let s = initialState(me);
    s = matchReducer(s, { type: S.FRIENDS_UPDATE, payload: { ...lists({ incoming: [card('100000002')] }), notice: { kind: 'request', username: 'p02' } }, receivedAt: 1 });
    assert.equal(s.friends.incoming.length, 1);
    assert.equal(s.friends.notice, undefined, 'the notice is not stored in the lists');
    assert.deepEqual([s.toast.kind, s.toast.message], ['info', 'p02 sent you a friend request.']);
  });

  test('presence changes one friend', () => {
    let s = matchReducer(initialState(me), { type: S.FRIENDS_UPDATE, payload: lists({ friends: [card('100000002', { status: 'online' }), card('100000003', { status: 'online' })] }) });
    s = matchReducer(s, { type: S.FRIEND_PRESENCE, payload: { uid: '100000003', status: 'in-match' } });
    assert.deepEqual(s.friends.friends.map((f) => f.status), ['online', 'in-match']);
  });

  test('a late answer to an older search is ignored, and the card follows relation changes', () => {
    let s = matchReducer(initialState(me), { type: 'local:friendSearch', payload: { uid: '100000005' } });
    s = matchReducer(s, { type: S.FRIEND_SEARCH_RESULT, payload: { uid: '100000004', player: card('100000004', { relation: 'none' }) } });
    assert.equal(s.friendSearch.pending, true);
    s = matchReducer(s, { type: S.FRIEND_SEARCH_RESULT, payload: { uid: '100000005', player: card('100000005', { relation: 'none' }) } });
    assert.equal(s.friendSearch.player.relation, 'none');
    s = matchReducer(s, { type: S.FRIENDS_UPDATE, payload: lists({ outgoing: [card('100000005')] }) });
    assert.equal(s.friendSearch.player.relation, 'outgoing');
  });

  test('a refused search stops waiting', () => {
    let s = matchReducer(initialState(me), { type: 'local:friendSearch', payload: { uid: '100000005' } });
    s = matchReducer(s, { type: S.ERROR, payload: { code: 'RATE_LIMITED', message: 'Slow down' } });
    assert.equal(s.friendSearch, null);
    assert.equal(s.toast.code, 'RATE_LIMITED');
  });

  test('recent players: loading keeps the old list, the answer replaces it, a refusal stops waiting', () => {
    let s = matchReducer(initialState(me), { type: 'local:recent' });
    assert.deepEqual(s.recent, { players: [], pending: true });
    s = matchReducer(s, { type: S.RECENT_PLAYERS, payload: { players: [card('100000002', { lastPlayedAt: 5, arena: 'dsa' })] } });
    assert.deepEqual([s.recent.pending, s.recent.players.length], [undefined, 1]);
    s = matchReducer(s, { type: 'local:recent' });
    assert.deepEqual([s.recent.pending, s.recent.players.length], [true, 1], 'the old list stays up while reloading');
    s = matchReducer(s, { type: S.ERROR, payload: { code: 'RATE_LIMITED', message: 'Slow down' } });
    assert.deepEqual(s.recent, { players: s.recent.players });
    assert.equal(s.recent.players.length, 1);
  });

  test('saved notes: the newest page replaces, older pages append, a refusal stops waiting', () => {
    const page = (ids) => ids.map((id) => ({ matchId: id, arena: 'dsa', mode: 'solo', endedAt: 1, notes: [] }));
    let s = matchReducer(initialState(me), { type: 'local:notes', payload: {} });
    assert.deepEqual(s.savedNotes, { matches: [], next: null, pending: true });
    s = matchReducer(s, { type: S.NOTES, payload: { matches: page(['m3', 'm2']), from: null, next: 2000 } });
    assert.deepEqual(s.savedNotes, { matches: page(['m3', 'm2']), next: 2000 });
    s = matchReducer(s, { type: 'local:notes', payload: { before: 2000 } });
    assert.equal(s.savedNotes.pending, true);
    s = matchReducer(s, { type: S.NOTES, payload: { matches: page(['m1']), from: 2000, next: null } });
    assert.deepEqual(s.savedNotes.matches.map((m) => m.matchId), ['m3', 'm2', 'm1']);
    assert.equal(s.savedNotes.next, null);
    s = matchReducer(s, { type: 'local:notes', payload: {} });
    assert.equal(s.savedNotes.matches.length, 3, 'the old pages stay up while reloading');
    s = matchReducer(s, { type: S.NOTES, payload: { matches: page(['m4']), from: null, next: null } });
    assert.deepEqual(s.savedNotes.matches.map((m) => m.matchId), ['m4'], 'a fresh first page replaces');
    s = matchReducer(s, { type: 'local:notes', payload: {} });
    s = matchReducer(s, { type: S.ERROR, payload: { code: 'RATE_LIMITED', message: 'Slow down' } });
    assert.equal(s.savedNotes.pending, undefined);
    assert.equal(s.savedNotes.matches.length, 1);
  });
});

describe('placement test and skill map', () => {
  const step = (n, extra = {}) => ({ arena: 'dsa', step: n, steps: 10, chapter: { title: 'Linked lists', level: 4 }, question: { prompt: 'q', options: [{ id: 'a', text: '1' }] }, answerInMs: 30_000, strikes: 0, passedLevel: null, ...extra });

  test('start, step, pick once, reveal, done, close', () => {
    let s = matchReducer(initialState(me), { type: 'local:placementStart', payload: { arena: 'dsa' } });
    assert.deepEqual(s.placement, { arena: 'dsa', pending: true });
    s = matchReducer(s, ev(S.PLACEMENT_STEP, step(0), 5_000));
    assert.equal(s.placement.deadlineAt, 35_000, 'the deadline is local time');
    assert.equal(s.placement.pending, undefined);
    s = matchReducer(s, { type: 'local:placementPick', payload: { optionId: 'a' } });
    s = matchReducer(s, { type: 'local:placementPick', payload: { optionId: 'b' } });
    assert.equal(s.placement.picked, 'a', 'one answer per step');
    s = matchReducer(s, ev(S.PLACEMENT_REVEAL, { step: 0, picked: 'a', correct: true, correctOptionId: 'a', strikes: 0, passedLevel: 4, done: false }));
    assert.equal(s.placement.reveal.passedLevel, 4);
    s = matchReducer(s, ev(S.PLACEMENT_STEP, step(1, { passedLevel: 4 })));
    assert.deepEqual([s.placement.step, s.placement.picked, s.placement.reveal], [1, null, null]);
    s = matchReducer(s, ev(S.PLACEMENT_DONE, { arena: 'dsa', level: 4, previous: 0, chapter: 'Linked lists', retakeInMs: 1 }));
    assert.equal(s.placement.done.level, 4);
    assert.equal(s.placement.step, 1, 'the last step stays for its reveal');
    s = matchReducer(s, { type: 'local:placementClose' });
    assert.equal(s.placement, null);
  });

  test('a refused start clears the test; a refused skill load keeps the old map', () => {
    let s = matchReducer(initialState(me), { type: 'local:placementStart', payload: { arena: 'dsa' } });
    s = matchReducer(s, { type: S.ERROR, payload: { code: 'PLACEMENT_COOLDOWN', message: 'later' } });
    assert.equal(s.placement, null);
    s = matchReducer(s, ev(S.SKILLS, { matches: 2, arenas: [{ arena: 'dsa', topics: [{ topic: 'loops', right: 1, total: 2 }] }] }));
    s = matchReducer(s, { type: 'local:skills' });
    assert.equal(s.skills.pending, true);
    assert.equal(s.skills.arenas.length, 1, 'the old map stays up while reloading');
    s = matchReducer(s, { type: S.ERROR, payload: { code: 'RATE_LIMITED', message: 'Slow down' } });
    assert.deepEqual(s.skills, { matches: 2, arenas: [{ arena: 'dsa', topics: [{ topic: 'loops', right: 1, total: 2 }] }] });
  });
});

describe('practice', () => {
  const step = (n) => ({ kind: 'chapter', arena: 'dsa', title: 'Basics', step: n, steps: 2, right: 0, question: { prompt: 'q', options: [{ id: 'a', text: '1' }] } });

  test('keeps the request for "Again"; one pick per step; summary after the last reveal', () => {
    const request = { kind: 'chapter', arena: 'dsa', chapter: 0 };
    let s = matchReducer(initialState(me), { type: 'local:practiceStart', payload: request });
    assert.deepEqual(s.practice, { request, pending: true });
    s = matchReducer(s, ev(S.PRACTICE_STEP, step(0)));
    assert.deepEqual([s.practice.request, s.practice.pending, s.practice.picked], [request, undefined, null]);
    s = matchReducer(s, { type: 'local:practicePick', payload: { optionId: 'a' } });
    s = matchReducer(s, { type: 'local:practicePick', payload: { optionId: 'b' } });
    assert.equal(s.practice.picked, 'a');
    s = matchReducer(s, ev(S.PRACTICE_REVEAL, { step: 0, picked: 'a', correct: true, correctOptionId: 'a', right: 1, done: true }));
    s = matchReducer(s, ev(S.PRACTICE_DONE, { kind: 'chapter', arena: 'dsa', title: 'Basics', right: 1, total: 1, missed: [] }));
    assert.equal(s.practice.done.right, 1);
    assert.equal(s.practice.showSummary, undefined, 'the last explanation stays up until it is read');
    s = matchReducer(s, { type: 'local:practiceSummary' });
    assert.equal(s.practice.showSummary, true);
    s = matchReducer(s, { type: 'local:practiceClose' });
    assert.equal(s.practice, null);
  });

  test('a refused start (no mistakes) clears it', () => {
    let s = matchReducer(initialState(me), { type: 'local:practiceStart', payload: { kind: 'mistakes' } });
    s = matchReducer(s, { type: S.ERROR, payload: { code: 'NO_MISTAKES', message: 'none' } });
    assert.equal(s.practice, null);
  });
});

describe('party', () => {
  const me = { uid: '100000001', username: 'me' };
  const view = { id: 'p1', leader: '100000002', members: [{ uid: '100000002', username: 'lead' }, { uid: '100000001', username: 'me' }], invited: [] };

  test('an invite gets a local expiry, and joining that party clears it', () => {
    let s = matchReducer(initialState(me), { type: S.PARTY_INVITED, payload: { partyId: 'p1', from: { uid: '100000002', username: 'lead' }, size: 1, expiresInMs: 60_000 }, receivedAt: 1_000 });
    assert.equal(s.partyInvites[0].expiresAt, 61_000);
    s = matchReducer(s, { type: S.PARTY_UPDATE, payload: { party: view } });
    assert.deepEqual(s.partyInvites, []);
    assert.equal(s.party.leader, '100000002');
  });

  test('a cancelled party search goes home with a reason', () => {
    let s = matchReducer(initialState(me), { type: S.QUEUE_STATUS, payload: { position: 1, elapsedMs: 0, searchWidth: 100 }, receivedAt: 1 });
    assert.equal(s.screen, 'queue');
    s = matchReducer(s, { type: S.QUEUE_CANCELLED, payload: { by: 'lead' }, receivedAt: 2 });
    assert.equal(s.screen, 'home');
    assert.equal(s.toast.message, 'lead cancelled the search.');
  });

  test('kicked out: the party is gone and a toast says who did it', () => {
    let s = matchReducer(initialState(me), { type: S.PARTY_UPDATE, payload: { party: view } });
    s = matchReducer(s, { type: S.PARTY_UPDATE, payload: { party: null, kickedBy: 'lead' }, receivedAt: 5 });
    assert.equal(s.party, null);
    assert.equal(s.toast.message, 'lead removed you from the party.');
  });
});

describe('sounds', () => {
  test('each event maps to the sound it deserves', async () => {
    const { soundFor } = await import('../src/lib/sound.js');
    const me = '100000001';
    assert.equal(soundFor('round:result', { you: { correct: true } }, me), 'correct');
    assert.equal(soundFor('round:result', { you: { correct: false } }, me), 'wrong');
    assert.equal(soundFor('round:result', {}, me), null, 'spectators hear nothing');
    assert.equal(soundFor('player:eliminated', { uid: me }, me), 'eliminated');
    assert.equal(soundFor('player:eliminated', { uid: 'bot-1' }, me), 'knockout');
    assert.equal(soundFor('match:end', { you: { placement: 1 } }, me), 'victory');
    assert.equal(soundFor('match:end', { you: { placement: 3 } }, me), 'matchEnd');
    assert.equal(soundFor('friends:update', { friends: [] }, me), null);
    assert.equal(soundFor('friends:update', { notice: { kind: 'request', username: 'x' } }, me), 'notify');
    assert.equal(soundFor('answer:ack', {}, me), null);
  });
});

describe('leaderboards and profiles', () => {
  const me = { uid: '100000001', username: 'me' };
  test('boards are kept per board; a profile answer for another uid is ignored', () => {
    let s = matchReducer(initialState(me), { type: S.LEADERBOARD, payload: { board: 'level', scope: 'region', entries: [{ uid: 'x', position: 1 }], you: null } });
    s = matchReducer(s, { type: S.LEADERBOARD, payload: { board: 'rank', scope: 'friends', entries: [], you: null } });
    assert.equal(s.leaderboards['region:level'].entries.length, 1);
    assert.deepEqual(s.leaderboards['friends:rank'].entries, []);
    assert.equal(s.leaderboards['region:rank'], undefined, 'friends and region are kept apart');
    s = matchReducer(s, { type: 'local:openProfile', payload: { uid: '100000009' } });
    s = matchReducer(s, { type: S.PROFILE_VIEW, payload: { uid: '100000008', player: { uid: '100000008' } } });
    assert.equal(s.profileView.pending, true);
    s = matchReducer(s, { type: S.PROFILE_VIEW, payload: { uid: '100000009', player: { uid: '100000009', username: 'z' } } });
    assert.equal(s.profileView.player.username, 'z');
  });
});

describe('Friends Cup', () => {
  const me = { uid: '100000001', username: 'me' };
  test('cup:update turns the gap into local time; joining removes that cup invite', () => {
    let s = matchReducer(initialState(me), { type: S.CUP_INVITED, payload: { cupId: 'c1', from: { uid: '2' }, arena: 'dsa', size: 1, expiresInMs: 60_000 }, receivedAt: 1_000 });
    assert.equal(s.cupInvites[0].expiresAt, 61_000);
    s = matchReducer(s, { type: S.CUP_UPDATE, payload: { cup: { id: 'c1', status: 'running', nextRoundInMs: 20_000 } }, receivedAt: 5_000 });
    assert.equal(s.cup.nextRoundAt, 25_000);
    assert.deepEqual(s.cupInvites, []);
    s = matchReducer(s, { type: S.CUP_UPDATE, payload: { cup: null }, receivedAt: 6_000 });
    assert.equal(s.cup, null);
  });
});

describe('online counter', () => {
  test('the latest numbers from the server replace the old ones', () => {
    const s = run(initialState(me), ev(S.ONLINE, { online: 3, inMatch: 2, searching: 0 }), ev(S.ONLINE, { online: 4, inMatch: 2, searching: 1 }));
    assert.deepEqual(s.online, { online: 4, inMatch: 2, searching: 1 });
  });
});
