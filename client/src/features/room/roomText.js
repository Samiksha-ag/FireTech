import { teamSizeFor, ROOM_MIN_PLAYERS } from '@firetech/shared/constants';

/**
 * The seats of a Custom Room, as the room page draws them. Solo: one list of
 * `max` seats. Duo/Squad: one list per team. Empty seats are null.
 */
export function roomSeats(room) {
  if (!room) return [];
  const size = teamSizeFor(room.mode) ?? 1;
  if (size === 1) return [{ team: null, seats: Array.from({ length: room.max }, (_, i) => room.players[i] ?? null) }];
  return Array.from({ length: room.teams }, (_, i) => {
    const members = room.players.filter((p) => p.team === i + 1);
    return { team: i + 1, seats: Array.from({ length: size }, (_, s) => members[s] ?? null) };
  });
}

/** Whether the host can start, and if not, why (the server checks the same). */
export function roomStartBlock(room) {
  if (!room) return 'No room';
  if (room.playing) return 'A match is on';
  if (room.players.length < ROOM_MIN_PLAYERS) return 'Share the code: you need at least 2 players';
  if (room.teams && !room.bots && new Set(room.players.map((p) => p.team)).size < 2) return 'Everyone is on one team: move someone, or turn on bots';
  return null;
}

/** What the bots switch does in this mode, in a few words. */
export function botsText(room) {
  const size = teamSizeFor(room.mode) ?? 1;
  if (room.bots) return `Bots fill the lobby to ${room.max}`;
  return size === 1 ? 'Just the players in the room' : 'Bots only fill empty seats in your teams';
}
