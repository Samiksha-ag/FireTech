import { START_HP, START_RATING, DEFAULT_CHARACTER_ID } from '@firetech/shared/constants';

/**
 * One participant. Plain data so the whole match can be snapshotted as JSON.
 * `bot.performances[roundIndex]` = { correct, latencyMs } decides a bot's answer.
 */
export function createMatchPlayer({
  uid,
  username = uid,
  rating = START_RATING,
  rankedMatches = 0,
  isBot = false,
  bot = null,
  characterId = DEFAULT_CHARACTER_ID,
}) {
  if (!uid) throw new TypeError('A match player needs a uid');
  return {
    uid,
    username,
    rating,
    rankedMatches,
    isBot,
    bot,
    characterId,
    hp: START_HP,
    score: 0,
    streak: 0,
    correctCount: 0,
    latencies: [],
    alive: true,
    placement: null,
    eliminatedRound: null,
    eliminatedReason: null, // hp | disconnect | left
    left: false, // pressed Exit: gets no more match events and cannot rejoin
    connected: true,
    ready: isBot,
    disconnectedAt: null,
  };
}

/** What every client may know about a player. Never includes answers. */
export function publicPlayer(p, answered = false) {
  return {
    uid: p.uid,
    username: p.username,
    isBot: p.isBot,
    characterId: p.characterId,
    rating: p.rating,
    hp: p.hp,
    score: p.score,
    streak: p.streak,
    alive: p.alive,
    placement: p.placement,
    connected: p.connected,
    answered,
  };
}

/** Better standing first: higher score, then more HP, then uid for determinism. */
export function byStanding(a, b) {
  return b.score - a.score || b.hp - a.hp || (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0);
}
