#!/usr/bin/env node
// Scriptable players: real Socket.IO clients that queue, ready up and answer
// with a chosen accuracy and latency. Eight of them play a full match; a
// hundred become a load test. Needs the server started with --dev-auth.
//
//   node scripts/bot-client.js --count 3 --accuracy 0.6
//   node scripts/bot-client.js --count 100 --loop --quiet      (load)
//   node scripts/bot-client.js --count 3 --mode duo            (Duo; or squad)
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { io } from 'socket.io-client';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { loadAnswerOracle } from './answerOracle.js';

const { values: opt } = parseArgs({
  options: {
    url: { type: 'string', default: 'http://localhost:3000' },
    count: { type: 'string', default: '1' },
    arena: { type: 'string', default: 'dsa' },
    mode: { type: 'string', default: 'solo' },
    accuracy: { type: 'string', default: '0.7' },
    'min-latency': { type: 'string', default: '2000' },
    'max-latency': { type: 'string', default: '9000' },
    ranked: { type: 'boolean', default: false },
    loop: { type: 'boolean', default: false },
    quiet: { type: 'boolean', default: false },
  },
});

const count = Number(opt.count);
const accuracy = Number(opt.accuracy);
const [minLatency, maxLatency] = [Number(opt['min-latency']), Number(opt['max-latency'])];
const contentDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../content/questions');
const oracle = await loadAnswerOracle(contentDir);

const stats = { matches: 0, wins: 0, errors: 0 };
const say = (name, msg) => opt.quiet || console.log(`[${name}] ${msg}`);
const randomUid = () => String(100_000_000 + Math.floor(Math.random() * 900_000_000));

function runPlayer(n) {
  const username = `sim_${n}`;
  const socket = io(opt.url, { auth: { devUid: randomUid(), username }, transports: ['websocket'] });
  let matchId = null;
  const queue = () =>
    socket.emit(C.QUEUE_JOIN, { mode: opt.mode, arena: opt.arena, ranked: opt.ranked });

  socket.on('connect', () => {
    say(username, 'connected, queueing');
    if (matchId) socket.emit(C.MATCH_REJOIN, { matchId });
    else queue();
  });
  socket.on('connect_error', (err) => say(username, `cannot connect: ${err.message} (is the server running with --dev-auth?)`));

  socket.on(S.MATCH_FOUND, (m) => {
    matchId = m.matchId;
    const bots = m.botFlags.filter(Boolean).length;
    say(username, `match found: ${m.players.length} players (${bots} bots)`);
    socket.emit(C.MATCH_READY, { matchId });
  });

  socket.on(S.ROUND_START, ({ roundIndex, question, deadlineAt, serverNow }) => {
    const window = deadlineAt - serverNow;
    const latency = Math.min(window - 200, minLatency + Math.random() * (maxLatency - minLatency));
    const { correct, wrong } = oracle.optionsFor(question);
    const choice = Math.random() < accuracy ? correct ?? wrong : wrong;
    setTimeout(() => {
      socket.emit(C.ANSWER_SUBMIT, { matchId, roundIndex, optionId: choice, clientSentAt: Date.now() });
    }, Math.max(0, latency));
  });

  socket.on(S.ROUND_RESULT, ({ roundIndex, you }) => {
    if (you) say(username, `round ${roundIndex + 1}: ${you.correct ? 'correct' : 'wrong'}  +${you.points} pts  hp ${you.hp}`);
  });

  socket.on(S.PLAYER_ELIMINATED, ({ uid, placement, reason }) => say(username, `${uid} eliminated (${placement == null ? "team plays on" : `#${placement}`}, ${reason})`));

  socket.on(S.MATCH_END, (end) => {
    stats.matches += 1;
    if (end.you?.placement === 1) stats.wins += 1;
    say(username, end.void ? 'match voided' : `finished #${end.you.placement}  +${end.you.xp} xp  +${end.you.coins} coins`);
    matchId = null;
    if (opt.loop) setTimeout(queue, 1000 + Math.random() * 2000);
    else socket.disconnect();
  });

  socket.on(S.ERROR, ({ code, message }) => {
    stats.errors += 1;
    say(username, `error ${code}: ${message}`);
  });

  return socket;
}

const sockets = Array.from({ length: count }, (_, i) => runPlayer(i + 1));
console.log(`${count} simulated player(s) → ${opt.url}  mode=${opt.mode} arena=${opt.arena} accuracy=${accuracy}`);

process.on('SIGINT', () => {
  console.log(`\nmatches ${stats.matches}, wins ${stats.wins}, errors ${stats.errors}`);
  sockets.forEach((s) => s.disconnect());
  process.exit(0);
});
