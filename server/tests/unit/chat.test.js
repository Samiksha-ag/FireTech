import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { cleanChatText, canTypeChat, canUseVoice, QUICK_CHAT, CHAT } from '@firetech/shared/constants';
import { parseClientEvent } from '@firetech/shared/schemas';
import { CLIENT_EVENTS as C } from '@firetech/shared/events';
import { ChatService } from '../../src/services/chatService.js';
import { FakeClock } from '../../src/lib/clock.js';
import { silentLogger } from '../../src/lib/logger.js';
import { levelForXp, xpForLevel } from '@firetech/shared/constants';

describe('chat filter', () => {
  test('masks abuse in English and Hinglish, disguised or not', () => {
    for (const w of ['fuck', 'FUUUCK', 'f.u.c.k', 'fvck', 'fucking', 'b1tch', 'sh!t', 'chutiya', 'chutiyapa', 'BC', 'mc', 'bhenchod', 'madarchod', 'bsdk', 'gandu', 'lavda', 'randi', 'motherfucker']) {
      const r = cleanChatText(`you ${w} ok`);
      assert.equal(r.masked, true, w);
      assert.match(r.text, /^you •+ ok$/, w);
    }
  });

  test('leaves ordinary and tech words alone', () => {
    for (const text of ['random randint lodash Gandhi salary class assert assignment Dickens', 'scunthorpe therapist bass chutney laudable Tatiana maine answer dala', 'node.js O(n log n) 2024 hash map kya baat hai']) {
      assert.deepEqual(cleanChatText(text), { ok: true, text, masked: false });
    }
  });

  test('hides links, emails, phone numbers and handles; squeezes spaces; drops invisible characters', () => {
    assert.equal(cleanChatText('join www.site.com now').text, 'join [link hidden] now');
    assert.equal(cleanChatText('discord.gg/abc').text, '[link hidden]');
    assert.equal(cleanChatText('mail a.b@gmail.com').text, 'mail [email hidden]');
    assert.equal(cleanChatText('call +91 98765 43210').text, 'call [number hidden]');
    assert.equal(cleanChatText('add me @insta.user').text, 'add me [handle hidden]');
    assert.equal(cleanChatText('score 1000000').text, 'score 1000000');
    assert.equal(cleanChatText('  hi\u200b   there ').text, 'hi there');
  });

  test('refuses empty and too long', () => {
    assert.equal(cleanChatText('   ').ok, false);
    assert.equal(cleanChatText('x'.repeat(CHAT.MAX_LENGTH + 1)).ok, false);
    assert.equal(cleanChatText('x'.repeat(CHAT.MAX_LENGTH)).ok, true);
    assert.equal(cleanChatText(42).ok, false);
  });

  test('level gates and Quick Chat lines', () => {
    assert.equal(canTypeChat(2), false);
    assert.equal(canTypeChat(3), true);
    assert.equal(canUseVoice(3), true);
    assert.equal(new Set(QUICK_CHAT.map((q) => q.id)).size, QUICK_CHAT.length);
    for (const q of QUICK_CHAT) assert.doesNotMatch(q.text, /\b[A-D]\b|option|answer/i, 'Quick Chat never carries an answer');
  });

  test('payloads: text or a Quick Chat id, never both; voice signals are bounded', () => {
    assert.equal(parseClientEvent(C.CHAT_SEND, { channel: 'team', text: 'hi' }).ok, true);
    assert.equal(parseClientEvent(C.CHAT_SEND, { channel: 'team', quick: 'gg' }).ok, true);
    assert.equal(parseClientEvent(C.CHAT_SEND, { channel: 'team', quick: 'nope' }).ok, false);
    assert.equal(parseClientEvent(C.CHAT_SEND, { channel: 'all', text: 'hi' }).ok, false);
    assert.equal(parseClientEvent(C.CHAT_SEND, { channel: 'team', text: 'hi', quick: 'gg' }).ok, false);
    assert.equal(parseClientEvent(C.VOICE_SIGNAL, { to: '100000001', signal: { type: 'offer', sdp: 'v=0' } }).ok, true);
    assert.equal(parseClientEvent(C.VOICE_SIGNAL, { to: '100000001', signal: { type: 'offer', sdp: 'x'.repeat(20_000) } }).ok, false);
    assert.equal(parseClientEvent(C.VOICE_SIGNAL, { to: 'bot-1', signal: { type: 'answer', sdp: 'v=0' } }).ok, false);
  });
});

describe('ChatService', () => {
  function setup({ turn = null } = {}) {
    const clock = new FakeClock(1_000_000);
    const sent = [];
    const xp = { a: xpForLevel(5), b: xpForLevel(5), c: 0 };
    const profiles = { get: (uid) => (uid in xp ? { username: `user_${uid}`, xp: xp[uid] } : null) };
    const state = { teams: {}, inMatch: {}, party: null };
    const matches = { teamOf: (uid) => state.teams[uid] ?? null, matchIdFor: (uid) => state.inMatch[uid] ?? null };
    const parties = { of: (uid) => (state.party?.members.includes(uid) ? state.party : null) };
    const out = { toUser: (uid, type, payload) => sent.push({ uid, type, payload }) };
    const chat = new ChatService({ out, clock, profiles, matches, parties, turn, log: silentLogger });
    return { chat, clock, sent, state };
  }

  test('a party in a Solo match has no channel: no answers passed between rivals', () => {
    const { chat, state } = setup();
    state.party = { id: 'p1', members: ['a', 'b'] };
    assert.equal(chat.send('a', { channel: 'party', quick: 'gg' }), null);
    state.inMatch = { a: 'm1', b: 'm1' }; // Solo: no team
    assert.equal(chat.send('a', { channel: 'party', quick: 'gg' }), 'CHAT_NO_ONE');
  });

  test('team members only, and typing waits while a question is open', () => {
    const { chat, sent, state } = setup();
    state.inMatch = { a: 'm1', b: 'm1' };
    state.teams = { a: { matchId: 'm1', team: 'team-1', members: ['a', 'b'], questionOpen: true } };
    assert.equal(chat.send('a', { channel: 'team', text: 'B is right' }), 'CHAT_NOT_NOW');
    assert.equal(chat.send('a', { channel: 'team', quick: 'hurry' }), null);
    assert.deepEqual(sent.map((s) => s.uid), ['a', 'b']);
    state.teams.a.questionOpen = false;
    assert.equal(chat.send('a', { channel: 'team', text: 'gg' }), null);
  });

  test('report lines: the last few, for half an hour', () => {
    const { chat, clock, state } = setup();
    state.party = { id: 'p1', members: ['a', 'b'] };
    for (let i = 0; i < CHAT.KEEP_FOR_REPORTS + 2; i++) {
      clock.advance(3_000);
      assert.equal(chat.send('a', { channel: 'party', text: `line ${i}` }), null);
    }
    const lines = chat.recentFrom('a');
    assert.equal(lines.length, CHAT.KEEP_FOR_REPORTS);
    assert.equal(lines.at(-1).text, `line ${CHAT.KEEP_FOR_REPORTS + 1}`);
    clock.advance(CHAT.KEEP_MS + 1);
    assert.deepEqual(chat.recentFrom('a'), []);
  });

  test('TURN credentials follow the coturn REST scheme', () => {
    const { chat, sent, state, clock } = setup({ turn: { urls: ['turn:relay.example:3478'], secret: 's3cret' } });
    state.party = { id: 'p1', members: ['a', 'b'] };
    assert.equal(chat.setVoice('a', { on: true, muted: false }), null);
    const config = sent.find((s) => s.type === 'voice:config').payload;
    const relay = config.iceServers[1];
    assert.deepEqual(relay.urls, ['turn:relay.example:3478']);
    assert.equal(relay.username, `${Math.floor(clock.now() / 1000) + 6 * 3600}:a`);
    assert.match(relay.credential, /^[A-Za-z0-9+/]+=*$/);
    assert.equal(levelForXp(0), 0);
  });

  test('voice level: strangers in a match team need level 3; friends in a party talk from day one', () => {
    const { chat, state } = setup();
    state.party = { id: 'p1', members: ['a', 'c'] };
    assert.equal(chat.setVoice('c', { on: true, muted: false }), null, 'party voice at level 0');
    state.inMatch = { a: 'm1', c: 'm1' };
    state.teams = { c: { matchId: 'm1', team: 'team-1', members: ['a', 'c'], questionOpen: false } };
    assert.equal(chat.setVoice('c', { on: true, muted: false }), 'VOICE_LEVEL', 'team voice waits for level 3');
    state.teams.a = state.teams.c;
    assert.equal(chat.setVoice('a', { on: true, muted: false }), null);
  });

  test('typing level: strangers in a match team need level 3; friends in a party type from day one', () => {
    const { chat, state } = setup();
    state.party = { id: 'p1', members: ['a', 'c'] };
    assert.equal(chat.send('c', { channel: 'party', text: 'hi' }), null, 'party typing at level 0');
    state.inMatch = { a: 'm1', c: 'm1' };
    state.teams = { c: { matchId: 'm1', team: 'team-1', members: ['a', 'c'], questionOpen: false } };
    assert.equal(chat.send('c', { channel: 'team', text: 'hi' }), 'CHAT_LEVEL', 'team typing waits for level 3');
    assert.equal(chat.send('c', { channel: 'team', quick: 'gg' }), null, 'Quick Chat works for everyone');
  });
});
