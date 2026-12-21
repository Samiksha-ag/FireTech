import { ARENAS, PLACEMENT } from '@firetech/shared/constants';
import { loadLanguages } from '../../lib/preferences.js';

export const arenaName = (id) => ARENAS.find((a) => a.id === id)?.name.replace(' Arena', '') ?? id;

/** The language a track step is practised in: the player's choice for that arena, else the first one it offers. */
export function languageFor(arena, arenas) {
  const offered = arenas?.find((a) => a.id === arena)?.languages ?? [];
  const chosen = loadLanguages()[arena];
  return offered.includes(chosen) ? chosen : (offered[0] ?? null);
}

/** Whether a placement test could open a locked step now: it climbs to PLACEMENT.MAX_LEVEL, once a week. */
export function canPlaceFor(step, profile, now = Date.now()) {
  if (step.level > PLACEMENT.MAX_LEVEL) return false;
  const placed = profile?.placements?.[step.arena];
  return !placed || now >= placed.at + PLACEMENT.RETAKE_MS;
}
