import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchReducer, initialState } from '../src/realtime/matchReducer.js';
import { warLine, warBlocker, warCountdown, teamText, recordText, warVersus } from '../src/features/campus/warText.js';
import { SERVER_EVENTS as S } from '@firetech/shared/events';

const me = { uid: '100000001', username: 'ana' };
const ev = (type, payload, receivedAt = 1_000) => ({ type, payload, receivedAt });
const run = (state, ...actions) => actions.reduce(matchReducer, state);

test('war status turns durations into local times; the match keeps its colleges across a rejoin', () => {
  let s = run(
    initialState(me),
    ev(S.WAR_STATUS, { day: '2026-12-27', phase: 'open', startsInMs: 60_000, joinOpensInMs: 0, endsInMs: 1_260_000, teamSize: 5, players: 7, colleges: 2, season: '2026-Q4', standings: [] }),
    ev(S.WAR_ENTRY, { day: '2026-12-27', college: 'nitk.ac.in', joined: true, collegeJoined: 3, state: 'joined', opponent: null, won: null }),
  );
  assert.deepEqual([s.war.startsAt, s.war.endsAt, s.war.startsInMs], [61_000, 1_261_000, undefined]);
  assert.equal(s.warEntry.collegeJoined, 3);

  const colleges = { 'team-1': 'nitk.ac.in', 'team-2': 'iitb.ac.in' };
  s = run(s, ev(S.MATCH_FOUND, { matchId: 'w1', mode: 'war', arena: 'mixed-tech', difficulty: 'learner', ranked: false, war: { day: '2026-12-27', colleges }, players: [{ uid: me.uid, username: 'ana', team: 'team-1' }] }));
  assert.deepEqual(s.match.war, colleges);
  s = run(s, ev(S.MATCH_STATE, { matchId: 'w1', mode: 'war', arena: 'mixed-tech', difficulty: 'learner', ranked: false, phase: 'LOBBY', serverNow: 1_000, players: [{ uid: me.uid, username: 'ana', team: 'team-1', alive: true, hp: 100, score: 0 }] }));
  assert.deepEqual(s.match.war, colleges, 'a rejoin snapshot keeps them');
  assert.equal(warVersus(colleges, 'team-2'), 'iitb.ac.in vs nitk.ac.in', 'your side first');
});

test('war card text', () => {
  const status = { phase: 'upcoming', startsAt: 3 * 86_400_000 + 5 * 3_600_000, teamSize: 5, colleges: 4 };
  assert.match(warLine(status, null, 0), /^Next war in 3d 5h · joining opens 30 min before/);
  assert.equal(warCountdown(90_000), '1m 30s');
  const open = { ...status, phase: 'open', startsAt: 60_000 };
  assert.match(warLine(open, { joined: true, collegeJoined: 3 }, 0), /You're in! .* 3 of 5 from your college so far: bring 2 more!/);
  assert.equal(teamText(11), '11 from your college joined: 2 teams of 5');
  const live = { ...status, phase: 'live' };
  assert.match(warLine(live, { state: 'done', won: true, opponent: 'iitb.ac.in' }, 0), /Victory! .*iitb\.ac\.in/);
  assert.match(warLine(live, { state: 'bench' }, 0), /sat this one out/);
  assert.match(warLine(live, { state: 'bye' }, 0), /No other college/);
  assert.match(warLine(live, null, 0), /4 colleges at war/);

  assert.match(warBlocker(null), /Verify your college/);
  assert.match(warBlocker({ campus: { college: 'nitk.ac.in' }, rankedMatches: 19 }), /^1 more ranked match and/);
  assert.equal(warBlocker({ campus: { college: 'nitk.ac.in' }, rankedMatches: 20 }), null);
  assert.equal(recordText({ wins: 4, losses: 1 }), '4–1');
});
