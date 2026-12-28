import { ROOM_MIN_PLAYERS, ROOM_CARD, PRESENCE, roomFormatById } from '@firetech/shared/constants';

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

/**
 * Whether a friend or recent player can be asked into the room now:
 * 'in-room', 'invited' (their invite still shows), 'full', 'busy' (in a match),
 * 'offline', or 'can'.
 */
export function roomInviteState(player, room) {
  if (room.players.some((p) => p.uid === player.uid)) return 'in-room';
  if ((room.invited ?? []).includes(player.uid)) return 'invited';
  if (room.players.length >= (roomFormatById(room.format)?.max ?? 0)) return 'full';
  if (player.status === PRESENCE.IN_MATCH) return 'busy';
  if (player.status !== PRESENCE.ONLINE) return 'offline';
  return 'can';
}

/** Online first, then in a match, then offline; by name inside each. Blocked players never show. */
export function invitable(list) {
  const rank = { [PRESENCE.ONLINE]: 0, [PRESENCE.IN_MATCH]: 1 };
  return (list ?? []).filter((p) => p.relation !== 'blocked').sort((a, b) => (rank[a.status] ?? 2) - (rank[b.status] ?? 2) || a.username.localeCompare(b.username));
}
