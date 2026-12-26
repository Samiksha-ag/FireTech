// How each FireTech character looks as a person: skin, hair colour and hair
// style. Cosmetic only, like the characters themselves. Original designs.
const LOOKS = {
  kernel: { skin: '#c68a5e', shade: '#9c6440', hair: '#1d1a1a', style: 'short' },
  cipher: { skin: '#8d5a3b', shade: '#6b412a', hair: '#121212', style: 'long', lashes: true },
  pixel: { skin: '#f1c7a5', shade: '#d39d7a', hair: '#e879b9', style: 'bob', lashes: true },
  vector: { skin: '#a86b45', shade: '#7f4d30', hair: '#2a1c14', style: 'short' },
  lambda: { skin: '#e0ac83', shade: '#b98260', hair: '#d9d3ff', style: 'ponytail', lashes: true },
  glitch: { skin: '#d39a72', shade: '#a8714f', hair: '#f43f5e', style: 'mohawk' },
  quanta: { skin: '#5c3b28', shade: '#422a1c', hair: '#f1f5f9', style: 'long', lashes: true },
  nibble: { skin: '#f0c09a', shade: '#c99470', hair: '#7a4a1e', style: 'spiky' },
  overclock: { skin: '#b57a52', shade: '#8c5a39', hair: '#0f2a22', style: 'bun', lashes: true },
  singularity: { skin: '#9a6040', shade: '#764730', hair: '#f4e4b0', style: 'spiky' },
};

export function lookFor(characterId) {
  return LOOKS[characterId] ?? LOOKS.kernel;
}

/**
 * Every character's look grows with the player's level, so you can tell a
 * veteran at a glance. Each step keeps the ones before it.
 */
export const LOOK_TIERS = Object.freeze([
  { level: 10, name: 'Neon stripes' },
  { level: 20, name: 'Aura' },
  { level: 40, name: 'Energy wings' },
  { level: 60, name: 'Orbit ring' },
  { level: 80, name: 'Fire aura' },
]);

/** 0 for levels 0–9, then 1 to 5 as each look unlocks. */
export function lookTier(level = 0) {
  return LOOK_TIERS.filter((t) => level >= t.level).length;
}

/** The next look a player is working towards, or null at the top. */
export function nextLook(level = 0) {
  return LOOK_TIERS.find((t) => level < t.level) ?? null;
}
