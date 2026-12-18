import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { LEAVE_XP_PENALTY } from '@firetech/shared/constants';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { startHarness } from './harness.js';

let h;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.stop();
});

describe('Exit button over real sockets', () => {
  test('the leaver is out at once, can queue again, and hears nothing more from the old match', async () => {
    const ana = await h.player('100000081', 'ana');
    const ben = await h.player('100000082', 'ben');
    const { found } = await h.startMatch([ana, ben]);

    ana.socket.emit(C.MATCH_LEAVE, { matchId: found.matchId });
    const left = await ana.inbox.waitFor(S.MATCH_LEFT);
    assert.equal(left.matchId, found.matchId);
    assert.equal(left.penalty.xp, LEAVE_XP_PENALTY);
    assert.equal(left.penalty.rating, 0, 'a bot-filled casual match never moves rating');
    const seen = await ben.inbox.waitFor(S.PLAYER_ELIMINATED, (e) => e.uid === ana.uid);
    assert.equal(seen.reason, 'left');
    assert.equal(h.app.service.matchIdFor(ana.uid), null);

    // Free to search again straight away, while the old match plays on.
    ana.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', difficulty: 'easy' });
    await ana.inbox.waitFor(S.QUEUE_STATUS);

    // The old match carries on for ben; ana's sockets have left its room.
    h.tick(31_000);
    await ben.inbox.waitFor(S.ROUND_RESULT);
    assert.ok(await ana.inbox.none(S.ROUND_RESULT), 'no round results from the match ana left');
    assert.ok(await ana.inbox.none(S.PLAYER_ELIMINATED));

    // A rejoin attempt (say, from a stale tab) is refused.
    ana.socket.emit(C.MATCH_REJOIN, { matchId: found.matchId });
    const err = await ana.inbox.waitFor(S.ERROR);
    assert.equal(err.code, 'MATCH_OVER', 'the client forgets the match on MATCH_OVER');
  });

  test('leave needs a valid matchId and a match you are in', async () => {
    const p = await h.player('100000083', 'cyd');
    p.socket.emit(C.MATCH_LEAVE, {});
    assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'INVALID_PAYLOAD');
    p.socket.emit(C.MATCH_LEAVE, { matchId: 'nope' });
    assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'MATCH_OVER');
  });
});

describe('choosing a language', () => {
  test('the server lists each arena’s languages; DSA offers Python, JavaScript, C++ and Java', async () => {
    const p = await h.player('100000084', 'dia');
    const { arenas } = await p.inbox.waitFor(S.ARENAS_STATUS);
    const byId = Object.fromEntries(arenas.map((a) => [a.id, a.languages]));
    assert.deepEqual(byId.dsa, ['python', 'javascript', 'cpp', 'java']);
    assert.deepEqual(byId.development, ['javascript']);
    assert.deepEqual(byId.ai, ['python']);
  });

  test('a C++ player gets C++ code (and language-free concept questions) only', async () => {
    const p = await h.player('100000085', 'eli');
    await p.inbox.waitFor(S.ARENAS_STATUS);
    p.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', difficulty: 'medium', language: 'cpp' });
    await p.inbox.waitFor(S.QUEUE_STATUS);
    h.clock.advance(46_000);
    h.app.service.tickQueues();
    const found = await p.inbox.waitFor(S.MATCH_FOUND);
    assert.equal(found.language, 'cpp');

    assert.ok(found.players.some((x) => x.isBot), 'bots filled the seats');
    p.socket.emit(C.MATCH_READY, { matchId: found.matchId });
    const countdown = await p.inbox.waitFor(S.MATCH_COUNTDOWN);
    h.tick(countdown.startsAt - h.clock.now());
    const languages = new Set();
    for (let round = 0; round < 6; round++) {
      const start = await p.inbox.waitFor(S.ROUND_START);
      languages.add(start.question.language);
      p.socket.emit(C.ANSWER_SUBMIT, {
        matchId: found.matchId,
        roundIndex: start.roundIndex,
        optionId: h.oracle.optionsFor(start.question).correct ?? start.question.options[0].id,
      });
      await p.inbox.waitFor(S.ANSWER_ACK);
      h.tick(31_000); // bots answer on the engine clock; the window closes
      await p.inbox.waitFor(S.ROUND_RESULT);
      h.tick(5_000);
    }
    assert.ok([...languages].every((l) => l === 'cpp' || l === null), `got ${[...languages]}`);
    assert.ok(languages.has('cpp'));
  });

  test('a language the arena does not offer is refused', async () => {
    const p = await h.player('100000086', 'fay');
    p.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'development', difficulty: 'easy', language: 'java' });
    assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'LANGUAGE_UNAVAILABLE');
    p.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', difficulty: 'easy', language: 'cobol' });
    assert.equal((await p.inbox.waitFor(S.ERROR)).code, 'INVALID_PAYLOAD');
  });
});
