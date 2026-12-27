// Custom Rooms (shared/constants/rooms.js): a private match among friends.
// The host makes a room and shares its code; anyone with the code joins (no
// friendship needed: that's what sharing the code means). The host picks the
// mode, arena and bots, can remove a player, and starts the match. In Duo and
// Squad everyone picks a team. After the match the room is still there, so
// the same group can go again. Rooms live in memory, like parties.
import { randomInt } from 'node:crypto';
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { MODES, ARENAS, teamSizeFor, cleanOutfit, ROOM_MAX_PLAYERS, ROOM_MIN_PLAYERS, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, ROOM_IDLE_MS } from '@firetech/shared/constants';

export class RoomService {
  /** code → { code, host, mode, arena, language, bots, members: uid[], team: Map<uid, number>, matchId, touchedAt } */
  #rooms = new Map();
  /** uid → code */
  #roomOf = new Map();

  /**
   * @param {object} a
   * @param {object} a.out realtime/emitters.js
   * @param {{ now(): number }} a.clock
   * @param {import('./profileStore.js').ProfileStore} a.profiles
   * @param {{ startRoomMatch(o): string|null, matchIdFor(uid): string|null }} a.matches
   * @param {object} a.log
   */
  constructor({ out, clock, profiles, matches, log }) {
    Object.assign(this, { out, clock, profiles, matches, log });
  }

  /** The room `uid` is in, as they see it, or null. */
  of(uid) {
    const room = this.#rooms.get(this.#roomOf.get(uid));
    return room ? this.#view(room) : null;
  }

  connected(uid) {
    const room = this.#rooms.get(this.#roomOf.get(uid));
    if (room) this.out.toUser(uid, S.ROOM_UPDATE, { room: this.#view(room) });
  }

  /** The player's last tab closed: they leave the room (unless it's mid-match: the match has its own reconnect grace). */
  disconnected(uid) {
    const room = this.#rooms.get(this.#roomOf.get(uid));
    if (room && !room.matchId) this.leave(uid);
  }

  /** A match ended: if it was a room's, the room is open again with the same players. */
  matchFinished(summary) {
    const room = summary.room ? this.#rooms.get(summary.room) : null;
    if (!room || room.matchId !== summary.matchId) return;
    room.matchId = null;
    room.touchedAt = this.clock.now();
    this.#broadcast(room);
  }

  // ------------------------------------------------------------ commands
  // Each returns an error code for the caller to send back, or null.

  create(uid, settings) {
    this.#sweep();
    if (this.matches.matchIdFor(uid)) return ERR.ALREADY_IN_MATCH;
    if (this.#roomOf.has(uid)) this.leave(uid); // one room at a time
    const code = this.#newCode();
    const room = { code, host: uid, mode: MODES.SOLO, arena: ARENAS[0].id, language: null, bots: false, members: [uid], team: new Map(), matchId: null, touchedAt: this.clock.now() };
    Object.assign(room, pickSettings(settings));
    this.#rooms.set(code, room);
    this.#roomOf.set(uid, code);
    this.#seat(room);
    this.#broadcast(room);
    return null;
  }

  join(uid, code) {
    this.#sweep();
    const room = this.#rooms.get(code);
    if (!room) return ERR.ROOM_NOT_FOUND;
    if (room.members.includes(uid)) {
      this.out.toUser(uid, S.ROOM_UPDATE, { room: this.#view(room) });
      return null;
    }
    if (room.matchId) return ERR.ROOM_PLAYING;
    if (this.matches.matchIdFor(uid)) return ERR.ALREADY_IN_MATCH;
    if (room.members.length >= ROOM_MAX_PLAYERS) return ERR.ROOM_FULL;
    // Blocking keeps two players apart, either way round: the same answer as a wrong code.
    const mine = this.profiles.get(uid)?.blocked ?? [];
    if (room.members.some((m) => mine.includes(m) || (this.profiles.get(m)?.blocked ?? []).includes(uid))) return ERR.ROOM_NOT_FOUND;
    if (this.#roomOf.has(uid)) this.leave(uid);
    room.members.push(uid);
    this.#roomOf.set(uid, code);
    room.touchedAt = this.clock.now();
    this.#seat(room);
    this.#broadcast(room);
    return null;
  }

  leave(uid) {
    const room = this.#rooms.get(this.#roomOf.get(uid));
    if (!room) return ERR.NOT_IN_ROOM;
    this.#remove(room, uid);
    this.out.toUser(uid, S.ROOM_UPDATE, { room: null });
    return null;
  }

  kick(uid, target) {
    const room = this.#hosted(uid);
    if (typeof room === 'string') return room;
    if (target === uid) return ERR.FRIEND_SELF;
    if (!room.members.includes(target)) return ERR.NOT_ROOM_MEMBER;
    if (room.matchId) return ERR.ROOM_PLAYING;
    this.#remove(room, target);
    this.out.toUser(target, S.ROOM_UPDATE, { room: null, kickedBy: this.profiles.get(uid)?.username ?? uid });
    return null;
  }

  /** The host changes the mode, arena, language or bots. A new mode deals the teams again. */
  configure(uid, settings) {
    const room = this.#hosted(uid);
    if (typeof room === 'string') return room;
    if (room.matchId) return ERR.ROOM_PLAYING;
    const modeBefore = room.mode;
    Object.assign(room, pickSettings({ ...room, ...settings }));
    if (room.mode !== modeBefore) room.team.clear();
    room.touchedAt = this.clock.now();
    this.#seat(room);
    this.#broadcast(room);
    return null;
  }

  /** Duo and Squad: move to another team, if it has a free seat. */
  pickTeam(uid, team) {
    const room = this.#rooms.get(this.#roomOf.get(uid));
    if (!room) return ERR.NOT_IN_ROOM;
    if (room.matchId) return ERR.ROOM_PLAYING;
    const size = teamSizeFor(room.mode);
    if (size === 1 || team > ROOM_MAX_PLAYERS / size) return ERR.ROOM_TEAM_FULL;
    if (room.team.get(uid) === team) return null;
    if (this.#teamCount(room, team) >= size) return ERR.ROOM_TEAM_FULL;
    room.team.set(uid, team);
    room.touchedAt = this.clock.now();
    this.#broadcast(room);
    return null;
  }

  start(uid) {
    const room = this.#hosted(uid);
    if (typeof room === 'string') return room;
    if (room.matchId) return ERR.ROOM_PLAYING;
    if (room.members.length < ROOM_MIN_PLAYERS) return ERR.ROOM_NOT_ENOUGH;
    const size = teamSizeFor(room.mode);
    let plan;
    if (size === 1) {
      plan = { uids: [...room.members], bots: room.bots ? ROOM_MAX_PLAYERS - room.members.length : 0 };
    } else {
      // The teams with players in them; with bots on, all-bot teams fill the lobby.
      const teams = [];
      for (let t = 1; t <= ROOM_MAX_PLAYERS / size; t++) {
        const members = room.members.filter((m) => room.team.get(m) === t);
        if (members.length || room.bots) teams.push(members);
      }
      if (teams.filter((t) => t.length).length < 2 && !room.bots) return ERR.ROOM_ONE_TEAM;
      plan = { uids: teams.flat(), teams, bots: teams.map((t) => size - t.length) };
    }
    const matchId = this.matches.startRoomMatch({ ...plan, mode: room.mode, arena: room.arena, language: room.language, room: room.code });
    if (!matchId) return ERR.PLAYER_BUSY; // someone is in another match
    room.matchId = matchId;
    room.touchedAt = this.clock.now();
    this.#broadcast(room);
    return null;
  }

  // ------------------------------------------------------------- private

  #hosted(uid) {
    const room = this.#rooms.get(this.#roomOf.get(uid));
    if (!room) return ERR.NOT_IN_ROOM;
    if (room.host !== uid) return ERR.ROOM_HOST_ONLY;
    return room;
  }

  #remove(room, uid) {
    room.members = room.members.filter((m) => m !== uid);
    room.team.delete(uid);
    this.#roomOf.delete(uid);
    if (!room.members.length) {
      this.#rooms.delete(room.code);
      return;
    }
    if (room.host === uid) room.host = room.members[0];
    room.touchedAt = this.clock.now();
    this.#broadcast(room);
  }

  /** Duo and Squad: everyone without a team takes the first free seat. */
  #seat(room) {
    const size = teamSizeFor(room.mode);
    if (size === 1) {
      room.team.clear();
      return;
    }
    for (const m of room.members) {
      if (room.team.has(m)) continue;
      for (let t = 1; t <= ROOM_MAX_PLAYERS / size; t++) {
        if (this.#teamCount(room, t) < size) {
          room.team.set(m, t);
          break;
        }
      }
    }
  }

  #teamCount(room, team) {
    return room.members.filter((m) => room.team.get(m) === team).length;
  }

  /** Rooms nobody has used for a while close, unless a match is on. */
  #sweep() {
    const now = this.clock.now();
    for (const room of [...this.#rooms.values()]) {
      if (room.matchId || now - room.touchedAt < ROOM_IDLE_MS) continue;
      this.#rooms.delete(room.code);
      for (const m of room.members) {
        this.#roomOf.delete(m);
        this.out.toUser(m, S.ROOM_UPDATE, { room: null, closed: true });
      }
    }
  }

  #newCode() {
    let code;
    do code = Array.from({ length: ROOM_CODE_LENGTH }, () => ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)]).join('');
    while (this.#rooms.has(code));
    return code;
  }

  #broadcast(room) {
    const view = this.#view(room);
    for (const m of room.members) this.out.toUser(m, S.ROOM_UPDATE, { room: view });
  }

  #view(room) {
    const size = teamSizeFor(room.mode);
    return {
      code: room.code,
      host: room.host,
      mode: room.mode,
      arena: room.arena,
      language: room.language,
      bots: room.bots,
      playing: Boolean(room.matchId),
      teams: size === 1 ? 0 : ROOM_MAX_PLAYERS / size,
      max: ROOM_MAX_PLAYERS,
      players: room.members.map((uid) => {
        const p = this.profiles.get(uid);
        return { uid, username: p?.username ?? uid, characterId: p?.characterId ?? null, level: p?.level ?? 0, outfit: cleanOutfit(p?.outfit, p?.owned ?? []), team: room.team.get(uid) ?? null };
      }),
    };
  }
}

/** Only the settings a host may set, already checked by the schema. */
function pickSettings({ mode, arena, language = null, bots = false }) {
  return { mode, arena, language, bots: Boolean(bots) };
}
