import { ROOM_MIN_PLAYERS, ROOM_CARD, roomFormatById } from '@firetech/shared/constants';

/**
 * The seats of a Custom Room, as the room page draws them. Free-for-all: one
 * list of `max` seats. Team formats: one list per team. Empty seats are null.
 */
export function roomSeats(room) {
  if (!room) return [];
  if (!room.teams) return [{ team: null, seats: Array.from({ length: room.max }, (_, i) => room.players[i] ?? null) }];
  return Array.from({ length: room.teams }, (_, i) => {
    const members = room.players.filter((p) => p.team === i + 1);
    return { team: i + 1, seats: Array.from({ length: room.teamSize }, (_, s) => members[s] ?? null) };
  });
}

/** Whether the host can start, and if not, why (the server checks the same). `cards`: the host's Room Cards. */
export function roomStartBlock(room, cards = 0) {
  if (!room) return 'No room';
  if (room.playing) return 'A match is on';
  if (room.players.length < ROOM_MIN_PLAYERS) return 'Share the code: you need at least 2 players (a 1v1)';
  if (room.teams && !(room.bots && room.teamSize > 1) && new Set(room.players.map((p) => p.team)).size < 2) return 'Everyone is on one team: move someone, or turn on bots';
  if (cards < 1) return `You need a Room Card to start (◆ ${ROOM_CARD.price} in the Store)`;
  return null;
}

/** What the bots switch does in this format, in a few words. */
export function botsText(room) {
  const f = roomFormatById(room.format);
  if (!f) return '';
  if (f.id === '1v1') return 'A 1v1 is just the two of you';
  if (!f.teams) return room.bots ? `Bots fill the lobby to ${f.max}` : 'Just the players in the room';
  return room.bots ? `Bots fill each team to ${f.teamSize}` : 'Teams play with whoever is in (2v1 is fine)';
}
