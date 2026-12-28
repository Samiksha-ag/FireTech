// The Store and the Wardrobe: buy clothes and weapons with coins, then wear them.
// Cosmetic only. The rules live in shared/constants/wardrobe.js so the client
// shows the same locks the server enforces; the server decides.
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { OUTFIT_SLOTS, ROOM_CARD, EMOTE_COOLDOWN_MS, itemById, isFree, buyBlocked, cleanOutfit, levelForXp } from '@firetech/shared/constants';

const REFUSED = { OWNED: ERR.ITEM_OWNED, PASS: ERR.PASS_ITEM, LEVEL: ERR.ITEM_LOCKED, MATCHES: ERR.ITEM_LOCKED, COINS: ERR.NOT_ENOUGH_COINS };

export class WardrobeService {
  /**
   * @param {object} a
   * @param {import('./profileStore.js').ProfileStore} a.profiles
   * @param {object} a.out      realtime/emitters.js
   * @param {{ refresh(uid): void, of(uid): { members: string[] } | null }} a.parties  so the party sees the new look and your emotes
   * @param {{ now(): number }} [a.clock]
   * @param {object} a.log
   */
  constructor({ profiles, out, parties, clock = { now: () => Date.now() }, log }) {
    Object.assign(this, { profiles, out, parties, clock, log });
  }

  /** uid → when their last emote played */
  #lastEmote = new Map();

  /**
   * emote:play. An emote you own plays for the rest of your party (your own
   * screen plays it straight away). One every couple of seconds; extra taps
   * are dropped quietly, so mashing the button can't flood anyone.
   */
  emote(uid, id) {
    const p = this.profiles.get(uid);
    const it = itemById(id);
    if (!p || it?.slot !== 'emote') return ERR.INTERNAL;
    if (!isFree(it) && !(p.owned ?? []).includes(id)) return ERR.ITEM_NOT_OWNED;
    const now = this.clock.now();
    if (now - (this.#lastEmote.get(uid) ?? -Infinity) < EMOTE_COOLDOWN_MS) return null;
    this.#lastEmote.set(uid, now);
    for (const m of this.parties.of(uid)?.members ?? []) if (m !== uid) this.out.toUser(m, S.PARTY_EMOTE, { uid, id });
    return null;
  }

  /** The player's last tab closed. */
  disconnected(uid) {
    this.#lastEmote.delete(uid);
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

  /** room:card:buy. Resolves to an error code, or null once the cards are yours. */
  async buyRoomCards(uid, count) {
    const p = this.profiles.get(uid);
    if (!p) return ERR.INTERNAL;
    const cost = ROOM_CARD.price * count;
    if ((p.coins ?? 0) < cost) return ERR.NOT_ENOUGH_COINS;
    if (!(await this.profiles.buyRoomCards(uid, count, cost))) return ERR.NOT_ENOUGH_COINS; // the stored balance disagreed: nothing was spent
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
