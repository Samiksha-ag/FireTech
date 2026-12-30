import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { stageSlots, setupSummary, partyCapacity, seatsLeft, seatMenu, notReadyCount, modeForInvite } from '../src/features/home/lobbyText.js';
import { captureJoinCode, takeJoinCode, inviteUrl, inviteMessage, whatsappUrl } from '../src/lib/partyLink.js';
import { matchChoice } from '../src/features/home/matchChoice.js';
import { matchReducer, initialState, teammateLeftMessage } from '../src/realtime/matchReducer.js';
import { SERVER_EVENTS as S } from '@firetech/shared/events';
import { pickText, canPlay } from '../src/features/modes/levelLook.js';

const me = { uid: '100000001', username: 'ana' };
const member = (uid, extra = {}) => ({ uid, username: `p${uid}`, characterId: 'pixel', level: 4, ...extra });

describe('lobby stage', () => {
  test('tapping a teammate: inspect and add friend for everyone; make leader and kick only for the leader', () => {
    assert.deepEqual(seatMenu({ relation: 'friends', iLead: false }), ['inspect']);
    assert.deepEqual(seatMenu({ relation: 'none', iLead: false }), ['inspect', 'add'], 'a member can inspect and add a friend');
    assert.deepEqual(seatMenu({ relation: 'incoming', iLead: false }), ['inspect', 'accept']);
    assert.deepEqual(seatMenu({ relation: 'friends', iLead: true }), ['inspect', 'lead', 'kick']);
    assert.deepEqual(seatMenu({ relation: 'none', iLead: true }), ['inspect', 'add', 'lead', 'kick']);
    assert.deepEqual(seatMenu({ relation: 'incoming', iLead: true }), ['inspect', 'accept', 'lead', 'kick']);
    assert.deepEqual(seatMenu({ relation: 'outgoing', iLead: true }), ['inspect', 'sent', 'lead', 'kick']);
  });

  test('squad, alone: you stand first with your picked character, three open seats beside you', () => {
    const slots = stageSlots({ me, party: null, characterId: 'cipher', level: 7, capacity: partyCapacity('squad') });
    assert.deepEqual(
      slots.map((s) => s.kind),
      ['player', 'open', 'open', 'open'],
    );
    assert.equal(slots[0].self, true);
    assert.equal(slots[0].characterId, 'cipher');
    assert.equal(slots[0].level, 7);
    assert.equal(new Set(slots.map((s) => s.x)).size, 4, 'nobody stands on top of anybody');
  });

  test('duo: just one open seat to invite into', () => {
    const slots = stageSlots({ me, party: null, characterId: 'kernel', capacity: partyCapacity('duo') });
    assert.deepEqual(
      slots.map((s) => s.kind),
      ['player', 'open'],
    );
  });

  test('inviting a friend moves Solo up to Duo and a full Duo up to Squad; a full Squad cannot invite', () => {
    const party = (members, invited = []) => ({ members: Array.from({ length: members }, () => ({})), invited });
    assert.equal(modeForInvite('solo', null), 'duo');
    assert.equal(modeForInvite('duo', null), 'duo', 'Duo already has the seat');
    assert.equal(modeForInvite('squad', null), 'squad');
    assert.equal(modeForInvite('duo', party(2)), 'squad');
    assert.equal(modeForInvite('duo', party(1, ['x'])), 'squad', 'a waiting invite holds a seat');
    assert.equal(modeForInvite('solo', party(2)), 'squad');
    assert.equal(modeForInvite('squad', party(3)), 'squad');
    assert.equal(modeForInvite('squad', party(3, ['x'])), null);
    assert.equal(modeForInvite('squad', party(4)), null);
  });

  test('solo: just you, in the middle, no seats to invite into', () => {
    const slots = stageSlots({ me, party: null, characterId: 'kernel', capacity: partyCapacity('solo') });
    assert.equal(slots.length, 1);
    assert.equal(slots[0].x, 50);
  });

  test('a duo party: you, then your teammate; the stage never hides a member', () => {
    const party = { leader: '100000002', members: [member('100000002'), { ...me }], invited: [] };
    const slots = stageSlots({ me, party, characterId: 'vector', level: 1, capacity: partyCapacity('duo') });
    assert.deepEqual(
      slots.map((s) => s.uid),
      ['100000001', '100000002'],
    );
    assert.equal(slots[0].characterId, 'vector', 'your own seat shows the character you picked, not the one the party last saw');
    assert.equal(slots[1].leader, true);
    // Switched to Solo with a party: everyone still stands on stage.
    assert.equal(stageSlots({ me, party, characterId: 'vector', capacity: 1 }).length, 2);
  });

  test('a pending invite shows on its open seat', () => {
    const party = { leader: me.uid, members: [{ ...me }, member('2')], invited: ['100000003'] };
    const slots = stageSlots({ me, party, characterId: 'kernel', capacity: partyCapacity('squad') });
    assert.deepEqual(
      slots.map((s) => [s.kind, Boolean(s.invited)]),
      [['player', false], ['player', false], ['open', true], ['open', false]],
    );
  });

  test('a full party of four fills the row with no open seats', () => {
    const party = { leader: me.uid, members: [{ ...me }, member('2'), member('3'), member('4')], invited: [] };
    const slots = stageSlots({ me, party, characterId: 'kernel', capacity: 4 });
    assert.equal(slots.length, 4);
    assert.ok(slots.every((s) => s.kind === 'player'));
    assert.equal(slots[0].leader, true);
  });

  test('seats left: invites waiting for an answer hold a seat, so a duo never ends up with three', () => {
    assert.equal(seatsLeft(null, partyCapacity('duo')), 1);
    assert.equal(seatsLeft({ members: [{}], invited: ['x'] }, partyCapacity('duo')), 0);
    assert.equal(seatsLeft({ members: [{}, {}], invited: [] }, partyCapacity('duo')), 0);
    assert.equal(seatsLeft({ members: [{}, {}], invited: ['x'] }, partyCapacity('squad')), 1);
    assert.equal(seatsLeft(null, partyCapacity('solo')), 0);
    assert.equal(seatsLeft({ members: [{}, {}, {}], invited: [] }, partyCapacity('duo')), 0, 'never below zero');
  });

  test('the match summary leaves out the language when there is no choice', () => {
    assert.equal(setupSummary({ arenaName: 'DSA', modeName: 'Squad', languageName: 'Python' }), 'DSA · Squad · Python');
    assert.equal(setupSummary({ arenaName: 'Core CS', modeName: 'Solo' }), 'Core CS · Solo');
  });
});

describe('character looks', () => {
  test('the look grows every step and never skips one', async () => {
    const { lookTier, nextLook, LOOK_TIERS, lookFor } = await import('../src/components/characterLook.js');
    assert.deepEqual(
      [0, 9, 10, 19, 20, 39, 40, 59, 60, 79, 80, 100].map(lookTier),
      [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5],
    );
    assert.equal(nextLook(0).level, 10);
    assert.equal(nextLook(45).name, 'Orbit ring');
    assert.equal(nextLook(100), null);
    assert.ok(LOOK_TIERS.every((t, i) => i === 0 || t.level > LOOK_TIERS[i - 1].level));
    assert.deepEqual(lookFor('nobody-by-this-id'), lookFor('kernel'), 'an unknown character falls back to the default look');
  });

  test('every character has a look', async () => {
    const { CHARACTERS } = await import('@firetech/shared/constants');
    const { lookFor } = await import('../src/components/characterLook.js');
    for (const c of CHARACTERS) assert.ok(lookFor(c.id).skin && lookFor(c.id).style, c.id);
  });
});

describe('find a player', () => {
  test('a pasted UID keeps its digits only, nine at most', async () => {
    const { cleanUid, isUid } = await import('../src/features/friends/findText.js');
    assert.equal(cleanUid('UID 1234 56789'), '123456789');
    assert.equal(cleanUid('12345678901'), '123456789');
    assert.equal(cleanUid('abc'), '');
    assert.equal(isUid('123456789'), true);
    assert.equal(isUid('12345678'), false);
    assert.equal(isUid('12345678a'), false);
  });
});

describe('party Ready', () => {
  const party = { id: 'p1', leader: me.uid, members: [member(me.uid), member('100000002'), member('100000003')], invited: [], ready: ['100000003'] };

  test('the leader has no Ready tag; members show ready or not', () => {
    const slots = stageSlots({ me, party, characterId: 'pixel', capacity: 4 });
    const by = Object.fromEntries(slots.filter((s) => s.kind === 'player').map((s) => [s.uid, s.ready]));
    assert.deepEqual(by, { [me.uid]: null, 100000002: false, 100000003: true });
  });

  test('alone (no party, or only invites out) nobody needs Ready', () => {
    assert.equal(stageSlots({ me, party: null, characterId: 'pixel', capacity: 2 })[0].ready, null);
    const lone = { ...party, members: [member(me.uid)], ready: [] };
    assert.equal(stageSlots({ me, party: lone, characterId: 'pixel', capacity: 2 })[0].ready, null);
  });

  test('the leader waits on everyone else who has not tapped Ready', () => {
    assert.equal(notReadyCount(party), 1);
    assert.equal(notReadyCount({ ...party, ready: ['100000002', '100000003'] }), 0);
    assert.equal(notReadyCount(null), 0);
    assert.equal(notReadyCount({ ...party, ready: undefined }), 2, 'an old server without ready');
  });
});

describe('party invite links', () => {
  const memory = () => {
    const m = new Map();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  };
  const fakeHistory = () => ({ state: null, url: null, replaceState(_s, _t, url) { this.url = url; } });

  test('?join=<code> moves from the address bar into storage, and is used once', () => {
    const storage = memory();
    const history = fakeHistory();
    const code = captureJoinCode({ location: { href: 'https://x.test/?join=Ab3_-xY9&ref=wa#top' }, history, storage });
    assert.equal(code, 'Ab3_-xY9');
    assert.equal(history.url, '/?ref=wa#top');
    assert.equal(takeJoinCode(storage), 'Ab3_-xY9');
    assert.equal(takeJoinCode(storage), null, 'once only');
  });

  test('a bad code is dropped from the address and never kept', () => {
    const storage = memory();
    const history = fakeHistory();
    assert.equal(captureJoinCode({ location: { href: 'https://x.test/?join=<script>' }, history, storage }), null);
    assert.equal(history.url, '/');
    assert.equal(takeJoinCode(storage), null);
    assert.equal(captureJoinCode({ location: { href: 'https://x.test/store' }, history: fakeHistory(), storage }), null, 'no link: nothing happens');
  });

  test('the link and the WhatsApp message', () => {
    const url = inviteUrl('https://firetech.test', 'Ab3_-xY9');
    assert.equal(url, 'https://firetech.test/?join=Ab3_-xY9');
    const text = inviteMessage({ username: 'ana', size: 2, url });
    assert.match(text, /ana wants you in their FireTech Duo/);
    assert.ok(text.endsWith(url));
    assert.match(inviteMessage({ username: 'ana', size: 4, url }), /Squad/);
    const wa = whatsappUrl(text);
    assert.ok(wa.startsWith('https://wa.me/?text='));
    assert.equal(decodeURIComponent(wa.slice('https://wa.me/?text='.length)), text);
  });
});

describe('topic picked in Modes', () => {
  const arenas = [{ id: 'dsa', tiers: ['starter'], languages: ['python'], topics: [{ key: 'arrays', title: 'Basics', level: 0 }, { key: 'dynamic-programming', title: 'Dynamic programming', level: 50 }] }];
  test('each arena remembers its own topic; an unknown or missing one is the mix', () => {
    const pick = (setup) => matchChoice({ setup, profile: null, arenas, party: null }).topic;
    assert.equal(pick({ arena: 'dsa' }), null, 'the mix by default');
    assert.deepEqual(pick({ arena: 'dsa', topics: { dsa: 'dynamic-programming' } }), arenas[0].topics[1]);
    assert.equal(pick({ arena: 'dsa', topics: { dsa: 'gone-topic' } }), null);
    assert.equal(pick({ arena: 'core-cs', topics: { dsa: 'dynamic-programming' } }), null, "another arena's topic does not carry over");
    assert.equal(matchChoice({ setup: { arena: 'dsa' }, arenas, party: null }).topics.length, 2);
  });
});

describe('question level picked on the arena page', () => {
  const arenas = [
    {
      id: 'dsa',
      tiers: ['starter'],
      languages: [],
      counts: { easy: 500, medium: 300, hard: 200 },
      topics: [{ key: 'dynamic-programming', title: 'Dynamic programming', level: 50, counts: { easy: 0, medium: 14, hard: 83 } }],
    },
  ];
  const pick = (setup) => matchChoice({ setup: { arena: 'dsa', ...setup }, arenas, party: null });
  test('each arena keeps its own level; one its topic is short of falls back to Auto', () => {
    assert.equal(pick({}).difficulty, null, 'Auto by default');
    assert.equal(pick({ levels: { dsa: 'hard' } }).difficulty, 'hard');
    assert.equal(pick({ levels: { dsa: 'easy' }, topics: { dsa: 'dynamic-programming' } }).difficulty, null, 'DP has no easy questions');
    assert.equal(pick({ levels: { dsa: 'medium' }, topics: { dsa: 'dynamic-programming' } }).difficulty, 'medium');
    assert.equal(pick({ levels: { dsa: 'insane' } }).difficulty, null);
  });
  test('a pick reads in a few words, and short topics cannot be played', () => {
    assert.equal(pickText(null, null), 'Mix · Auto');
    assert.equal(pickText({ title: 'Sorting and recursion' }, 'hard'), 'Sorting and recursion · Hard');
    assert.equal(canPlay({ easy: 0, medium: 14, hard: 83 }, 'easy'), false);
    assert.equal(canPlay({ easy: 0, medium: 14, hard: 83 }, null), true);
  });
});

describe('a teammate leaving', () => {
  const ME = { uid: '111111111', username: 'me' };
  test('says who went and why, and who leads now', () => {
    assert.equal(teammateLeftMessage({ uid: 'b', username: 'kabir', reason: 'left', newLeader: null }, ME.uid), '🚪 Your friend kabir left the team.');
    assert.equal(teammateLeftMessage({ uid: 'b', username: 'kabir', reason: 'offline', newLeader: 'riya' }, ME.uid), '📴 Your teammate kabir went offline and left the team. riya leads the team now.');
    assert.equal(teammateLeftMessage({ uid: 'b', username: 'kabir', reason: 'kicked', by: 'c' }, ME.uid), 'kabir was removed from the team.');
  });

  test('no toast for what you did yourself', () => {
    assert.equal(teammateLeftMessage({ uid: 'b', username: 'kabir', reason: 'kicked', by: ME.uid }, ME.uid), null);
    assert.equal(teammateLeftMessage({ uid: ME.uid, username: 'me', reason: 'left' }, ME.uid), null);
    assert.equal(teammateLeftMessage(undefined, ME.uid), null);
  });

  test('the party update shows it as a toast at the top', () => {
    const s = matchReducer(initialState(ME), { type: S.PARTY_UPDATE, payload: { party: null, left: { uid: 'b', username: 'kabir', reason: 'offline', newLeader: null } }, receivedAt: 5 });
    assert.equal(s.party, null);
    assert.match(s.toast.message, /kabir went offline/);
  });
});
