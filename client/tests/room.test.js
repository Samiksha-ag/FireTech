import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { normaliseRoomCode } from '@firetech/shared/constants';
import { roomSeats, roomStartBlock, botsText, roomInviteState, invitable } from '../src/features/room/roomText.js';
import { captureRoomCode, takeRoomCode, roomUrl, roomMessage } from '../src/lib/roomLink.js';
import { matchReducer, initialState } from '../src/realtime/matchReducer.js';
import { SERVER_EVENTS as S } from '@firetech/shared/events';

const player = (uid, team = null) => ({ uid, username: `p${uid}`, characterId: 'pixel', level: 3, team });
const room = (extra) => ({ code: 'ABC234', host: '1', format: 'ffa', arena: 'dsa', language: null, bots: false, playing: false, teams: 0, teamSize: 1, max: 10, players: [player('1'), player('2')], ...extra });
const four = (players) => room({ format: '4v4', teams: 2, teamSize: 4, max: 8, players });

describe('custom room page', () => {
  test('Free-for-all: one list of ten seats; 4v4: two teams of four; 3v3: two of three', () => {
    const ffa = roomSeats(room());
    assert.equal(ffa.length, 1);
    assert.equal(ffa[0].seats.length, 10);
    assert.deepEqual(ffa[0].seats.slice(0, 3).map((s) => s?.uid ?? null), ['1', '2', null]);

    const squad = roomSeats(four([player('1', 1), player('2', 2), player('3', 1)]));
    assert.deepEqual(squad.map((t) => t.team), [1, 2]);
    assert.deepEqual(squad[0].seats.map((s) => s?.uid ?? null), ['1', '3', null, null]);
    assert.deepEqual(squad[1].seats.map((s) => s?.uid ?? null), ['2', null, null, null]);
    assert.deepEqual(roomSeats(room({ format: '3v3', teams: 2, teamSize: 3, max: 6 })).map((t) => t.seats.length), [3, 3]);
    assert.deepEqual(roomSeats(null), []);
  });

  test('the host starts with two players on two sides (or bots) and a Room Card', () => {
    assert.equal(roomStartBlock(room(), 1), null);
    assert.match(roomStartBlock(room(), 0), /Room Card/);
    assert.match(roomStartBlock(room({ players: [player('1')] }), 1), /at least 2/);
    assert.match(roomStartBlock(room({ playing: true }), 1), /match is on/);
    const oneTeam = four([player('1', 1), player('2', 1)]);
    assert.match(roomStartBlock(oneTeam, 1), /one team/);
    assert.equal(roomStartBlock({ ...oneTeam, bots: true }, 1), null);
    assert.match(roomStartBlock(room({ format: '1v1', teams: 2, teamSize: 1, max: 2, bots: true, players: [player('1', 1), player('2', 1)] }), 1), /one team/, 'bots never join a 1v1');
    assert.match(botsText(room({ bots: true })), /fill the lobby to 10/);
    assert.match(botsText({ format: '3v3', bots: false }), /2v1 is fine/);
    assert.match(botsText({ format: '1v1', bots: true }), /two of you/);
  });

  test('codes typed by hand: lower case and spaces are fine', () => {
    assert.equal(normaliseRoomCode(' abc 234 '), 'ABC234');
    assert.equal(normaliseRoomCode(null), '');
  });

  test('?room=<code> is kept for after sign-in, used once, and dropped from the address', () => {
    const m = new Map();
    const storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
    const history = { state: null, url: null, replaceState(_s, _t, url) { this.url = url; } };
    assert.equal(captureRoomCode({ location: { href: 'https://x.test/?room=abc234' }, history, storage }), 'ABC234');
    assert.equal(history.url, '/');
    assert.equal(takeRoomCode(storage), 'ABC234');
    assert.equal(takeRoomCode(storage), null);
    assert.equal(captureRoomCode({ location: { href: 'https://x.test/?room=0O1IL5' }, history, storage }), null, 'look-alike characters are never in a code');
    const url = roomUrl('https://firetech.test', 'ABC234');
    assert.equal(url, 'https://firetech.test/?room=ABC234');
    assert.match(roomMessage({ username: 'ana', code: 'ABC234', url }), /Room code: ABC234/);
  });
});

describe('room invites', () => {
  const room = { format: '2v2', players: [{ uid: 'a' }, { uid: 'b' }], invited: ['c'] };
  test('who can be asked in now, and why not', () => {
    assert.equal(roomInviteState({ uid: 'b', status: 'online' }, room), 'in-room');
    assert.equal(roomInviteState({ uid: 'c', status: 'online' }, room), 'invited');
    assert.equal(roomInviteState({ uid: 'd', status: 'in-match' }, room), 'busy');
    assert.equal(roomInviteState({ uid: 'd', status: 'offline' }, room), 'offline');
    assert.equal(roomInviteState({ uid: 'd' }, room), 'offline', 'no status: treated as offline');
    assert.equal(roomInviteState({ uid: 'd', status: 'online' }, room), 'can');
    assert.equal(roomInviteState({ uid: 'd', status: 'online' }, { ...room, format: '1v1' }), 'full');
  });
  test('online players first, blocked ones never', () => {
    const list = invitable([
      { uid: '1', username: 'zed', status: 'offline' },
      { uid: '2', username: 'amy', status: 'online' },
      { uid: '3', username: 'bob', status: 'in-match' },
      { uid: '4', username: 'cat', status: 'online', relation: 'blocked' },
    ]);
    assert.deepEqual(list.map((p) => p.username), ['amy', 'bob', 'zed']);
    assert.deepEqual(invitable(null), []);
  });
});

describe('room invites in the state', () => {
  test('an invite shows until answered, and being in that room answers it', () => {
    const me = { uid: '222222222', username: 'riya' };
    let s = initialState(me);
    const invite = { code: 'ABC234', from: { uid: '1', username: 'sam', characterId: 'kernel' }, format: '2v2', arena: 'dsa', players: 1, max: 4, expiresInMs: 60_000 };
    s = matchReducer(s, { type: S.ROOM_INVITED, payload: invite, receivedAt: 1_000 });
    assert.equal(s.roomInvites.length, 1);
    assert.equal(s.roomInvites[0].expiresAt, 61_000);
    s = matchReducer(s, { type: S.ROOM_INVITED, payload: invite, receivedAt: 2_000 });
    assert.equal(s.roomInvites.length, 1, 'asked again: one invite, newer');
    s = matchReducer(s, { type: S.ROOM_UPDATE, payload: { room: { code: 'ABC234', players: [] } }, receivedAt: 3_000 });
    assert.equal(s.roomInvites.length, 0);
    s = matchReducer(s, { type: S.ROOM_INVITED, payload: invite, receivedAt: 4_000 });
    s = matchReducer(s, { type: 'local:roomInviteAnswered', payload: { code: 'ABC234' }, receivedAt: 5_000 });
    assert.equal(s.roomInvites.length, 0);
  });
});
