// Parties: up to four friends who queue together and land in the same match
// (rivals in Solo; one team in Duo and Squad, which a party must fit).
// Parties live only in memory. They are lost on restart, like a queue would be,
// and a player whose last tab closes leaves their party.
//
// The leader invites online friends, can remove a member or take back an invite,
// and is the only one who can start a search.
// Any change to a party that is searching cancels the search, so a match never
// forms with someone who just left or without someone who just joined.
import { randomUUID } from 'node:crypto';
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { MAX_PARTY_SIZE, PARTY_INVITE_TTL_MS, PRESENCE, cleanOutfit } from '@firetech/shared/constants';

export class PartyService {
  /** partyId → { id, leader, members: uid[], invites: Map<uid, expiresAt> } */
  #parties = new Map();
  /** uid → partyId */
  #partyOf = new Map();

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
    return party ? { id: party.id, leader: party.leader, members: [...party.members] } : null;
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

  /** The player's last tab closed: they leave their party. */
  disconnected(uid) {
    if (this.#partyOf.has(uid)) this.leave(uid);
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
    if (!party) {
      party = { id: randomUUID(), leader: uid, members: [uid], invites: new Map() };
      this.#parties.set(party.id, party);
      this.#partyOf.set(uid, party.id);
    }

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

    if (this.matches.isQueued(uid)) this.matches.cancelSearch(uid); // their own search ends
    if (this.#partyOf.has(uid)) this.leave(uid); // one party at a time
    this.#stopSearch(party);
    party.members.push(uid);
    this.#partyOf.set(uid, party.id);
    this.#broadcast(party);
    return null;
  }

  leave(uid) {
    const party = this.#parties.get(this.#partyOf.get(uid));
    if (!party) return ERR.NOT_IN_PARTY;
    this.#stopSearch(party);
    party.members = party.members.filter((m) => m !== uid);
    this.#partyOf.delete(uid);
    if (party.leader === uid) party.leader = party.members[0] ?? null;
    this.out.toUser(uid, S.PARTY_UPDATE, { party: null });
    this.#settle(party);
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
    this.#partyOf.delete(target);
    this.out.toUser(target, S.PARTY_UPDATE, { party: null, kickedBy: this.#card(uid).username });
    this.#settle(party);
    return null;
  }

  // ------------------------------------------------------------- private

  /** A party that is searching stops: its line-up just changed. */
  #stopSearch(party) {
    const searching = party.members.find((m) => this.matches.isQueued(m));
    if (searching) this.matches.cancelSearch(searching);
  }

  /** Keeps a party that still means something; disbands one left alone with nobody invited. */
  #settle(party) {
    this.#dropExpired(party);
    if (party.members.length > 1 || (party.members.length === 1 && party.invites.size > 0)) {
      this.#broadcast(party);
      return;
    }
    this.#parties.delete(party.id);
    for (const m of party.members) {
      this.#partyOf.delete(m);
      this.out.toUser(m, S.PARTY_UPDATE, { party: null });
    }
  }

  #dropExpired(party) {
    const now = this.clock.now();
    for (const [uid, at] of party.invites) if (at < now) party.invites.delete(uid);
  }

  #broadcast(party) {
    this.#dropExpired(party);
    const view = this.#view(party);
    for (const m of party.members) this.out.toUser(m, S.PARTY_UPDATE, { party: view });
  }

  #view(party) {
    return {
      id: party.id,
      leader: party.leader,
      members: party.members.map((m) => this.#card(m)),
      invited: [...party.invites.keys()],
    };
  }

  #card(uid) {
    const p = this.profiles.get(uid);
    return { uid, username: p?.username ?? uid, characterId: p?.characterId ?? null, level: p?.level ?? 0, rating: p?.rating ?? null, outfit: cleanOutfit(p?.outfit, p?.owned ?? []) };
  }
}
