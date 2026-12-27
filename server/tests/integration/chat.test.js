import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { xpForLevel, CHAT } from '@firetech/shared/constants';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { startHarness } from './harness.js';

let h;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.stop();
});

async function online(uid, name, level = 0) {
  const p = await h.player(uid, name);
  await p.inbox.waitFor(S.FRIENDS_UPDATE);
  if (level) h.profiles.applyMatchSummary({ void: false, rated: false, players: [{ uid, isBot: false, xp: xpForLevel(level), coins: 0, placement: 2 }] });
  return p;
}

async function befriend(a, b) {
  a.socket.emit(C.FRIEND_REQUEST, { uid: b.uid });
  await b.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.incoming.length > 0);
  b.socket.emit(C.FRIEND_RESPOND, { uid: a.uid, accept: true });
  await a.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.friends.some((f) => f.uid === b.uid));
}

async function party(a, b) {
  await befriend(a, b);
  a.socket.emit(C.PARTY_INVITE, { uid: b.uid });
  const invite = await b.inbox.waitFor(S.PARTY_INVITED);
  b.socket.emit(C.PARTY_RESPOND, { partyId: invite.partyId, accept: true });
  const has = (v) => v.party?.members.some((m) => m.uid === b.uid);
  await a.inbox.waitFor(S.PARTY_UPDATE, has);
  await b.inbox.waitFor(S.PARTY_UPDATE, has);
  b.socket.emit(C.PARTY_READY, { ready: true });
  await a.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.ready.includes(b.uid));
}

/** The party (a leads) queues for a squad and the hard start fills it with bots. */
async function squad(a, b) {
  a.socket.emit(C.QUEUE_JOIN, { mode: 'squad', arena: 'dsa' });
  await a.inbox.waitFor(S.QUEUE_STATUS);
  h.clock.advance(46_000);
  h.app.service.tickQueues();
  const [found] = await Promise.all([a.inbox.waitFor(S.MATCH_FOUND), b.inbox.waitFor(S.MATCH_FOUND)]);
  return found;
}

describe('chat', () => {
  test('party chat: friends type at any level, cleaned, never to outsiders', async () => {
    const a = await online('100000701', 'chatty_a', 3);
    const b = await online('100000702', 'rookie_b');
    const outsider = await online('100000703', 'outsider');
    await party(a, b);

    b.socket.emit(C.CHAT_SEND, { channel: 'party', text: 'hi' });
    assert.equal((await a.inbox.waitFor(S.CHAT_MESSAGE, (m) => m.text)).text, 'hi', 'level 0 types to friends');
    b.socket.emit(C.CHAT_SEND, { channel: 'party', quick: 'good-luck' });
    const quick = await a.inbox.waitFor(S.CHAT_MESSAGE, (m) => m.quick);
    assert.deepEqual([quick.channel, quick.quick, quick.from.username], ['party', 'good-luck', 'rookie_b']);

    a.socket.emit(C.CHAT_SEND, { channel: 'party', text: '  chalo   fuck it, join www.spam.com ' });
    const [toA, toB] = await Promise.all([a.inbox.waitFor(S.CHAT_MESSAGE, (m) => m.text?.startsWith('chalo')), b.inbox.waitFor(S.CHAT_MESSAGE, (m) => m.text?.startsWith('chalo'))]);
    assert.equal(toB.text, 'chalo •••• it, join [link hidden]');
    assert.equal(toB.masked, true);
    assert.equal(toA.id, toB.id);
    assert.ok(await outsider.inbox.none(S.CHAT_MESSAGE));

    a.socket.emit(C.CHAT_SEND, { channel: 'team', text: 'hello' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'CHAT_NO_ONE', 'no team outside a match');
    outsider.socket.emit(C.CHAT_SEND, { channel: 'party', quick: 'gg' });
    assert.equal((await outsider.inbox.waitFor(S.ERROR)).code, 'CHAT_NO_ONE');
  });

  test('sending fast: a short burst, then rate limited', async () => {
    const a = await online('100000704', 'fast_a');
    const b = await online('100000705', 'fast_b');
    await party(a, b);
    for (let i = 0; i < CHAT.RATE.capacity + 1; i++) a.socket.emit(C.CHAT_SEND, { channel: 'party', quick: 'wow' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'RATE_LIMITED');
    await b.inbox.none(S.CHAT_MESSAGE); // let the rest land
    assert.equal(b.inbox.all.filter((e) => e.type === S.CHAT_MESSAGE).length, CHAT.RATE.capacity);
  });

  test('squad team chat: typing in the lobby and between rounds, only Quick Chat while a question is open', async () => {
    const a = await online('100000706', 'team_a', 3);
    const b = await online('100000707', 'team_b', 3);
    await party(a, b);
    const found = await squad(a, b);
    assert.equal(found.mode, 'squad');

    a.socket.emit(C.CHAT_SEND, { channel: 'party', text: 'hi' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'CHAT_NO_ONE', 'in a match, the team is the channel');
    a.socket.emit(C.CHAT_SEND, { channel: 'team', text: 'ready?' });
    assert.equal((await b.inbox.waitFor(S.CHAT_MESSAGE)).text, 'ready?');

    for (const p of [a, b]) p.socket.emit(C.MATCH_READY, { matchId: found.matchId });
    const countdown = await a.inbox.waitFor(S.MATCH_COUNTDOWN);
    h.tick(countdown.startsAt - h.clock.now());
    const round = await a.inbox.waitFor(S.ROUND_START);

    a.socket.emit(C.CHAT_SEND, { channel: 'team', text: 'it is B' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'CHAT_NOT_NOW');
    a.socket.emit(C.CHAT_SEND, { channel: 'team', quick: 'hurry' });
    assert.equal((await b.inbox.waitFor(S.CHAT_MESSAGE)).quick, 'hurry');

    // Both answer: the round resolves, and typing opens until the next question.
    for (const p of [a, b]) {
      const r = p === a ? round : await p.inbox.waitFor(S.ROUND_START);
      p.socket.emit(C.ANSWER_SUBMIT, { matchId: found.matchId, roundIndex: r.roundIndex, optionId: h.oracle.optionsFor(r.question).correct });
      await p.inbox.waitFor(S.ANSWER_ACK);
    }
    h.tick(r0Window(round));
    await a.inbox.waitFor(S.ROUND_RESULT);
    a.socket.emit(C.CHAT_SEND, { channel: 'team', text: 'nice' });
    assert.equal((await b.inbox.waitFor(S.CHAT_MESSAGE)).text, 'nice');
  });

  test('voice: level 3, set-up passed only inside the channel, dropped when the party changes', async () => {
    const a = await online('100000708', 'voice_a', 3);
    const b = await online('100000709', 'voice_b', 3);
    const low = await online('100000710', 'voice_low');
    low.socket.emit(C.VOICE_SET, { on: true, muted: false });
    assert.equal((await low.inbox.waitFor(S.ERROR)).code, 'CHAT_NO_ONE', 'alone: nobody to talk to, at any level');

    a.socket.emit(C.VOICE_SET, { on: true, muted: false });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'CHAT_NO_ONE', 'no party, no team: nobody to talk to');
    await party(a, b);

    a.socket.emit(C.VOICE_SET, { on: true, muted: false });
    const config = await a.inbox.waitFor(S.VOICE_CONFIG);
    assert.ok(config.iceServers[0].urls[0].startsWith('stun:'));
    assert.equal(config.iceServers.length, 1, 'no TURN relay set up');
    const seen = await b.inbox.waitFor(S.VOICE_PEERS);
    assert.deepEqual(seen, { channel: 'party', peers: [{ uid: a.uid, username: 'voice_a', muted: false }] });

    const offer = { type: 'offer', sdp: 'v=0 fake' };
    a.socket.emit(C.VOICE_SIGNAL, { to: b.uid, signal: offer });
    assert.ok(await b.inbox.none(S.VOICE_SIGNAL), 'b is not in voice yet');

    b.socket.emit(C.VOICE_SET, { on: true, muted: true });
    await a.inbox.waitFor(S.VOICE_PEERS, (v) => v.peers.length === 2 && v.peers.some((p) => p.uid === b.uid && p.muted));
    a.socket.emit(C.VOICE_SIGNAL, { to: b.uid, signal: offer });
    assert.deepEqual(await b.inbox.waitFor(S.VOICE_SIGNAL), { from: a.uid, signal: offer });
    a.socket.emit(C.VOICE_SIGNAL, { to: low.uid, signal: offer });
    assert.ok(await low.inbox.none(S.VOICE_SIGNAL));

    b.socket.emit(C.PARTY_LEAVE, {});
    await b.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party === null);
    h.app.chat.refresh(); // the server does this every couple of seconds
    assert.deepEqual(await b.inbox.waitFor(S.VOICE_PEERS, (v) => v.channel === null), { channel: null, peers: [] });
    a.socket.emit(C.VOICE_SIGNAL, { to: b.uid, signal: offer });
    assert.ok(await b.inbox.none(S.VOICE_SIGNAL), 'no longer in the same channel');
  });

  test('a chat report carries what the player typed lately', async () => {
    const a = await online('100000711', 'rude_a', 3);
    const b = await online('100000712', 'polite_b');
    await party(a, b);
    a.socket.emit(C.CHAT_SEND, { channel: 'party', text: 'you are slow' });
    await b.inbox.waitFor(S.CHAT_MESSAGE);
    b.socket.emit(C.PLAYER_REPORT, { uid: a.uid, reason: 'chat' });
    await b.inbox.waitFor(S.REPORT_RECEIVED);
    const [row] = await h.app.reports.repo.summary(10);
    assert.equal(row.target, a.uid);
    assert.deepEqual(row.reasons, { chat: 1 });
    assert.deepEqual(row.messages.map((m) => [m.channel, m.text]), [['party', 'you are slow']]);
  });
});

/** Past the round's answer window, so it resolves on the next tick. */
function r0Window(round) {
  return round.deadlineAt - round.serverNow + 1_000;
}
