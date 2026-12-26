import { MAX_PARTY_SIZE } from '@firetech/shared/constants';

// Where each seat stands on the lobby stage: x is a % of the stage width, scale
// sizes the figure. You stand first; with four in a party everyone fits in a row.
const LAYOUTS = {
  3: [
    { x: 50, scale: 1 },
    { x: 19, scale: 0.8 },
    { x: 81, scale: 0.8 },
  ],
  4: [
    { x: 38, scale: 1 },
    { x: 13, scale: 0.78 },
    { x: 63, scale: 0.84 },
    { x: 87, scale: 0.78 },
  ],
};

/**
 * The seats on the lobby stage: you in the middle with the character you have
 * picked, party members beside you, and open seats (up to three in all) that
 * invite friends. A full party of four fills the row.
 */
export function stageSlots({ me, party, characterId, level = 0 }) {
  const self = { kind: 'player', self: true, uid: me.uid, username: me.username, characterId, level, leader: Boolean(party && party.leader === me.uid) };
  const others = (party?.members ?? [])
    .filter((m) => m.uid !== me.uid)
    .map((m) => ({ kind: 'player', self: false, uid: m.uid, username: m.username, characterId: m.characterId, level: m.level ?? 0, leader: party.leader === m.uid }));
  const players = [self, ...others].slice(0, MAX_PARTY_SIZE);
  const seats = players.length >= 4 ? 4 : 3;
  const invited = party?.invited?.length ?? 0;
  const open = Array.from({ length: seats - players.length }, (_, i) => ({ kind: 'open', uid: `open-${i}`, invited: i < invited }));
  return [...players, ...open].map((slot, i) => ({ ...slot, ...LAYOUTS[seats][i] }));
}

/** The one-line summary of what PLAY will search for. */
export function setupSummary({ arenaName, modeName, languageName = null }) {
  return [arenaName, modeName, languageName].filter(Boolean).join(' · ');
}
