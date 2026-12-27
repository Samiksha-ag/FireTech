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
  team = null, // Duo/Squad: "team-1"…; null in Solo, where every player is their own side
  abilities = [], // Knowledge Abilities brought to this casual match (ability ids), each usable once
  outfit = null, // Wardrobe look (slot → item id), for the MVP card; null for bots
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
    team,
    abilities: [...abilities],
    outfit,
    usedAbilities: [],
    activeAbility: null, // { roundIndex, id, removed? }: used this round, so a replayed round keeps it
    hp: START_HP,
    score: 0,
    streak: 0,
    correctCount: 0,
    latencies: [],
    alive: true,
    placement: null,
    eliminatedRound: null,
    eliminatedReason: null, // hp | disconnect | left
    reviveStreak: 0, // Squad revive round: right answers in a row while knocked out
    revived: false, // the one revive a match allows has been used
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
    team: p.team ?? null,
    rating: p.rating,
    hp: p.hp,
    score: p.score,
    streak: p.streak,
    alive: p.alive,
    revived: Boolean(p.revived),
    placement: p.placement,
    connected: p.connected,
    answered,
  };
}

/** The side a player is on: their team, or themselves in Solo. */
export const sideOf = (p) => p.team ?? p.uid;

/** Better standing first: higher score, then more HP, then uid for determinism. */
export function byStanding(a, b) {
  return b.score - a.score || b.hp - a.hp || (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0);
}
