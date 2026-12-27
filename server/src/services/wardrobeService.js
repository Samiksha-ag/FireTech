// The Store and the Wardrobe: buy clothes and weapons with coins, then wear them.
// Cosmetic only. The rules live in shared/constants/wardrobe.js so the client
// shows the same locks the server enforces; the server decides.
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { OUTFIT_SLOTS, itemById, buyBlocked, cleanOutfit, levelForXp } from '@firetech/shared/constants';

const REFUSED = { OWNED: ERR.ITEM_OWNED, LEVEL: ERR.ITEM_LOCKED, MATCHES: ERR.ITEM_LOCKED, COINS: ERR.NOT_ENOUGH_COINS };

export class WardrobeService {
  /**
   * @param {object} a
   * @param {import('./profileStore.js').ProfileStore} a.profiles
   * @param {object} a.out      realtime/emitters.js
   * @param {{ refresh(uid): void }} a.parties  so the party sees the new look
   * @param {object} a.log
   */
  constructor({ profiles, out, parties, log }) {
    Object.assign(this, { profiles, out, parties, log });
  }

  /** store:buy. Resolves to an error code, or null once the item is yours. */
  async buy(uid, itemId) {
    const p = this.profiles.get(uid);
    const it = itemById(itemId);
    if (!p || !it) return ERR.INTERNAL;
    const why = buyBlocked(it, { level: levelForXp(p.xp ?? 0), matchesPlayed: p.matchesPlayed ?? 0, coins: p.coins ?? 0, owned: p.owned ?? [] });
    if (why) return REFUSED[why.code];
    if (!(await this.profiles.buyItem(uid, it))) return ERR.NOT_ENOUGH_COINS; // the stored balance disagreed: nothing was spent
    this.out.toUser(uid, S.PROFILE_UPDATE, this.profiles.view(uid));
    return null;
  }

  /** outfit:set. `outfit` changes only the slots it names; null takes a slot off. */
  wear(uid, outfit) {
    const p = this.profiles.get(uid);
    if (!p) return ERR.INTERNAL;
    const next = { ...(p.outfit ?? {}) };
    for (const slot of OUTFIT_SLOTS) {
      if (!(slot in outfit)) continue;
      if (outfit[slot] === null) delete next[slot];
      else next[slot] = outfit[slot];
    }
    const clean = cleanOutfit(next, p.owned ?? []);
    if (Object.keys(clean).length !== Object.keys(next).length) return ERR.ITEM_NOT_OWNED;
    this.profiles.setOutfit(uid, clean);
    this.out.toUser(uid, S.PROFILE_UPDATE, this.profiles.view(uid));
    this.parties.refresh(uid);
    return null;
  }
}
