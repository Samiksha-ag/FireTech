// Pure helpers for the Store: what a card says and which button it shows.
import { buyBlocked } from '@firetech/shared/constants';

export const RARITY_LOOK = Object.freeze({
  common: { name: 'Common', hue: '#9aa4b2' },
  rare: { name: 'Rare', hue: '#14e0c8' },
  epic: { name: 'Epic', hue: '#b06cff' },
  legend: { name: 'Legend', hue: '#ffb400' },
});

export const SLOT_ICONS = Object.freeze({ top: '👕', legs: '👖', feet: '👟', head: '🧢', eyes: '🕶', hand: '⚔', emote: '😀' });

/** "LV 50 · 300 matches": what unlocks an item, or '' when nothing does. */
export function unlockText(item) {
  const parts = [];
  if (item.minLevel) parts.push(`LV ${item.minLevel}`);
  if (item.minMatches) parts.push(`${item.minMatches} matches`);
  return parts.join(' · ');
}

/**
 * Where an item stands for this player:
 *   wearing | owned (wear it) | buy | short (not enough coins: `need` more) | locked (`why`).
 * Free items count as owned.
 */
export function itemStatus(item, profile) {
  const owned = profile?.owned ?? [];
  const worn = profile?.outfit ?? {};
  if (worn[item.slot] === item.id) return { kind: 'wearing' };
  if (item.price === 0 || owned.includes(item.id)) return { kind: 'owned' };
  const why = buyBlocked(item, { level: profile?.level?.level ?? 0, matchesPlayed: profile?.matchesPlayed ?? 0, coins: profile?.coins ?? 0, owned });
  if (!why) return { kind: 'buy' };
  if (why.code === 'COINS') return { kind: 'short', need: why.coins };
  return { kind: 'locked', why: unlockText(item) };
}

/** The outfit on the preview: what you wear, with the item you're looking at tried on. */
export function tryOn(outfit, item) {
  return item ? { ...(outfit ?? {}), [item.slot]: item.id } : { ...(outfit ?? {}) };
}
