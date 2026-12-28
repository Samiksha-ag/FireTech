// The Wardrobe: clothes and a hand-held weapon your character wears over its
// suit. Cosmetic only: nothing here changes a match. Bought with coins earned by
// playing (coins are never sold for money). Legend pieces also need a high level
// and many matches, so whoever wears one has clearly played a lot.
// Original designs and names. Each item's `style` picks its drawing on the
// client (components/outfit/), and `colors` tint it: [main, trim].
// Emotes are bought the same way. Any emote you own plays in the lobby (your
// party sees it); the one you equip plays on the result screen when you're MVP.
// Tech Pass items (`pass` set to a season id) are never sold: they are the
// season's tier rewards (shared/constants/pass.js), so only players who climbed
// the pass wear them.

export const OUTFIT_SLOTS = Object.freeze(['top', 'legs', 'feet', 'head', 'eyes', 'hand', 'emote']);

export const SLOT_NAMES = Object.freeze({ top: 'Tops', legs: 'Pants', feet: 'Shoes', head: 'Hats', eyes: 'Glasses', hand: 'Weapons', emote: 'Emotes' });

/** An emote plays this long; a player can start a new one this often (the party sees each). */
export const EMOTE_PLAY_MS = 2600;
export const EMOTE_COOLDOWN_MS = 2000;

/** Rarity sets the frame colour in the Store; legend is the pro tier. */
export const RARITIES = Object.freeze(['common', 'rare', 'epic', 'legend']);

const item = (id, slot, name, style, colors, price, rarity, unlock = {}) => Object.freeze({ id, slot, name, style, colors: Object.freeze(colors), price, rarity, minLevel: unlock.level ?? 0, minMatches: unlock.matches ?? 0, pass: null });
/** A Tech Pass reward: no price, only earned on the season's pass. */
const passItem = (id, slot, name, style, colors, rarity, season) => Object.freeze({ ...item(id, slot, name, style, colors, null, rarity), pass: season });

export const WARDROBE = Object.freeze([
  // tops
  item('tee-starter', 'top', 'Starter Tee', 'tee', ['#3a3f4b', '#ff5a1f'], 0, 'common'),
  item('tee-ember', 'top', 'Ember Tee', 'tee', ['#ff5a1f', '#ffd27a'], 150, 'common'),
  item('tee-binary', 'top', 'Binary Tee', 'tee-print', ['#15171c', '#14e0c8'], 220, 'common'),
  item('shirt-flannel', 'top', 'Debugger Flannel', 'flannel', ['#b3261e', '#1b1b1f'], 300, 'common'),
  item('hoodie-night', 'top', 'Night Shift Hoodie', 'hoodie', ['#1d6f66', '#14e0c8'], 550, 'rare'),
  item('jacket-deploy', 'top', 'Deploy Bomber', 'bomber', ['#3d4a2a', '#ffb400'], 800, 'rare'),
  item('jacket-hackathon', 'top', 'Hackathon Varsity', 'varsity', ['#6d28d9', '#f5f0e6'], 1400, 'epic', { level: 15 }),
  item('coat-forgemaster', 'top', 'Forgemaster Coat', 'forge-coat', ['#1a1210', '#ff7a1a'], 4500, 'legend', { level: 50, matches: 300 }),
  // pants
  item('jeans-denim', 'legs', 'Classic Denim', 'jeans', ['#2f4f86', '#8fb0e0'], 150, 'common'),
  item('joggers-late', 'legs', 'Late Night Joggers', 'joggers', ['#202228', '#ff5a1f'], 200, 'common'),
  item('shorts-hack', 'legs', 'Hack Shorts', 'shorts', ['#c2410c', '#fde68a'], 180, 'common'),
  item('cargo-field', 'legs', 'Field Cargo', 'cargo', ['#4b5320', '#c8b98a'], 600, 'rare'),
  item('pants-chrome', 'legs', 'Chrome Runner Pants', 'joggers', ['#9aa4b2', '#14e0c8'], 1300, 'epic', { level: 20 }),
  item('greaves-magma', 'legs', 'Magma Greaves', 'forge-greaves', ['#1a1210', '#ff7a1a'], 4000, 'legend', { level: 50, matches: 300 }),
  // shoes
  item('kicks-commit', 'feet', 'Clean Commit Kicks', 'sneaker', ['#f2f2f2', '#ff5a1f'], 150, 'common'),
  item('hitops-reload', 'feet', 'Hot Reload Hi-Tops', 'hightop', ['#c81e3a', '#f2f2f2'], 500, 'rare'),
  item('boots-prod', 'feet', 'Prod Boots', 'boot', ['#3b2a1e', '#ffb400'], 650, 'rare'),
  item('runners-overclock', 'feet', 'Overclock Runners', 'sneaker', ['#14e0c8', '#b06cff'], 1200, 'epic', { level: 20 }),
  item('treads-lava', 'feet', 'Lava Treads', 'forge-boot', ['#1a1210', '#ff7a1a'], 4000, 'legend', { level: 50, matches: 300 }),
  // hats
  item('cap-shipit', 'head', 'Ship It Cap', 'cap', ['#ff5a1f', '#15171c'], 150, 'common'),
  item('beanie-cold', 'head', 'Cold Start Beanie', 'beanie', ['#5b6270', '#ffb400'], 220, 'common'),
  item('headset-pro', 'head', 'Pro Headset', 'headset', ['#15171c', '#14e0c8'], 700, 'rare'),
  item('visor-holo', 'head', 'Holo Visor', 'visor', ['#14e0c8', '#b06cff'], 1500, 'epic', { level: 25 }),
  item('crown-ember', 'head', 'Ember Crown', 'crown', ['#ffb400', '#ff3d00'], 6000, 'legend', { level: 60, matches: 500 }),
  // glasses
  item('specs-round', 'eyes', 'Round Specs', 'round', ['#c9a227', '#c9a227'], 120, 'common'),
  item('frames-review', 'eyes', 'Code Review Frames', 'square', ['#15171c', '#15171c'], 160, 'common'),
  item('shades-dark', 'eyes', 'Dark Mode Shades', 'shades', ['#0b0b0e', '#ff5a1f'], 500, 'rare'),
  item('shades-rgb', 'eyes', 'RGB Shades', 'shades-rgb', ['#14e0c8', '#ff5a1f'], 1200, 'epic', { level: 15 }),
  item('lenses-inferno', 'eyes', 'Inferno Lenses', 'forge-visor', ['#ff3d00', '#ffd27a'], 4000, 'legend', { level: 50, matches: 300 }),
  // weapons: held in the right hand, for show
  item('wrench-patch', 'hand', 'Patch Wrench', 'wrench', ['#9aa4b2', '#ff5a1f'], 200, 'common'),
  item('bat-bug', 'hand', 'Bug Bat', 'bat', ['#b07a45', '#15171c'], 250, 'common'),
  item('hammer-merge', 'hand', 'Merge Hammer', 'hammer', ['#5b6270', '#ffb400'], 700, 'rare'),
  item('blade-byte', 'hand', 'Byte Blade', 'blade', ['#14e0c8', '#e6fffb'], 1300, 'epic', { level: 10 }),
  item('staff-stack', 'hand', 'Stack Staff', 'staff', ['#3b2a1e', '#b06cff'], 1800, 'epic', { level: 20 }),
  item('axe-firewall', 'hand', 'Firewall Axe', 'axe', ['#2a2d35', '#ff5a1f'], 2200, 'epic', { level: 30 }),
  item('sword-inferno', 'hand', 'Inferno Compiler', 'forge-sword', ['#1a1210', '#ff7a1a'], 7000, 'legend', { level: 60, matches: 500 }),
  // emotes: `style` names the move (client/src/components/emoteMoves.js)
  item('emote-hello', 'emote', 'Hello World', 'wave', ['#14e0c8', '#e6fffb'], 0, 'common'),
  item('emote-gg', 'emote', 'GG', 'fistpump', ['#ffb400', '#15171c'], 120, 'common'),
  item('emote-shrug', 'emote', 'Works on My Machine', 'shrug', ['#9aa4b2', '#15171c'], 150, 'common'),
  item('emote-cheer', 'emote', 'All Tests Pass', 'cheer', ['#4ade80', '#15171c'], 250, 'common'),
  item('emote-flex', 'emote', 'Flex Mode', 'flex', ['#ff5a1f', '#ffd27a'], 450, 'rare'),
  item('emote-hop', 'emote', 'Hotfix Hop', 'hop', ['#60a5fa', '#e6fffb'], 500, 'rare'),
  item('emote-dance', 'emote', 'Merge Dance', 'dance', ['#b06cff', '#14e0c8'], 1000, 'epic', { level: 10 }),
  item('emote-spin', 'emote', 'Recursion Spin', 'spin', ['#14e0c8', '#b06cff'], 1400, 'epic', { level: 20 }),
  item('emote-inferno', 'emote', 'Inferno Rising', 'inferno', ['#ff3d00', '#ffd27a'], 5000, 'legend', { level: 50, matches: 300 }),
  // Tech Pass Season 1: Ignition (earned on the pass, never sold)
  passItem('cap-ignition', 'head', 'Ignition Cap', 'cap', ['#24140e', '#ff7a1a'], 'rare', 's1'),
  passItem('emote-salute', 'emote', 'Season Salute', 'salute', ['#ff7a1a', '#ffe08a'], 'rare', 's1'),
  passItem('hoodie-ignition', 'top', 'Ignition Hoodie', 'hoodie', ['#2a0f08', '#ff7a1a'], 'epic', 's1'),
  passItem('hitops-afterburner', 'feet', 'Afterburner Hi-Tops', 'hightop', ['#ff5a1f', '#1a1210'], 'epic', 's1'),
  passItem('blade-ignition', 'hand', 'Ignition Blade', 'blade', ['#ff3d00', '#ffe08a'], 'epic', 's1'),
  passItem('varsity-ignition', 'top', 'Ignition Varsity', 'varsity', ['#1a1210', '#ff3d00'], 'legend', 's1'),
  // Tech Pass Season 2: Neon Circuit
  passItem('shades-circuit', 'eyes', 'Circuit Shades', 'shades', ['#0b1a2a', '#14e0c8'], 'rare', 's2'),
  passItem('emote-typing', 'emote', 'Speed Typing', 'typing', ['#14e0c8', '#b06cff'], 'rare', 's2'),
  passItem('joggers-circuit', 'legs', 'Circuit Joggers', 'joggers', ['#101826', '#14e0c8'], 'epic', 's2'),
  passItem('headset-signal', 'head', 'Signal Headset', 'headset', ['#1b1030', '#b06cff'], 'epic', 's2'),
  passItem('staff-packet', 'hand', 'Packet Staff', 'staff', ['#0f2a33', '#14e0c8'], 'epic', 's2'),
  passItem('coat-circuit', 'top', 'Circuit Overcoat', 'forge-coat', ['#0a1420', '#14e0c8'], 'legend', 's2'),
]);

const BY_ID = new Map(WARDROBE.map((i) => [i.id, i]));

export const itemById = (id) => BY_ID.get(id) ?? null;

/** Free items: everyone has them without buying. */
export const isFree = (it) => it?.price === 0;

/** What every new player owns: the free starter tee. */
export const STARTER_ITEMS = Object.freeze(WARDROBE.filter((i) => i.price === 0).map((i) => i.id));

/**
 * Why a player can't buy this yet, or null when they can.
 * @returns {null | { code: 'OWNED' } | { code: 'PASS' } | { code: 'LEVEL', level } | { code: 'MATCHES', matches } | { code: 'COINS', coins }}
 */
export function buyBlocked(it, { level = 0, matchesPlayed = 0, coins = 0, owned = [] }) {
  if (owned.includes(it.id)) return { code: 'OWNED' };
  if (it.pass || typeof it.price !== 'number') return { code: 'PASS' }; // Tech Pass rewards are earned, never sold
  if (level < it.minLevel) return { code: 'LEVEL', level: it.minLevel };
  if (matchesPlayed < it.minMatches) return { code: 'MATCHES', matches: it.minMatches };
  if (coins < it.price) return { code: 'COINS', coins: it.price - coins };
  return null;
}

/**
 * A clean outfit: slot → item id, only real items that are owned and in their
 * own slot. Anything else is dropped, so a stale or forged outfit can't break a
 * drawing or show something the player doesn't have.
 */
export function cleanOutfit(outfit, owned) {
  const out = {};
  for (const slot of OUTFIT_SLOTS) {
    const id = outfit?.[slot];
    const it = id ? itemById(id) : null;
    if (it && it.slot === slot && (owned.includes(id) || it.price === 0)) out[slot] = id;
  }
  return out;
}

/** How many legend pieces an outfit shows (emotes don't count: you can't see them standing still). The lobby gives 2+ a "Pro" glow. */
export const legendCount = (outfit) =>
  Object.entries(outfit ?? {}).filter(([slot, id]) => slot !== 'emote' && itemById(id)?.rarity === 'legend').length;

const RARITY_ORDER = { legend: 0, epic: 1, rare: 2, common: 3 };

/** The pieces a profile shows off: owned legend and Tech Pass items, rarest first (pass items before Store ones of the same rarity). */
export function showcaseOf(owned = [], max = 8) {
  return owned
    .map(itemById)
    .filter((it) => it && (it.rarity === 'legend' || it.pass))
    .sort((a, b) => RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity] || Number(Boolean(b.pass)) - Number(Boolean(a.pass)))
    .slice(0, max)
    .map((it) => it.id);
}

/** The emotes a player can play: the ones they own, and the free ones. */
export function emotesOwned(owned = []) {
  return WARDROBE.filter((i) => i.slot === 'emote' && (i.price === 0 || owned.includes(i.id)));
}
