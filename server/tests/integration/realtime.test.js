import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { ANSWER_GRACE_MS, REVEAL_MS, MATCHMAKING } from '@firetech/shared/constants';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S, INTERNAL_EVENTS } from '@firetech/shared/events';
import { startHarness } from './harness.js';

let h;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.stop();
});

describe('a full match over real sockets', () => {
  test('two humans and eight backfilled bots (a full Solo lobby of ten) play to the end; nothing leaks; one summary is written', async () => {
    const ana = await h.player('100000001', 'ana');
    const ben = await h.player('100000002', 'ben');
    const humans = [ana, ben];

    const found = await h.formMatch(humans);
    assert.equal(found.players.length, 10, 'two humans plus eight bots');
    assert.deepEqual(found.botFlags.filter(Boolean).length, 8, 'bots are labelled');

    for (const p of humans) p.socket.emit(C.MATCH_READY, { matchId: found.matchId });
    const [countdown] = await Promise.all(humans.map((p) => p.inbox.waitFor(S.MATCH_COUNTDOWN)));
    h.tick(countdown.startsAt - h.clock.now());

    // ana always answers wrong, ben always right: ana is eliminated, ben survives to the end.
    const strategy = { [ana.uid]: 'wrong', [ben.uid]: 'correct' };
    let alive = new Set(humans.map((p) => p.uid));
    let ended = false;

    for (let round = 0; !ended && round < 12; round++) {
      const live = humans.filter((p) => alive.has(p.uid));
      const starts = await Promise.all(live.map((p) => p.inbox.waitFor(S.ROUND_START)));

      for (const [i, p] of live.entries()) {
        const start = starts[i];
        assert.equal(start.roundIndex, round);
        assert.ok(!JSON.stringify(start).includes('correctOptionId'), 'round:start never carries the answer');
        assert.equal(start.question.id, undefined, 'question ids are never sent');

        const pick = h.oracle.optionsFor(start.question)[strategy[p.uid]];
        assert.ok(pick, 'oracle recognised the question');
        p.socket.emit(C.ANSWER_SUBMIT, { matchId: found.matchId, roundIndex: round, optionId: pick, clientSentAt: 0 });
        const ack = await p.inbox.waitFor(S.ANSWER_ACK);
        assert.deepEqual(ack, { roundIndex: round, received: true }, 'the ack carries no verdict');
      }

      h.tick(starts[0].deadlineAt + ANSWER_GRACE_MS - h.clock.now());
      const results = await Promise.all(live.map((p) => p.inbox.waitFor(S.ROUND_RESULT)));
      for (const r of results) {
        assert.ok(r.correctOptionId, 'the answer exists client-side only after the round closes');
        assert.equal(typeof r.topic, 'string', 'the topic for Battle Notes arrives with the result');
        assert.notEqual(r.topic, 'sample');
      }
      alive = new Set(results[0].players.filter((p) => p.alive && !p.isBot).map((p) => p.uid));

      h.tick(REVEAL_MS);
      ended = h.app.service.matchIdFor(ben.uid) === null;
    }

    const [anaEnd, benEnd] = await Promise.all(humans.map((p) => p.inbox.waitFor(S.MATCH_END)));
    assert.equal(anaEnd.void, false);
    assert.equal(benEnd.you.placement, 1);
    assert.ok(anaEnd.you.placement > 1);
    assert.equal(benEnd.you.ratingAfter, benEnd.you.ratingBefore, 'bot matches never move rating');
    assert.ok(benEnd.mvp, 'a finished match names an MVP');
    assert.deepEqual(anaEnd.mvp, benEnd.mvp, 'the same MVP for everyone');
    assert.notEqual(benEnd.mvp.uid, ana.uid, 'no points, no MVP');
    assert.ok(benEnd.mvp.score > 0 && typeof benEnd.mvp.characterId === 'string');
    const benProfileUpdate = await ben.inbox.waitFor(S.PROFILE_UPDATE, (p) => p.xp > 0);
    assert.equal(benProfileUpdate.xp, benEnd.you.xp, 'the fresh profile arrives right after the match');

    for (const p of humans) {
      const leaked = p.inbox.all.filter((e) => Object.values(INTERNAL_EVENTS).includes(e.type));
      assert.equal(leaked.length, 0, 'snapshots and summaries never reach a client');
    }

    await h.app.service.flush();
    assert.equal(h.persistence.summaries.length, 1, 'exactly one summary per match');
    assert.equal(h.persistence.snapshots.size, 0, 'the snapshot is deleted when the match ends');
    const benProfile = h.profiles.get(ben.uid);
    assert.equal(benProfile.matchesPlayed, 1);
    assert.equal(benProfile.wins, 1);
    const mvpUid = h.persistence.summaries[0].mvp;
    assert.equal(mvpUid, benEnd.mvp.isBot ? null : benEnd.mvp.uid, 'the summary names a human MVP, never a bot');
    if (mvpUid) assert.equal(h.profiles.get(mvpUid).mvps, 1, 'the MVP count goes up');
    assert.ok(benProfile.xp > 0);
    assert.equal(h.app.service.liveMatches, 0);

    await h.app.siteStats.flush();
    const [today] = await h.app.siteStats.repo.recent(1);
    assert.deepEqual([today.players, today.matches], [2, 1], 'daily stats: two players, one finished match');
  });
});

describe('characters, ranks and profiles', () => {
  test('a player gets their profile on connect, with rank and level progress', async () => {
    const p = await h.player('100000031', 'lena');
    const profile = await p.inbox.waitFor(S.PROFILE_UPDATE);
    assert.equal(profile.uid, p.uid);
    assert.equal(profile.characterId, 'kernel');
    assert.equal(profile.rank.label, 'Silver I', 'everyone starts at 1200');
    assert.equal(profile.rank.to, 1250, 'next division boundary is Gold III');
    assert.equal(profile.level.level, 0, 'everyone starts at level 0');
    assert.equal(profile.blocked, undefined, 'internal fields stay on the server');

    const { arenas } = await p.inbox.waitFor(S.ARENAS_STATUS);
    assert.deepEqual(
      arenas.map((a) => a.id),
      ['dsa', 'core-cs', 'development', 'debugging', 'ai', 'system-design', 'cybersecurity', 'mixed-tech'],
      'an arena opens once the bank can run it',
    );
    for (const a of arenas) assert.ok(a.tiers.includes('starter'), `${a.id} runs the Starter tier`);
  });

  test('a chosen character rides into the match roster; locked characters are refused', async () => {
    const a = await h.player('100000032', 'mira');
    const b = await h.player('100000033', 'noor');

    a.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', characterId: 'nibble' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'CHARACTER_LOCKED', 'Nibble unlocks at level 20');

    a.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', characterId: 'pixel' });
    b.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', characterId: 'cipher' });
    await Promise.all([a, b].map((p) => p.inbox.waitFor(S.QUEUE_STATUS)));
    h.clock.advance(20_000);
    h.app.service.tickQueues();

    const found = await a.inbox.waitFor(S.MATCH_FOUND);
    const byUid = Object.fromEntries(found.players.map((p) => [p.uid, p]));
    assert.equal(byUid[a.uid].characterId, 'pixel');
    assert.equal(byUid[b.uid].characterId, 'cipher');
    assert.equal(byUid[a.uid].rating, 1200);
    for (const bot of found.players.filter((p) => p.isBot)) assert.ok(bot.characterId, 'bots get a character too');
    assert.equal(h.profiles.get(a.uid).characterId, 'pixel', 'the choice is remembered');
  });
});

describe('the gateway rejects what it should', () => {
  test('a connection without valid identity is refused at the handshake', async () => {
    const { ready } = h.connect(null, null, { auth: { devUid: 'not-a-uid', username: 'x' } });
    await assert.rejects(ready, /UNAUTHENTICATED/);
  });

  test('malformed, unknown-key and out-of-scope requests get stable error codes', async () => {
    const p = await h.player('100000003', 'cara');
    const expectError = async (event, payload, code) => {
      p.socket.emit(event, payload);
      const err = await p.inbox.waitFor(S.ERROR);
      assert.equal(err.code, code, `${event} ${JSON.stringify(payload)}`);
      assert.equal(typeof err.message, 'string');
    };

    await expectError(C.QUEUE_JOIN, { mode: 'solo' }, 'INVALID_PAYLOAD'); // no arena
    await expectError(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', uid: '1' }, 'INVALID_PAYLOAD');
    await expectError(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', difficulty: 'hard' }, 'INVALID_PAYLOAD'); // the level decides, not the client
    await expectError(C.QUEUE_JOIN, { mode: 'duo', arena: 'dsa', ranked: true }, 'RANKED_SOLO_ONLY');
    // ARENA_UNAVAILABLE: every arena is open now; the guard is covered in cup-service.test.js
    await expectError(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', ranked: true }, 'LEVEL_TOO_LOW');
    await expectError(C.QUEUE_LEAVE, {}, 'NOT_QUEUED');
    await expectError(C.ANSWER_SUBMIT, { matchId: 'm', roundIndex: 0, optionId: 'a' }, 'MATCH_OVER');

    p.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa' });
    await p.inbox.waitFor(S.QUEUE_STATUS);
    await expectError(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa' }, 'ALREADY_QUEUED');
  });

  test('a flood of events is rate limited per socket', async () => {
    const p = await h.player('100000004', 'dev');
    for (let i = 0; i < 30; i++) p.socket.emit(C.QUEUE_LEAVE, {});
    await new Promise((r) => setTimeout(r, 150));
    const codes = p.inbox.all.filter((e) => e.type === S.ERROR).map((e) => e.payload.code);
    assert.equal(codes.length, 30);
    assert.equal(codes.filter((c) => c === 'RATE_LIMITED').length, 10, 'capacity 20, no refill while the clock is frozen');
  });

  test('a player cannot act in a match they are not part of', async () => {
    const [a, b] = [await h.player('100000005', 'eve'), await h.player('100000006', 'fin')];
    const { found } = await h.startMatch([a, b]);
    const outsider = await h.player('100000007', 'gus');
    outsider.socket.emit(C.MATCH_REJOIN, { matchId: found.matchId });
    assert.equal((await outsider.inbox.waitFor(S.ERROR)).code, 'MATCH_OVER');
    a.socket.emit(C.MATCH_REJOIN, { matchId: 'someone-elses-match' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'NOT_A_PARTICIPANT');
  });
});

describe('disconnection', () => {
  test('a dropped player is shown as disconnected, rejoins from a new socket and gets the live round back', async () => {
    const a = await h.player('100000011', 'hana');
    const b = await h.player('100000012', 'ivan');
    const { found, starts } = await h.startMatch([a, b]);

    a.socket.disconnect();
    const lost = await b.inbox.waitFor(S.PLAYER_CONNECTION, (p) => p.uid === a.uid);
    assert.equal(lost.connected, false);

    const a2 = await h.player('100000011', 'hana');
    a2.socket.emit(C.MATCH_REJOIN, { matchId: found.matchId });
    const state = await a2.inbox.waitFor(S.MATCH_STATE);
    assert.equal(state.phase, 'ROUND_ACTIVE');
    assert.equal(state.round.roundIndex, 0);
    assert.deepEqual(state.round.question, starts[0].question, 'the same question, in the same option order');
    assert.equal(state.round.deadlineAt, starts[0].deadlineAt, 'the true remaining time, not a fresh timer');
    assert.ok(!JSON.stringify(state).includes('correctOptionId'));

    const back = await b.inbox.waitFor(S.PLAYER_CONNECTION, (p) => p.uid === a.uid);
    assert.equal(back.connected, true);

    // The rejoined socket is back in the match room and can answer.
    const pick = h.oracle.optionsFor(state.round.question).correct;
    a2.socket.emit(C.ANSWER_SUBMIT, { matchId: found.matchId, roundIndex: 0, optionId: pick });
    await a2.inbox.waitFor(S.ANSWER_ACK);
    await b.inbox.waitFor(S.PLAYER_ANSWERED, (p) => p.uid === a.uid);
  });

  test('closing one of two tabs does not count as leaving', async () => {
    const a = await h.player('100000021', 'jay');
    const b = await h.player('100000022', 'kim');
    await h.startMatch([a, b]);

    const secondTab = await h.player('100000021', 'jay');
    secondTab.socket.disconnect();
    assert.ok(await b.inbox.none(S.PLAYER_CONNECTION), 'no disconnect shown while another tab is open');
  });
});

describe('online counter', () => {
  test('real players and tabs: a player with two tabs is one; bots never count; sent only when it changes', async () => {
    const ana = await h.player('100000501', 'ana');
    assert.deepEqual(await ana.inbox.waitFor(S.ONLINE), { online: 1, inMatch: 0, searching: 0 });
    const ben = await h.player('100000502', 'ben');
    const benTab2 = await h.player('100000502', 'ben');
    assert.deepEqual(await benTab2.inbox.waitFor(S.ONLINE), { online: 2, inMatch: 0, searching: 0 });
    assert.equal(h.app.broadcastOnline(), true);
    assert.deepEqual(await ana.inbox.waitFor(S.ONLINE), { online: 2, inMatch: 0, searching: 0 });
    assert.equal(h.app.broadcastOnline(), false, 'nothing changed: nothing sent');

    ben.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa' });
    await ben.inbox.waitFor(S.QUEUE_STATUS);
    h.app.broadcastOnline();
    assert.deepEqual(await ana.inbox.waitFor(S.ONLINE), { online: 2, inMatch: 0, searching: 1 });
    h.clock.advance(MATCHMAKING.HARD_START_MS);
    h.app.service.tickQueues(); // alone: filled with bots
    await ben.inbox.waitFor(S.MATCH_FOUND);
    h.app.broadcastOnline();
    assert.deepEqual(await ana.inbox.waitFor(S.ONLINE), { online: 2, inMatch: 1, searching: 0 });

    benTab2.socket.disconnect();
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(h.app.onlineNow().online, 2, 'ben still has a tab open');
    ben.socket.disconnect();
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(h.app.onlineNow().online, 1);
  });
});

