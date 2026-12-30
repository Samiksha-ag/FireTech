import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { pathFor, pageFor, arenaPage, arenaOfPage } from '../src/lib/routes.js';
import { matchChoice } from '../src/features/home/matchChoice.js';

describe('page addresses', () => {
  test('every page opens at its own address and comes back from it', () => {
    for (const page of ['home', 'modes', 'character', 'learn', 'events', 'leaderboard', 'community', 'skillcard', 'review', 'skills', 'tracks', 'cup', 'training', 'friends']) {
      assert.equal(pageFor(pathFor(page)), page, page);
    }
  });

  test('each arena has its own page under Modes', () => {
    assert.equal(pathFor(arenaPage('dsa')), '/modes/dsa');
    assert.equal(pageFor('/modes/system-design'), arenaPage('system-design'));
    assert.equal(arenaOfPage(pageFor('/modes/core-cs/')), 'core-cs');
    assert.equal(arenaOfPage('modes'), null);
    assert.equal(pageFor('/modes/DSA!'), 'home', 'nothing odd becomes an arena page');
  });

  test('a trailing slash or an unknown address is fine', () => {
    assert.equal(pageFor('/modes/'), 'modes');
    assert.equal(pageFor('/notes'), 'review', 'old Battle Notes links open Review');
    assert.equal(pageFor('/nope'), 'home');
    assert.equal(pageFor(''), 'home');
  });

  test('practice and placement have no address, and the public card page is not taken', () => {
    assert.equal(pathFor('practice'), null);
    assert.equal(pathFor('placement'), null);
    assert.notEqual(pathFor('skillcard'), '/card');
    assert.ok(!['/privacy', '/terms', '/reset'].includes(pathFor('community')));
  });
});

const profile = { level: { level: 3 }, placements: {}, characterId: 'pixel' };
const arenas = [
  { id: 'dsa', tiers: ['starter', 'beginner'], languages: ['python', 'java'] },
  { id: 'ai', tiers: ['starter', 'beginner'], languages: [] },
];

describe('match setup', () => {
  test('defaults: DSA, solo, your profile character, the first language', () => {
    const c = matchChoice({ profile, arenas });
    assert.equal(c.arena, 'dsa');
    assert.equal(c.mode, 'solo');
    assert.equal(c.characterId, 'pixel');
    assert.equal(c.language, 'python');
    assert.equal(c.canStart, true);
  });

  test('keeps what you saved, and a language the arena offers', () => {
    const c = matchChoice({ setup: { arena: 'dsa', mode: 'duo', characterId: 'cipher' }, profile, arenas, languages: { dsa: 'java' } });
    assert.deepEqual([c.arena, c.mode, c.characterId, c.language], ['dsa', 'duo', 'cipher', 'java']);
  });

  test('a party too big for duo plays solo; an unknown arena or mode falls back', () => {
    const party = { members: [{}, {}, {}] };
    assert.equal(matchChoice({ setup: { mode: 'duo' }, profile, arenas, party }).mode, 'solo');
    assert.equal(matchChoice({ setup: { mode: 'squad' }, profile, arenas, party }).mode, 'squad');
    const odd = matchChoice({ setup: { arena: 'gone', mode: 'chaos' }, profile, arenas });
    assert.deepEqual([odd.arena, odd.mode], ['dsa', 'solo']);
  });

  test('arenas the server cannot run yet are closed; nothing starts before the profile loads', () => {
    const c = matchChoice({ setup: { arena: 'development' }, profile, arenas });
    assert.equal(c.isOpen('development'), false);
    assert.equal(c.canStart, false);
    assert.equal(matchChoice({ arenas }).canStart, false);
  });
});
