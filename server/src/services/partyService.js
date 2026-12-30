// Parties: up to four friends who queue together and land in the same match
// (rivals in Solo; one team in Duo and Squad, which a party must fit).
// Parties live only in memory. They are lost on restart, like a queue would be,
// and a player whose last tab closes leaves their party.
//
// The leader invites online friends, or shares an invite link (WhatsApp, copy)
// that anyone can open, can remove a member or take back an invite, and is the
// only one who can start a search. Everyone else taps Ready first; entering a
// match clears it, so each match starts with a fresh Ready.
// Any change to a party that is searching cancels the search, so a match never
// forms with someone who just left or without someone who just joined.
import { randomUUID, randomBytes } from 'node:crypto';
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { MAX_PARTY_SIZE, PARTY_INVITE_TTL_MS, PARTY_LINK_TTL_MS, PRESENCE, cleanOutfit } from '@firetech/shared/constants';

export class PartyService {
  /** partyId → { id, leader, members: uid[], invites: Map<uid, expiresAt>, ready: Set<uid>, link: { code, size, expiresAt } | null } */
  #parties = new Map();
  /** uid → partyId */
  #partyOf = new Map();
  /** invite link code → partyId */
  #codes = new Map();

  /**
   * @param {object} a
   * @param {object} a.out          realtime/emitters.js
   * @param {{ now(): number }} a.clock
   * @param {import('./profileStore.js').ProfileStore} a.profiles
   * @param {import('./friendService.js').FriendService} a.friends
   * @param {{ matchIdFor(uid): string|null, isQueued(uid): boolean, cancelSearch(uid): string|null }} a.matches
   * @param {object} a.log
   */
  constructor({ out, clock, profiles, friends, matches, log }) {
    Object.assign(this, { out, clock, profiles, friends, matches, log });
  }

  /** For matchmaking: the party `uid` is in, or null. */
  of(uid) {
    const party = this.#parties.get(this.#partyOf.get(uid));
    if (!party) return null;
    const notReady = party.members.filter((m) => m !== party.leader && !party.ready.has(m));
    return { id: party.id, leader: party.leader, members: [...party.members], notReady };
  }

  // ----------------------------------------------------------- lifecycle

  /** A tab opened: show it the party, if any. */
  connected(uid) {
    const party = this.#parties.get(this.#partyOf.get(uid));
    if (party) this.out.toUser(uid, S.PARTY_UPDATE, { party: this.#view(party) });
  }

  /** A member's look changed (their outfit): the whole party sees it. */
  refresh(uid) {
    const party = this.#parties.get(this.#partyOf.get(uid));
    if (party) this.#broadcast(party);
  }

  /** A member went into a match (or came out): going in clears their Ready. */
  presenceChanged(uid) {
    const party = this.#parties.get(this.#partyOf.get(uid));
    if (party && this.matches.matchIdFor(uid) && party.ready.delete(uid)) this.#broadcast(party);
  }

  /** The player's last tab closed: they leave their party, and the others are told they went offline. */
  disconnected(uid) {
    if (this.#partyOf.has(uid)) this.leave(uid, 'offline');
  }

  // ------------------------------------------------------------ commands
  // Each returns an error code for the caller to send back, or null.

  invite(uid, target) {
    if (target === uid) return ERR.FRIEND_SELF;
    if (!this.friends.areFriends(uid, target)) return ERR.NOT_FRIENDS;
    const where = this.friends.presenceOf(target);
    if (where === PRESENCE.OFFLINE) return ERR.PLAYER_OFFLINE;
    if (where === PRESENCE.IN_MATCH) return ERR.PLAYER_BUSY;
    if (this.matches.matchIdFor(uid)) return ERR.ALREADY_IN_MATCH;

    let party = this.#parties.get(this.#partyOf.get(uid));
    if (party && party.leader !== uid) return ERR.PARTY_LEADER_ONLY;
    if (party?.members.includes(target)) return null; // already in: nothing to do
    if (party && party.members.length >= MAX_PARTY_SIZE) return ERR.PARTY_FULL;
    if (!party) party = this.#create(uid);

    const expiresAt = this.clock.now() + PARTY_INVITE_TTL_MS;
    party.invites.set(target, expiresAt);
    // A duration, not a time: the client's clock may not agree with ours.
    this.out.toUser(target, S.PARTY_INVITED, { partyId: party.id, from: this.#card(uid), size: party.members.length, expiresInMs: PARTY_INVITE_TTL_MS });
    this.#broadcast(party);
    return null;
  }

  respond(uid, { partyId, accept }) {
    const party = this.#parties.get(partyId);
    const expiresAt = party?.invites.get(uid);
    if (!party || expiresAt === undefined || expiresAt < this.clock.now()) {
      party?.invites.delete(uid);
      return ERR.INVITE_EXPIRED;
    }
    party.invites.delete(uid);
    if (!accept) {
      this.#settle(party);
      return null;
    }
    if (this.matches.matchIdFor(uid)) return ERR.ALREADY_IN_MATCH;
    if (party.members.length >= MAX_PARTY_SIZE) return ERR.PARTY_FULL;

    this.#add(party, uid);
    return null;
  }

  /** A member says they are ready for the leader to start, or takes it back. */
  setReady(uid, ready) {
    const party = this.#parties.get(this.#partyOf.get(uid));
    if (!party) return ERR.NOT_IN_PARTY;
    if (party.leader === uid || ready === party.ready.has(uid)) return null; // the leader is ready by pressing Play
    if (ready) party.ready.add(uid);
    else {
      party.ready.delete(uid);
      this.#stopSearch(party); // not ready any more: no match without them
    }
    this.#broadcast(party);
    return null;
  }

  /**
   * The leader makes an invite link (or keeps the one they have, for another
   * 30 minutes). `size` is the team size of the mode they picked, so a Duo link
   * fills one seat. Starts a party if they have none yet.
   */
  link(uid, size) {
    if (this.matches.matchIdFor(uid)) return ERR.ALREADY_IN_MATCH;
    let party = this.#parties.get(this.#partyOf.get(uid));
    if (party && party.leader !== uid) return ERR.PARTY_LEADER_ONLY;
    if (!party) party = this.#create(uid);
    this.#dropExpired(party);
    let code = party.link?.code;
    if (!code) {
      do code = randomBytes(6).toString('base64url');
      while (this.#codes.has(code));
      this.#codes.set(code, party.id);
    }
    party.link = { code, size: Math.min(size, MAX_PARTY_SIZE), expiresAt: this.clock.now() + PARTY_LINK_TTL_MS };
    this.#broadcast(party);
    return null;
  }

  /** Opened an invite link: in you go, friends or not, while it lasts and a seat is free. */
  join(uid, code) {
    const party = this.#parties.get(this.#codes.get(code));
    if (party) this.#dropExpired(party);
    if (!party || party.link?.code !== code) return ERR.LINK_INVALID;
    if (party.members.includes(uid)) return null; // opened your own link
    if (this.matches.matchIdFor(uid)) return ERR.ALREADY_IN_MATCH;
    if (party.members.length >= party.link.size) return ERR.PARTY_FULL;
    // Blocking keeps two players apart, either way round. The same answer as a dead
    // link, so nobody learns from it who blocked them.
    const mine = this.profiles.get(uid)?.blocked ?? [];
    if (party.members.some((m) => mine.includes(m) || (this.profiles.get(m)?.blocked ?? []).includes(uid))) return ERR.LINK_INVALID;
    party.invites.delete(uid);
    this.#add(party, uid);
    return null;
  }

  /** reason: 'left' (they chose to) or 'offline' (their last tab closed); the others are told which. */
  leave(uid, reason = 'left') {
    const party = this.#parties.get(this.#partyOf.get(uid));
    if (!party) return ERR.NOT_IN_PARTY;
    const username = this.#card(uid).username;
    const wasLeader = party.leader === uid;
    this.#stopSearch(party);
    party.members = party.members.filter((m) => m !== uid);
    party.ready.delete(uid);
    this.#partyOf.delete(uid);
    if (wasLeader) party.leader = party.members[0] ?? null;
    party.ready.delete(party.leader);
    this.out.toUser(uid, S.PARTY_UPDATE, { party: null });
    this.#settle(party, { uid, username, reason, newLeader: wasLeader && party.leader ? this.#card(party.leader).username : null });
    return null;
  }

  /** The leader removes a member, or takes back an invite that is still waiting. */
  kick(uid, target) {
    const party = this.#parties.get(this.#partyOf.get(uid));
    if (!party) return ERR.NOT_IN_PARTY;
    if (party.leader !== uid) return ERR.PARTY_LEADER_ONLY;
    if (target === uid) return ERR.FRIEND_SELF;
    if (party.invites.delete(target)) {
      this.#settle(party);
      return null;
    }
    if (!party.members.includes(target)) return ERR.NOT_PARTY_MEMBER;
    this.#stopSearch(party);
    party.members = party.members.filter((m) => m !== target);
    party.ready.delete(target);
    this.#partyOf.delete(target);
    this.out.toUser(target, S.PARTY_UPDATE, { party: null, kickedBy: this.#card(uid).username });
    this.#settle(party, { uid: target, username: this.#card(target).username, reason: 'kicked', by: uid });
    return null;
  }

  /**
   * The leader hands the party to another member, who now starts the searches.
   * A search under way stops (the new leader starts it again); the old leader
   * taps Ready like any member.
   */
  promote(uid, target) {
    const party = this.#parties.get(this.#partyOf.get(uid));
    if (!party) return ERR.NOT_IN_PARTY;
    if (party.leader !== uid) return ERR.PARTY_LEADER_ONLY;
    if (target === uid) return ERR.FRIEND_SELF;
    if (!party.members.includes(target)) return ERR.NOT_PARTY_MEMBER;
    this.#stopSearch(party);
    party.leader = target;
    party.ready.delete(target);
    party.ready.delete(uid);
    this.#broadcast(party);
    return null;
  }

  // ------------------------------------------------------------- private

  #create(uid) {
    const party = { id: randomUUID(), leader: uid, members: [uid], invites: new Map(), ready: new Set(), link: null };
    this.#parties.set(party.id, party);
    this.#partyOf.set(uid, party.id);
    return party;
  }

  /** In through an invite or a link: their own search and party end, this party's search stops. */
  #add(party, uid) {
    if (this.matches.isQueued(uid)) this.matches.cancelSearch(uid);
    if (this.#partyOf.has(uid)) this.leave(uid); // one party at a time
    this.#stopSearch(party);
    party.members.push(uid);
    this.#partyOf.set(uid, party.id);
    this.#broadcast(party);
  }

  /** A party that is searching stops: its line-up just changed. */
  #stopSearch(party) {
    const searching = party.members.find((m) => this.matches.isQueued(m));
    if (searching) this.matches.cancelSearch(searching);
  }

  /**
   * Keeps a party that still means something; disbands one left alone with nobody invited and no live link.
   * `left`: who just went and why ({ uid, username, reason, newLeader?, by? }), told to those still there.
   */
  #settle(party, left = null) {
    this.#dropExpired(party);
    if (party.members.length > 1 || (party.members.length === 1 && (party.invites.size > 0 || party.link))) {
      this.#broadcast(party, left);
      return;
    }
    this.#parties.delete(party.id);
    if (party.link) this.#codes.delete(party.link.code);
    for (const m of party.members) {
      this.#partyOf.delete(m);
      this.out.toUser(m, S.PARTY_UPDATE, { party: null, ...(left ? { left } : {}) });
    }
  }

  #dropExpired(party) {
    const now = this.clock.now();
    for (const [uid, at] of party.invites) if (at < now) party.invites.delete(uid);
    if (party.link && party.link.expiresAt < now) {
      this.#codes.delete(party.link.code);
      party.link = null;
    }
  }

  #broadcast(party, left = null) {
    this.#dropExpired(party);
    const view = this.#view(party);
    for (const m of party.members) this.out.toUser(m, S.PARTY_UPDATE, { party: view, ...(left ? { left } : {}) });
  }

  #view(party) {
    return {
      id: party.id,
      leader: party.leader,
      members: party.members.map((m) => this.#card(m)),
      invited: [...party.invites.keys()],
      ready: [...party.ready],
      // A duration, not a time, like invites: the client's clock may not agree with ours.
      link: party.link ? { code: party.link.code, size: party.link.size, expiresInMs: party.link.expiresAt - this.clock.now() } : null,
    };
  }

  #card(uid) {
    const p = this.profiles.get(uid);
    return { uid, username: p?.username ?? uid, characterId: p?.characterId ?? null, level: p?.level ?? 0, rating: p?.rating ?? null, outfit: cleanOutfit(p?.outfit, p?.owned ?? []) };
  }
}
