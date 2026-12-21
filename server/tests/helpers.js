import { matchFormatFor, COUNTDOWN_MS } from '@firetech/shared/constants';
import { Match } from '../src/game/Match.js';
import { buildRoundPlan } from '../src/game/RoundPlanner.js';
import { mulberry32 } from '../src/game/random.js';

const OPTION_IDS = ['a', 'b', 'c', 'd'];

export function makePool(perDifficulty = 30) {
  const pool = [];
  for (const difficulty of ['easy', 'medium', 'hard']) {
    for (let i = 0; i < perDifficulty; i++) {
      pool.push({
        id: `${difficulty}-${i}`,
        arena: 'dsa',
        difficulty,
        format: 'mcq',
        prompt: `Question ${difficulty} #${i}`,
        options: OPTION_IDS.map((id) => ({ id, text: `Option ${id}` })),
        correctOptionId: OPTION_IDS[i % 4],
        explanation: `Explanation ${i}`,
      });
    }
  }
  return pool;
}

/** @param {{ humans?: string[], bots?: {uid: string, performances: object[]}[], ranked?: boolean, ratings?: object, seed?: number }} [opts] */
export function makeMatch({ humans = ['a', 'b', 'c', 'd'], bots = [], ranked = true, ratings = {}, seed = 7, mode = 'solo', teams = {} } = {}) {
  const playerIds = [...humans, ...bots.map((b) => b.uid)];
  const plan = buildRoundPlan({
    pool: makePool(),
    playerIds,
    format: matchFormatFor('medium'),
    rng: mulberry32(seed),
  });
  const players = [
    ...humans.map((uid) => ({ uid, rating: ratings[uid] ?? 1200, rankedMatches: 20, team: teams[uid] ?? null })),
    ...bots.map((b) => ({ uid: b.uid, isBot: true, bot: { performances: b.performances }, team: teams[b.uid] ?? null })),
  ];
  return new Match({ id: 'm1', mode, arena: 'dsa', difficulty: 'medium', ranked, players, plan });
}

/** Opens the lobby, readies every human and runs the countdown. Returns the round-start events. */
export function startMatch(match, at = 0) {
  match.open(at);
  for (const p of match.players.values()) if (!p.isBot) match.markReady(p.uid, at);
  return match.tick(at + COUNTDOWN_MS);
}

export function optionFor(match, uid, correct) {
  const q = match.questionFor(uid);
  return correct ? q.correctOptionId : q.options.find((o) => o.id !== q.correctOptionId).id;
}

export function answer(match, uid, correct, at) {
  return match.submitAnswer(uid, { roundIndex: match.roundIndex, optionId: optionFor(match, uid, correct) }, at);
}

/** Every listed (alive) player answers 1 s in; the round then closes for anyone silent. */
export function playRound(match, decisions, offsetMs = 1000) {
  const at = match.round.dispatchedAt + offsetMs;
  const events = [];
  for (const [uid, correct] of Object.entries(decisions)) {
    if (match.players.get(uid)?.alive) events.push(...answer(match, uid, correct, at));
  }
  if (match.phase === 'ROUND_ACTIVE') events.push(...match.tick(match.round.closesAt));
  return events;
}

/** Jumps to the end of the current timed phase. */
export function advance(match) {
  return match.tick(match.phaseEndsAt);
}

/** Plays until the match ends. `decide(uid, roundIndex)` returns whether a human answers correctly. */
export function playToEnd(match, decide) {
  const events = [];
  for (let guard = 0; match.isLive(); guard++) {
    if (guard > 200) throw new Error('Match did not finish');
    if (match.phase === 'ROUND_ACTIVE') {
      const decisions = {};
      for (const p of match.players.values()) {
        if (!p.isBot && p.alive && p.connected) decisions[p.uid] = decide(p.uid, match.roundIndex);
      }
      events.push(...playRound(match, decisions));
    } else {
      events.push(...advance(match));
    }
  }
  return events;
}

export const ofType = (events, type) => events.filter((e) => e.type === type);
export const errorCodes = (events) => ofType(events, 'error').map((e) => e.payload.code);
