import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { normaliseRoomCode } from '@firetech/shared/constants';
import { roomSeats, roomStartBlock, botsText } from '../src/features/room/roomText.js';
import { captureRoomCode, takeRoomCode, roomUrl, roomMessage } from '../src/lib/roomLink.js';

const player = (uid, team = null) => ({ uid, username: `p${uid}`, characterId: 'pixel', level: 3, team });
const room = (extra) => ({ code: 'ABC234', host: '1', mode: 'solo', arena: 'dsa', language: null, bots: false, playing: false, teams: 0, max: 8, players: [player('1'), player('2')], ...extra });

describe('custom room page', () => {
  test('solo: one list of eight seats; squad: two teams of four', () => {
    const solo = roomSeats(room());
    assert.equal(solo.length, 1);
    assert.equal(solo[0].seats.length, 8);
    assert.deepEqual(solo[0].seats.slice(0, 3).map((s) => s?.uid ?? null), ['1', '2', null]);

    const squad = roomSeats(room({ mode: 'squad', teams: 2, players: [player('1', 1), player('2', 2), player('3', 1)] }));
    assert.deepEqual(squad.map((t) => t.team), [1, 2]);
    assert.deepEqual(squad[0].seats.map((s) => s?.uid ?? null), ['1', '3', null, null]);
    assert.deepEqual(squad[1].seats.map((s) => s?.uid ?? null), ['2', null, null, null]);
    assert.equal(roomSeats(room({ mode: 'duo', teams: 4 })).length, 4);
    assert.deepEqual(roomSeats(null), []);
  });

  test('the host can start with two players, on two teams or with bots', () => {
    assert.equal(roomStartBlock(room()), null);
    assert.match(roomStartBlock(room({ players: [player('1')] })), /at least 2/);
    assert.match(roomStartBlock(room({ playing: true })), /match is on/);
    const oneTeam = room({ mode: 'squad', teams: 2, players: [player('1', 1), player('2', 1)] });
    assert.match(roomStartBlock(oneTeam), /one team/);
    assert.equal(roomStartBlock({ ...oneTeam, bots: true }), null);
    assert.match(botsText(room({ bots: true })), /fill the lobby to 8/);
    assert.match(botsText(room({ mode: 'duo' })), /empty seats in your teams/);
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
