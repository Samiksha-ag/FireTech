// Custom Rooms (shared/constants/rooms.js): a private match among friends.
// The host makes a room and shares its code; anyone with the code joins (no
// friendship needed: that's what sharing the code means). The host picks the
// format (1v1 to 4v4, or Free-for-all), arena and bots, can remove a player,
// and starts the match with two or more players, using one Room Card. In the
// team formats everyone picks a side. After the match the room is still there,
// so the same group can go again. Rooms live in memory, like parties.
import { randomInt } from 'node:crypto';
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { ARENAS, cleanOutfit, roomFormatById, ROOM_MIN_PLAYERS, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, ROOM_IDLE_MS, chapterByKey } from '@firetech/shared/constants';

export class RoomService {
  /** code → { code, host, format, arena, language, topic, difficulty, bots, members: uid[], team: Map<uid, number>, matchId, touchedAt } */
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
    const room = { code, host: uid, format: '1v1', arena: ARENAS[0].id, language: null, topic: null, difficulty: null, bots: false, members: [uid], team: new Map(), matchId: null, touchedAt: this.clock.now() };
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
    if (room.members.length >= roomFormatById(room.format).max) return ERR.ROOM_FULL;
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

  /**
   * The host changes the format, arena, language or bots. A new format deals
   * the teams again. A smaller format than the players in the room is refused:
   * remove someone first.
   */
  configure(uid, settings) {
    const room = this.#hosted(uid);
    if (typeof room === 'string') return room;
    if (room.matchId) return ERR.ROOM_PLAYING;
    const next = pickSettings({ ...room, ...settings });
    if (room.members.length > roomFormatById(next.format).max) return ERR.ROOM_FULL;
    const formatBefore = room.format;
    Object.assign(room, next);
    if (room.format !== formatBefore) room.team.clear();
    room.touchedAt = this.clock.now();
    this.#seat(room);
    this.#broadcast(room);
    return null;
  }

  /** Team formats: move to the other team, if it has a free seat. */
  pickTeam(uid, team) {
    const room = this.#rooms.get(this.#roomOf.get(uid));
    if (!room) return ERR.NOT_IN_ROOM;
    if (room.matchId) return ERR.ROOM_PLAYING;
    const f = roomFormatById(room.format);
    if (!f.teams || team > f.teams) return ERR.ROOM_TEAM_FULL;
    if (room.team.get(uid) === team) return null;
    if (this.#teamCount(room, team) >= f.teamSize) return ERR.ROOM_TEAM_FULL;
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
    const f = roomFormatById(room.format);
    let plan;
    if (!f.teams || f.teamSize === 1) {
      // Free-for-all, or a 1v1 (a two-player Solo): everyone for themselves.
      if (f.teams && new Set(room.members.map((m) => room.team.get(m))).size < 2) return ERR.ROOM_ONE_TEAM;
      plan = { uids: [...room.members], bots: room.bots ? f.max - room.members.length : 0 };
    } else {
      // Two teams. Short a player? Bots on fills the seat; bots off plays short-handed (a 2v1 is fine).
      const teams = [1, 2].map((t) => room.members.filter((m) => room.team.get(m) === t));
      if (teams.some((t) => !t.length) && !room.bots) return ERR.ROOM_ONE_TEAM;
      plan = { uids: teams.flat(), teams, bots: teams.map((t) => (room.bots ? f.teamSize - t.length : 0)) };
    }
    if (!this.profiles.roomCardsOf(uid)) return ERR.NO_ROOM_CARD;
    const matchId = this.matches.startRoomMatch({ ...plan, mode: f.mode, arena: room.arena, language: room.language, topic: room.topic, difficulty: room.difficulty, room: room.code });
    if (!matchId) return ERR.PLAYER_BUSY; // someone is in another match
    this.profiles.useRoomCard(uid); // only once the match is really on
    this.out.toUser(uid, S.PROFILE_UPDATE, this.profiles.view(uid));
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

  /** Team formats: everyone without a team takes a seat on the smaller side (team 1 on a tie). */
  #seat(room) {
    const f = roomFormatById(room.format);
    if (!f.teams) {
      room.team.clear();
      return;
    }
    for (const m of room.members) {
      if (room.team.has(m)) continue;
      const [a, b] = [this.#teamCount(room, 1), this.#teamCount(room, 2)];
      const t = a <= b ? 1 : 2;
      if (this.#teamCount(room, t) < f.teamSize) room.team.set(m, t);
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
    const f = roomFormatById(room.format);
    return {
      code: room.code,
      host: room.host,
      format: room.format,
      arena: room.arena,
      language: room.language,
      topic: room.topic,
      difficulty: room.difficulty,
      bots: room.bots,
      playing: Boolean(room.matchId),
      teams: f.teams,
      teamSize: f.teamSize,
      max: f.max,
      players: room.members.map((uid) => {
        const p = this.profiles.get(uid);
        return { uid, username: p?.username ?? uid, characterId: p?.characterId ?? null, level: p?.level ?? 0, outfit: cleanOutfit(p?.outfit, p?.owned ?? []), team: room.team.get(uid) ?? null };
      }),
    };
  }
}

/** Only the settings a host may set, already checked by the schema. A topic the arena lacks becomes the mix. */
function pickSettings({ format, arena, language = null, topic = null, difficulty = null, bots = false }) {
  return { format, arena, language, topic: topic && chapterByKey(arena, topic) ? topic : null, difficulty, bots: Boolean(bots) };
}
