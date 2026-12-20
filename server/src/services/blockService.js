// Blocking: a player you block can't add you, can't be in your party, and never
// lands in the same match (MatchmakingQueue reads the block lists). Blocking
// also ends any friendship or request between you. Knows nothing about sockets.
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { MAX_BLOCKED } from '@firetech/shared/constants';

export class BlockService {
  /**
   * @param {object} a
   * @param {import('./profileStore.js').ProfileStore} a.profiles
   * @param {import('./friendService.js').FriendService} a.friends
   * @param {import('./partyService.js').PartyService} a.parties
   * @param {object} a.out realtime/emitters.js
   */
  constructor({ profiles, friends, parties, out }) {
    Object.assign(this, { profiles, friends, parties, out });
  }

  /** A tab opened: send its block list. */
  connected(uid) {
    return this.#send(uid);
  }

  async block(uid, target) {
    if (target === uid) return ERR.FRIEND_SELF;
    if (!(await this.profiles.cards([target])).has(target)) return ERR.PLAYER_NOT_FOUND;
    const mine = await this.profiles.blockedBy(uid);
    if (!mine.includes(target)) {
      if (mine.length >= MAX_BLOCKED) return ERR.BLOCK_LIMIT;
      await this.profiles.block(uid, target);
      await this.friends.remove(uid, target); // unfriends, or cancels a request either way
      if (this.parties.of(uid)?.members.includes(target)) this.parties.leave(uid); // you walk away; they keep the rest
    }
    await this.#send(uid);
    return null;
  }

  async unblock(uid, target) {
    await this.profiles.unblock(uid, target);
    await this.#send(uid);
    return null;
  }

  async #send(uid) {
    const ids = await this.profiles.blockedBy(uid);
    const cards = await this.profiles.cards(ids);
    this.out.toUser(uid, S.BLOCKED_UPDATE, { blocked: ids.map((id) => cards.get(id)).filter(Boolean) });
  }
}
