import { ARENAS, MODES, DEFAULT_CHARACTER_ID, teamSizeFor, tierForLevel, learningLevel } from '@firetech/shared/constants';

/**
 * What the lobby will queue for, worked out from the saved setup: an arena that
 * exists, a mode the party fits in, a language the arena offers, and which
 * arenas the server's question bank can run at your level. `topic` is the chapter
 * picked for this arena ({ key, title, level }) or null for the mix of every topic.
 */
export function matchChoice({ setup = {}, profile = null, arenas = null, party = null, languages = {} }) {
  const size = party?.members.length ?? 1;
  const fits = (id) => id === MODES.SOLO || size <= teamSizeFor(id);
  const level = profile?.level.level ?? 0;
  const levelIn = (id) => learningLevel(level, profile?.placements, id);
  const isOpen = (id) => Boolean(arenas?.find((a) => a.id === id)?.tiers.includes(tierForLevel(levelIn(id)).id));
  const arena = ARENAS.some((a) => a.id === setup.arena) ? setup.arena : 'dsa';
  const mode = Object.values(MODES).includes(setup.mode) && fits(setup.mode) ? setup.mode : MODES.SOLO;
  const offered = arenas?.find((a) => a.id === arena)?.languages ?? [];
  const language = offered.includes(languages[arena]) ? languages[arena] : (offered[0] ?? null);
  const topics = arenas?.find((a) => a.id === arena)?.topics ?? [];
  const topic = topics.find((t) => t.key === setup.topics?.[arena]) ?? null;
  return {
    arena,
    mode,
    level,
    tier: tierForLevel(levelIn(arena)),
    offered,
    language,
    topics,
    topic,
    characterId: setup.characterId ?? profile?.characterId ?? DEFAULT_CHARACTER_ID,
    canStart: Boolean(profile) && isOpen(arena),
    fits,
    levelIn,
    isOpen,
  };
}
