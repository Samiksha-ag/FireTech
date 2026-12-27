// The Wardrobe: clothes and a hand-held weapon your character wears over its
// suit. Cosmetic only: nothing here changes a match. Bought with coins earned by
// playing (coins are never sold for money). Legend pieces also need a high level
// and many matches, so whoever wears one has clearly played a lot.
// Original designs and names. Each item's `style` picks its drawing on the
// client (components/outfit/), and `colors` tint it: [main, trim].

export const OUTFIT_SLOTS = Object.freeze(['top', 'legs', 'feet', 'head', 'eyes', 'hand']);

export const SLOT_NAMES = Object.freeze({ top: 'Tops', legs: 'Pants', feet: 'Shoes', head: 'Hats', eyes: 'Glasses', hand: 'Weapons' });

/** Rarity sets the frame colour in the Store; legend is the pro tier. */
export const RARITIES = Object.freeze(['common', 'rare', 'epic', 'legend']);

const item = (id, slot, name, style, colors, price, rarity, unlock = {}) => Object.freeze({ id, slot, name, style, colors: Object.freeze(colors), price, rarity, minLevel: unlock.level ?? 0, minMatches: unlock.matches ?? 0 });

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
]);

const BY_ID = new Map(WARDROBE.map((i) => [i.id, i]));

export const itemById = (id) => BY_ID.get(id) ?? null;

/** What every new player owns: the free starter tee. */
export const STARTER_ITEMS = Object.freeze(WARDROBE.filter((i) => i.price === 0).map((i) => i.id));

/**
 * Why a player can't buy this yet, or null when they can.
 * @returns {null | { code: 'OWNED' } | { code: 'LEVEL', level } | { code: 'MATCHES', matches } | { code: 'COINS', coins }}
 */
export function buyBlocked(it, { level = 0, matchesPlayed = 0, coins = 0, owned = [] }) {
  if (owned.includes(it.id)) return { code: 'OWNED' };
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

/** How many legend pieces an outfit shows: the lobby gives 2+ a "Pro" glow. */
export const legendCount = (outfit) => Object.values(outfit ?? {}).filter((id) => itemById(id)?.rarity === 'legend').length;
