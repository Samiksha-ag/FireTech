import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CHAT } from '@firetech/shared/constants';
import { SERVER_EVENTS as S } from '@firetech/shared/events';
import { matchReducer, initialState, addChatLine } from '../src/realtime/matchReducer.js';
import { lineText, typingBlocked, unreadCount, voiceBlocked, linkLabel, voiceSteps, micOf } from '../src/features/chat/chatText.js';

const me = { uid: '100000001', username: 'ana' };
const line = (id, from = '100000002', extra = {}) => ({ id, channel: 'team', from: { uid: from, username: `p${from}` }, text: `hi ${id}`, at: id, ...extra });

describe('chat text', () => {
  test('a line reads as its text or its Quick Chat line', () => {
    assert.equal(lineText({ text: 'yo' }), 'yo');
    assert.equal(lineText({ quick: 'gg' }), 'GG 🤝');
    assert.equal(lineText({ quick: 'nope' }), '');
  });

  test('typing: level 3, and not while a question is open', () => {
    assert.match(typingBlocked({ level: 2, questionOpen: false }), /level 3/);
    assert.match(typingBlocked({ level: 5, questionOpen: true }), /between rounds/);
    assert.equal(typingBlocked({ level: 5, questionOpen: false }), null);
    assert.equal(typingBlocked({ level: 0, questionOpen: false, channel: 'party' }), null, 'friends type from day one');
  });

  test('voice: needs the browser and level 3', () => {
    assert.match(voiceBlocked({ level: 5, supported: false }), /https/);
    assert.match(voiceBlocked({ level: 1, supported: true }), /level 3/);
    assert.equal(voiceBlocked({ level: 3, supported: true }), null);
    assert.equal(voiceBlocked({ level: 0, supported: true, channel: 'party' }), null, 'friends in a party talk from day one');
    assert.equal(linkLabel('failed'), "can't connect");
    assert.equal(linkLabel(undefined), '');
  });

  test('unread counts only others, after the last seen line', () => {
    const lines = [line(1), line(2, me.uid), line(3)];
    assert.equal(unreadCount(lines, 0, me.uid), 2);
    assert.equal(unreadCount(lines, 1, me.uid), 1);
  });
});

describe('chat in the reducer', () => {
  const ev = (type, payload) => ({ type, payload, receivedAt: 0 });

  test('lines land per channel, once, at most CHAT.SHOWN', () => {
    let s = initialState(me);
    for (let i = 1; i <= CHAT.SHOWN + 5; i++) s = matchReducer(s, ev(S.CHAT_MESSAGE, line(i)));
    s = matchReducer(s, ev(S.CHAT_MESSAGE, line(CHAT.SHOWN + 5))); // the same line from another tab
    assert.equal(s.chat.team.length, CHAT.SHOWN);
    assert.equal(s.chat.team[0].id, 6);
    assert.deepEqual(s.chat.party, []);
  });

  test('muting a player hides their lines, now and later', () => {
    let s = initialState(me);
    s = matchReducer(s, ev(S.CHAT_MESSAGE, line(1, '100000009')));
    s = matchReducer(s, ev(S.CHAT_MESSAGE, line(2)));
    s = matchReducer(s, { type: 'local:chatMute', payload: { uid: '100000009', muted: true } });
    assert.deepEqual(s.chat.team.map((l) => l.id), [2]);
    s = matchReducer(s, ev(S.CHAT_MESSAGE, line(3, '100000009')));
    assert.deepEqual(s.chat.team.map((l) => l.id), [2]);
    assert.equal(addChatLine(s.chat, s.chatMuted, { ...line(4), channel: 'all' }), s.chat, 'unknown channel');
  });

  test('a new match starts a clean team chat; leaving the party clears its chat', () => {
    let s = initialState(me);
    s = matchReducer(s, ev(S.CHAT_MESSAGE, line(1)));
    s = matchReducer(s, ev(S.CHAT_MESSAGE, line(2, '100000002', { channel: 'party' })));
    s = matchReducer(s, ev(S.MATCH_FOUND, { matchId: 'm1', mode: 'squad', arena: 'dsa', difficulty: 'easy', ranked: false, players: [] }));
    assert.deepEqual(s.chat.team, []);
    assert.equal(s.chat.party.length, 1);
    s = matchReducer(s, ev(S.PARTY_UPDATE, { party: null }));
    assert.deepEqual(s.chat.party, []);
  });

  test('voice peers are kept for the UI', () => {
    const s = matchReducer(initialState(me), ev(S.VOICE_PEERS, { channel: 'party', peers: [{ uid: me.uid, username: 'ana', muted: false }] }));
    assert.equal(s.voice.channel, 'party');
    assert.equal(s.voice.peers.length, 1);
  });
});

describe('lobby voice buttons', () => {
  const off = { on: false, muted: false, speakerOff: false };
  test('first tap joins the party voice: the mic to talk, the speaker to only listen', () => {
    assert.deepEqual(voiceSteps(off, 'mic'), [['join', { muted: false }], ['speaker', false]]);
    assert.deepEqual(voiceSteps(off, 'speaker'), [['join', { muted: true }], ['speaker', false]]);
  });

  test('in voice, each button flips only itself', () => {
    const talking = { on: true, muted: false, speakerOff: false };
    assert.deepEqual(voiceSteps(talking, 'mic'), [['mute', true]]);
    assert.deepEqual(voiceSteps(talking, 'speaker'), [['speaker', true]]);
    assert.deepEqual(voiceSteps({ ...talking, muted: true }, 'mic'), [['mute', false]]);
    assert.deepEqual(voiceSteps({ ...talking, speakerOff: true }, 'speaker'), [['speaker', false]]);
  });

  test('turning the last one off leaves voice, so the mic is released', () => {
    assert.deepEqual(voiceSteps({ on: true, muted: false, speakerOff: true }, 'mic'), [['leave']]);
    assert.deepEqual(voiceSteps({ on: true, muted: true, speakerOff: false }, 'speaker'), [['leave']]);
  });

  test("a teammate's mic shows only for the party's voice", () => {
    const voice = { channel: 'party', peers: [{ uid: 'a', muted: false }, { uid: 'b', muted: true }] };
    assert.equal(micOf(voice, 'a'), 'on');
    assert.equal(micOf(voice, 'b'), 'off');
    assert.equal(micOf(voice, 'c'), null);
    assert.equal(micOf({ channel: 'team', peers: voice.peers }, 'a'), null);
    assert.equal(micOf(null, 'a'), null);
  });
});
