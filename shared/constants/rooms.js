// Custom Rooms: a private match among friends. The host makes a room, shares
// its code (or a link), picks the format and arena, and starts it when the
// players are in: two are enough, the room doesn't need to be full. Formats are
// two teams (1v1 up to 4v4) or Free-for-all (up to 10, everyone on their own).
// Bots can fill the empty seats. Starting a match uses one of the host's Room
// Cards, bought in the Store with coins (never with money). Custom matches are
// for fun and practice: no XP, coins, rank or mission progress, so two accounts
// can't farm rewards off each other.
import { LOBBY_SIZES } from './matchmaking.js';

/**
 * The formats a room can play. `mode` is the match mode underneath: 1v1 is a
 * two-player Solo, 2v2 a Duo, 3v3 and 4v4 a Squad with fixed teams.
 */
export const ROOM_FORMATS = Object.freeze(
  [
    { id: '1v1', name: '1v1', teamSize: 1, teams: 2, mode: 'solo' },
    { id: '2v2', name: '2v2', teamSize: 2, teams: 2, mode: 'duo' },
    { id: '3v3', name: '3v3', teamSize: 3, teams: 2, mode: 'squad' },
    { id: '4v4', name: '4v4', teamSize: 4, teams: 2, mode: 'squad' },
    { id: 'ffa', name: 'Free-for-all', teamSize: 1, teams: 0, mode: 'solo' },
  ].map((f) => Object.freeze({ ...f, max: f.teams ? f.teams * f.teamSize : LOBBY_SIZES.solo })),
);
export const ROOM_FORMAT_IDS = Object.freeze(ROOM_FORMATS.map((f) => f.id));
export const roomFormatById = (id) => ROOM_FORMATS.find((f) => f.id === id) ?? null;

/** The biggest room: a Free-for-all lobby. */
export const ROOM_MAX_PLAYERS = Math.max(...ROOM_FORMATS.map((f) => f.max));
/** At least this many players (not bots) to start: a 1v1. */
export const ROOM_MIN_PLAYERS = 2;

/** One Room Card starts one custom match. Bought in the Store with coins. */
export const ROOM_CARD = Object.freeze({ id: 'room-card', name: 'Room Card', price: 500, maxBuy: 5 });

/** Room codes: 6 characters, without look-alikes (no 0/O, 1/I/L), easy to read out loud. */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;
export const ROOM_CODE_RULE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;
/** A room nobody has touched (no join, no change, no match) for this long closes. */
export const ROOM_IDLE_MS = 45 * 60_000;
/** A room invite shows for this long; the room lists who it is waiting on meanwhile. */
export const ROOM_INVITE_TTL_MS = 60_000;
/** Invites one player can send: a burst of 8, then one every 6 seconds. */
export const ROOM_INVITE_LIMIT = Object.freeze({ capacity: 8, refillPerSec: 1 / 6 });

/** Codes are typed by hand: forgive lower case and spaces. */
export const normaliseRoomCode = (text) => String(text ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
