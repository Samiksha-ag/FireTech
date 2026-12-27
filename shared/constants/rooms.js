// Custom Rooms: a private match among friends. The host makes a room, shares
// its code (or a link), picks the mode and arena, and starts it when everyone
// is in. Players pick their team in Duo and Squad. Bots can fill the empty
// seats. Custom matches are for fun and practice: no XP, coins, rank or
// mission progress, so two accounts can't farm rewards off each other.
import { MATCHMAKING } from './matchmaking.js';

/** A room holds one full lobby. */
export const ROOM_MAX_PLAYERS = MATCHMAKING.TARGET_PLAYERS;
/** At least this many players (not bots) to start. */
export const ROOM_MIN_PLAYERS = 2;
/** Room codes: 6 characters, without look-alikes (no 0/O, 1/I/L), easy to read out loud. */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;
export const ROOM_CODE_RULE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;
/** A room nobody has touched (no join, no change, no match) for this long closes. */
export const ROOM_IDLE_MS = 45 * 60_000;

/** Codes are typed by hand: forgive lower case and spaces. */
export const normaliseRoomCode = (text) => String(text ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
