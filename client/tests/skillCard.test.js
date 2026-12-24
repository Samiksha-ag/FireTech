import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchReducer, initialState } from '../src/realtime/matchReducer.js';
import { arenaLine, trustLine, cardUrl, cardIdFromPath, shareText } from '../src/features/skillcard/skillText.js';
import { SERVER_EVENTS as S } from '@firetech/shared/events';

const stats = {
  rank: 'Gold II',
  rating: 1650,
  rated: 150,
  counted: 140,
  notCounted: 10,
  opponents: 96,
  arenas: [
    { arena: 'dsa', matches: 120, wins: 18, top3: 50, answered: 1200, accuracy: 78, enough: true },
    { arena: 'web', matches: 3, wins: 0, top3: 1, answered: 30, accuracy: 40, enough: false },
  ],
};

test('the card lands in state', () => {
  const s = matchReducer(initialState({ uid: '100000001', username: 'ana' }), { type: S.SKILL_CARD, payload: { card: { id: 'abcdefghijkl', since: 5 }, stats }, receivedAt: 1 });
  assert.equal(s.skillCard.card.id, 'abcdefghijkl');
});

test('skill card text and links', () => {
  assert.equal(arenaLine(stats.arenas[0]), 'DSA · 78% accuracy · 120 matches · 18 wins');
  assert.match(arenaLine(stats.arenas[1]), / · 2 more ranked matches to show$/);
  assert.equal(trustLine(stats), '140 ranked matches against 96 different players, never bots. 10 more left out: the same opponent over and over in a day.');
  assert.equal(trustLine({ ...stats, notCounted: 0, counted: 1, opponents: 1 }), '1 ranked match against 1 different player, never bots');
  const url = cardUrl('https://firetech.example/', 'abcdefghijkl');
  assert.equal(url, 'https://firetech.example/card/abcdefghijkl');
  assert.equal(cardIdFromPath('/card/abcdefghijkl'), 'abcdefghijkl');
  assert.equal(cardIdFromPath('/card/abcdefghijkl/'), 'abcdefghijkl');
  assert.equal(cardIdFromPath('/card/short'), null);
  assert.equal(cardIdFromPath('/cards'), null);
  assert.equal(shareText(stats, url), 'FireTech Gold II · DSA: 78% accuracy over 120 ranked matches. Verified Proof-of-Skill card: https://firetech.example/card/abcdefghijkl');
});
