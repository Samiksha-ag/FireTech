import { MAX_PARTY_SIZE, MODES, EMOTE_PLAY_MS, teamSizeFor, itemById } from '@firetech/shared/constants';
import { EMOTE_ICONS } from '../../components/emoteMoves.js';

// Where each seat stands on the lobby stage: x is a % of the stage width, scale
// sizes the figure. You stand first; with four in a party everyone fits in a row.
const LAYOUTS = {
  1: [{ x: 50, scale: 1 }],
  2: [
    { x: 38, scale: 1 },
    { x: 68, scale: 0.86 },
  ],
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

/** How many players the party can be for a mode: Solo is just you, Duo two, Squad four. */
export function partyCapacity(mode) {
  return mode === MODES.SOLO ? 1 : Math.min(teamSizeFor(mode) ?? 1, MAX_PARTY_SIZE);
}

/** Seats still free for another invite. Invites waiting for an answer hold a seat, so a duo never ends up with three. */
export function seatsLeft(party, capacity) {
  const filled = (party?.members.length ?? 1) + (party?.invited?.length ?? 0);
  return Math.max(0, capacity - filled);
}

/**
 * The mode to switch to so one more friend can be invited: Solo moves up to Duo,
 * a full Duo to Squad. The mode itself when it already has a seat; null when
 * even Squad is full. Invites still waiting hold a seat.
 */
export function modeForInvite(mode, party) {
  const needed = (party?.members.length ?? 1) + (party?.invited?.length ?? 0) + 1;
  if (partyCapacity(mode) >= needed) return mode;
  if (needed <= partyCapacity(MODES.DUO)) return MODES.DUO;
  if (needed <= partyCapacity(MODES.SQUAD)) return MODES.SQUAD;
  return null;
}

/**
 * The seats on the lobby stage: you with the character you have picked, party
 * members beside you, and open seats that invite friends, as many as the mode
 * has room for (none in Solo, one in Duo, three in Squad).
 */
export function stageSlots({ me, party, characterId, level = 0, capacity = MAX_PARTY_SIZE, outfit = null, emotes = {}, now = 0 }) {
  // ready: true or false for a member who isn't the leader; null for the leader, or with no party.
  const readyOf = (uid) => (!party || party.members.length < 2 || party.leader === uid ? null : (party.ready ?? []).includes(uid));
  const self = { kind: 'player', self: true, uid: me.uid, username: me.username, characterId, level, outfit, leader: Boolean(party && party.leader === me.uid), ready: readyOf(me.uid) };
  const others = (party?.members ?? [])
    .filter((m) => m.uid !== me.uid)
    .map((m) => ({ kind: 'player', self: false, uid: m.uid, username: m.username, characterId: m.characterId, level: m.level ?? 0, outfit: m.outfit ?? null, leader: party.leader === m.uid, ready: readyOf(m.uid) }));
  const players = [self, ...others].slice(0, MAX_PARTY_SIZE).map((p) => ({ ...p, emote: playingEmote(emotes[p.uid], now) }));
  const seats = Math.min(MAX_PARTY_SIZE, Math.max(players.length, capacity, 1));
  const invited = party?.invited?.length ?? 0;
  const open = Array.from({ length: seats - players.length }, (_, i) => ({ kind: 'open', uid: `open-${i}`, invited: i < invited }));
  return [...players, ...open].map((slot, i) => ({ ...slot, ...LAYOUTS[seats][i] }));
}

/**
 * What tapping a teammate on the stage offers: their profile always, a friend
 * request when you aren't friends yet, and Kick when you lead the party.
 * `relation` is relationIn()'s answer: friends, incoming, outgoing or none.
 */
export function seatMenu({ relation, iLead }) {
  const items = ['inspect'];
  if (relation === 'none') items.push('add');
  else if (relation === 'incoming') items.push('accept');
  else if (relation === 'outgoing') items.push('sent');
  if (iLead) items.push('lead', 'kick'); // only the leader runs the party
  return items;
}

/** The emote a player is in the middle of: { style, name, icon, key }, or null once it has played out. */
export function playingEmote(played, now) {
  const it = played ? itemById(played.id) : null;
  if (!it || it.slot !== 'emote' || now - played.at >= EMOTE_PLAY_MS || now < played.at - 1000) return null;
  return { style: it.style, name: it.name, icon: EMOTE_ICONS[it.style] ?? '✨', key: played.at };
}

/** Members the leader is still waiting on: everyone but the leader who hasn't tapped Ready. */
export function notReadyCount(party) {
  if (!party) return 0;
  return party.members.filter((m) => m.uid !== party.leader && !(party.ready ?? []).includes(m.uid)).length;
}

/** The one-line summary of what PLAY will search for. */
export function setupSummary({ arenaName, modeName, languageName = null }) {
  return [arenaName, modeName, languageName].filter(Boolean).join(' · ');
}
