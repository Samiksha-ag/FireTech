// Runs the Mongo repositories against a real mongod (a replica set, because
// match summaries use transactions, as on Atlas). `npm run test:db`.
// The first run downloads a MongoDB binary into the user cache (~100 MB).
// The version is pinned so a new mongodb-memory-server never swaps it silently.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { connectMongo } from '../../src/repos/mongo/index.js';
import { DuplicateKeyError } from '../../src/repos/memory.js';
import { ProfileStore } from '../../src/services/profileStore.js';
import { AuthService } from '../../src/auth/authService.js';
import { createAccessTokens } from '../../src/auth/tokens.js';
import { FakeClock } from '../../src/lib/clock.js';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { writeBackup, listBackups, backupInfo, restoreBackup, backupName } from '../../src/services/backup.js';

let replSet;
let db;

before(async () => {
  replSet = await MongoMemoryReplSet.create({ binary: { version: '7.0.24' }, replSet: { count: 1, storageEngine: 'wiredTiger' } });
  db = await connectMongo(replSet.getUri('firetech_test'));
});
after(async () => {
  await db?.close();
  await replSet?.stop();
});

const user = (n) => ({ uid: String(100000000 + n), email: `p${n}@example.com`, username: `player_${n}`, passwordHash: 'scrypt$x' });

describe('users', () => {
  test('create, find, profile defaults, character', async () => {
    await db.users.create(user(1));
    assert.deepEqual(await db.users.findByEmail('p1@example.com'), { uid: '100000001', username: 'player_1', passwordHash: 'scrypt$x', suspendedUntil: null });
    const p = await db.users.findProfile('100000001');
    assert.equal(p.xp, 0);
    assert.equal(p.rating, 1200);
    assert.equal(p.characterId, 'kernel');
    assert.equal(p.passwordHash, undefined, 'profile reads never carry the password hash');
    assert.equal(p.email, undefined);
    await db.users.setCharacter('100000001', 'glitch');
    assert.equal((await db.users.findProfile('100000001')).characterId, 'glitch');
    assert.equal(await db.users.findProfile('999999999'), null);
    assert.deepEqual((await db.users.findProfile('100000001')).placements, {}, 'no placements until a test is taken');
    await db.users.setPlacement('100000001', 'dsa', { level: 25, at: 1000 });
    await db.users.setPlacement('100000001', 'core-cs', { level: 8, at: 2000 });
    await db.users.setPlacement('100000001', 'dsa', { level: 35, at: 3000 });
    assert.deepEqual((await db.users.findProfile('100000001')).placements, { dsa: { level: 35, at: 3000 }, 'core-cs': { level: 8, at: 2000 } });
    assert.deepEqual((await db.users.findProfile('100000001')).fixed, []);
    await db.users.setFixed('100000001', ['q1', 'q2']);
    assert.deepEqual((await db.users.findProfile('100000001')).fixed, ['q1', 'q2']);
    assert.deepEqual([(await db.users.findProfile('100000001')).chapters, (await db.users.findProfile('100000001')).track], [[], null]);
    await db.users.addChapter('100000001', 'dsa:0');
    await db.users.addChapter('100000001', 'dsa:0');
    await db.users.addChapter('100000001', 'core-cs:2');
    await db.users.setTrack('100000001', 'placements');
    const withTrack = await db.users.findProfile('100000001');
    assert.deepEqual([withTrack.chapters, withTrack.track], [['dsa:0', 'core-cs:2'], 'placements']);
  });

  test('duplicates are reported by field: email, username (any case), uid', async () => {
    await db.users.create(user(2));
    const field = async (u) => {
      try {
        await db.users.create(u);
        return null;
      } catch (err) {
        assert.ok(err instanceof DuplicateKeyError, String(err));
        return err.field;
      }
    };
    assert.equal(await field({ ...user(3), email: 'p2@example.com' }), 'email');
    assert.equal(await field({ ...user(3), username: 'PLAYER_2' }), 'username');
    assert.equal(await field({ ...user(3), uid: '100000002' }), 'uid');
  });
});

describe('refresh tokens', () => {
  test('of two simultaneous uses exactly one is fresh; families revoke together', async () => {
    const expiresAt = new Date(Date.now() + 60_000);
    await db.refreshTokens.insert({ hash: 'h1', uid: '100000001', username: 'player_1', family: 'f1', expiresAt });
    await db.refreshTokens.insert({ hash: 'h2', uid: '100000001', username: 'player_1', family: 'f1', expiresAt });
    const results = await Promise.all([db.refreshTokens.markUsed('h1', new Date()), db.refreshTokens.markUsed('h1', new Date())]);
    assert.deepEqual(results.map((r) => r.status).sort(), ['fresh', 'reused']);
    assert.equal(results.find((r) => r.status === 'reused').token.family, 'f1');
    await db.refreshTokens.revokeFamily('f1');
    assert.equal((await db.refreshTokens.markUsed('h2', new Date())).status, 'missing');
  });

  test('the auth service works end to end on Mongo', async () => {
    const clock = new FakeClock(Date.now());
    const auth = new AuthService({ users: db.users, refreshTokens: db.refreshTokens, accessTokens: createAccessTokens({ secret: 'k'.repeat(40) }), clock });
    const s = await auth.register({ email: 'Zed@Example.com', username: 'zed', password: 'long enough' });
    const again = await auth.login({ email: 'zed@example.com', password: 'long enough' });
    assert.equal(again.user.uid, s.user.uid);
    const next = await auth.refresh(again.refreshToken);
    assert.equal(next.user.username, 'zed');
  });
});

describe('match persistence', () => {
  const summary = (matchId, extra = {}) => ({
    matchId,
    mode: 'solo',
    arena: 'dsa',
    difficulty: 'easy',
    ranked: true,
    rated: true,
    void: false,
    startedAt: 1,
    endedAt: 2,
    players: [
      { uid: '100000010', isBot: false, placement: 1, xp: 450, coins: 60, ratingBefore: 1200, ratingAfter: 1228 },
      { uid: '100000011', isBot: false, placement: 2, xp: 300, coins: 40, ratingBefore: 1200, ratingAfter: 1190 },
      { uid: 'bot-1', isBot: true, placement: 3, xp: 0, coins: 0 },
    ],
    rounds: [{ roundIndex: 0, answers: [] }],
    ...extra,
  });

  test('snapshots round-trip exactly and are deleted with the match', async () => {
    const snap = { v: 1, id: 'm-snap', phase: 'ROUND_ACTIVE', players: [{ uid: 'a', hp: 70 }], nested: { 'odd.key': 1, $odd: 2 }, phaseEndsAt: null };
    await db.persistence.saveSnapshot('m-snap', snap);
    await db.persistence.saveSnapshot('m-snap', { ...snap, phase: 'ROUND_RESOLVE' });
    const live = await db.persistence.loadLiveSnapshots();
    assert.deepEqual(live, [{ ...snap, phase: 'ROUND_RESOLVE' }], 'upserted, not duplicated');
    await db.persistence.deleteSnapshot('m-snap');
    assert.deepEqual(await db.persistence.loadLiveSnapshots(), []);
  });

  test('a finished match pays every human once, in one transaction, even if saved twice', async () => {
    await db.users.create(user(10));
    await db.users.create(user(11));
    await db.models.User.updateOne({ uid: '100000010' }, { $unset: { mvps: 1 } }); // an account from before MVPs were counted
    await db.persistence.saveMatchSummary(summary('m-1', { mvp: '100000010' }));
    await db.persistence.saveMatchSummary(summary('m-1', { mvp: '100000010' })); // a retry must not pay twice

    const winner = await db.users.findProfile('100000010');
    assert.deepEqual(
      { xp: winner.xp, coins: winner.coins, wins: winner.wins, played: winner.matchesPlayed, rating: winner.rating, ranked: winner.rankedMatches },
      { xp: 450, coins: 60, wins: 1, played: 1, rating: 1228, ranked: 1 },
    );
    const second = await db.users.findProfile('100000011');
    assert.equal(second.wins, 0);
    assert.equal(winner.mvps, 1, 'the MVP count starts from nothing');
    assert.equal(second.mvps, 0);
    assert.equal(second.rating, 1190);
    assert.equal(await db.models.Match.countDocuments({ _id: 'm-1' }), 1);
  });

  test('a casual match leaves rating alone; a void match pays nothing', async () => {
    await db.persistence.saveMatchSummary(summary('m-2', { ranked: false, rated: false }));
    let p = await db.users.findProfile('100000010');
    assert.equal(p.rating, 1228, 'unchanged by casual play');
    assert.equal(p.matchesPlayed, 2);

    await db.persistence.saveMatchSummary(summary('m-3', { void: true, rated: false }));
    p = await db.users.findProfile('100000010');
    assert.equal(p.matchesPlayed, 2, 'void matches are recorded but pay nothing');
    assert.equal(await db.models.Match.countDocuments({ _id: 'm-3' }), 1);
  });

  test('after a "restart", a fresh profile store sees the stored progress', async () => {
    const store = new ProfileStore({ repo: db.users });
    await store.load({ uid: '100000010', username: 'player_10' });
    const view = store.view('100000010');
    assert.equal(view.xp, 900, 'two paid matches of 450');
    assert.equal(view.wins, 2);
    assert.equal(view.rating, 1228);
    assert.ok(view.level.level >= 0);
  });

  test('a leave penalty takes XP off, but never below zero', async () => {
    await db.users.create(user(12)); // a brand-new player with 0 XP
    await db.persistence.saveMatchSummary(
      summary('m-leave', {
        ranked: false,
        rated: false,
        players: [
          { uid: '100000010', isBot: false, placement: 8, xp: -50, coins: 0, left: true },
          { uid: '100000012', isBot: false, placement: 7, xp: -50, coins: 0, left: true },
        ],
      }),
    );
    const veteran = await db.users.findProfile('100000010');
    assert.equal(veteran.xp, 850, '900 − 50');
    assert.equal(veteran.matchesPlayed, 3, 'm-1, m-2 and this one; the void m-3 does not count');
    const rookie = await db.users.findProfile('100000012');
    assert.equal(rookie.xp, 0, 'clamped at zero, not −50');
    assert.equal(rookie.coins, 0);
    assert.equal(rookie.rating, 1200, 'casual: rating untouched');
  });

  test('recent opponents: humans from the latest non-void matches, newest first, once each', async () => {
    await db.persistence.saveMatchSummary(
      summary('m-recent', {
        ranked: false,
        rated: false,
        arena: 'core-cs',
        endedAt: 10,
        players: [
          { uid: '100000013', isBot: false, placement: 1, xp: 0, coins: 0 },
          { uid: '100000010', isBot: false, placement: 2, xp: 0, coins: 0 },
        ],
      }),
    );
    const met = await db.persistence.recentOpponents('100000010', 10);
    assert.deepEqual(met[0], { uid: '100000013', lastPlayedAt: 10, arena: 'core-cs' });
    assert.deepEqual(met.map((m) => m.uid).sort(), ['100000011', '100000012', '100000013'], 'no bots, not yourself, no repeats');
    assert.deepEqual(await db.persistence.recentOpponents('100000010', 1), [met[0]], 'only the last N matches are read');
    const plan = await db.models.Match.find({ 'players.uid': '100000010', void: { $ne: true } }).sort({ endedAt: -1 }).explain();
    assert.match(JSON.stringify(plan.queryPlanner.winningPlan), /IXSCAN/, 'served by the players.uid + endedAt index');
  });

  test('answersOf: one player\'s answers per match, newest first, paged by endedAt', async () => {
    const withAnswers = (matchId, endedAt) =>
      summary(matchId, {
        ranked: false,
        rated: false,
        endedAt,
        players: [{ uid: '100000014', isBot: false, placement: 1, xp: 0, coins: 0 }],
        rounds: [
          { roundIndex: 0, difficulty: 'easy', answers: [{ uid: '100000014', questionId: 'q-a', optionId: 'b', correct: false }, { uid: 'bot-1', questionId: 'q-a', optionId: 'a', correct: true }] },
          { roundIndex: 1, difficulty: 'easy', answers: [{ uid: '100000014', questionId: 'q-b', optionId: 'c', correct: true }] },
        ],
      });
    await db.persistence.saveMatchSummary(withAnswers('n-1', 100));
    await db.persistence.saveMatchSummary(withAnswers('n-2', 200));
    const [newest, older] = await db.persistence.answersOf('100000014', { limit: 5 });
    assert.deepEqual([newest.matchId, older.matchId], ['n-2', 'n-1']);
    assert.deepEqual(newest.answers, [
      { roundIndex: 0, difficulty: 'easy', questionId: 'q-a', optionId: 'b', correct: false },
      { roundIndex: 1, difficulty: 'easy', questionId: 'q-b', optionId: 'c', correct: true },
    ]);
    assert.deepEqual((await db.persistence.answersOf('100000014', { before: 200, limit: 5 })).map((m) => m.matchId), ['n-1']);
  });

  test('Daily Showdown: the streak is saved with the match, and a day\'s results read back', async () => {
    await db.users.create(user(51));
    await db.users.create(user(52));
    const streak = { day: '2026-03-01', count: 3, best: 5, shield: false };
    const showdown = (matchId, day, players) => summary(matchId, { ranked: false, rated: false, showdown: day, players });
    const human = (n, score, extra = {}) => ({ uid: user(n).uid, isBot: false, placement: 1, xp: 100, coins: 10, score, correct: 4, avgLatencyMs: 2500, ...extra });
    await db.persistence.saveMatchSummary(showdown('sd-1', '2026-03-01', [human(51, 700, { showdownStreak: streak }), { uid: 'bot-1', isBot: true, placement: 2, xp: 0, coins: 0, score: 900 }]));
    await db.persistence.saveMatchSummary(showdown('sd-2', '2026-03-01', [human(52, 300)]));
    await db.persistence.saveMatchSummary(showdown('sd-3', '2026-02-28', [human(52, 999)]));
    await db.persistence.saveMatchSummary({ ...showdown('sd-4', '2026-03-01', [human(52, 5000)]), void: true });

    assert.deepEqual((await db.users.findProfile(user(51).uid)).showdown, streak);
    assert.equal((await db.users.findProfile(user(52).uid)).showdown, null, 'no streak in the summary: none stored');
    const rows = await db.persistence.showdownResults('2026-03-01');
    assert.deepEqual(rows.map((r) => [r.uid, r.score]).sort(), [[user(51).uid, 700], [user(52).uid, 300]], 'humans only, that day only, no void match');
    assert.deepEqual(Object.keys(rows[0]).sort(), ['avgLatencyMs', 'correct', 'endedAt', 'score', 'uid']);
    const store = new ProfileStore({ repo: db.users });
    await store.load({ uid: user(51).uid, username: 'player_51' });
    assert.deepEqual(store.view(user(51).uid).showdown, streak, 'after a restart too');
  });

  test('Knowledge Abilities: the loadout is saved to the account; an old account has none', async () => {
    const u = user(57);
    await db.users.create(u);
    assert.deepEqual((await db.users.findProfile(u.uid)).loadout, []);
    await db.users.setLoadout(u.uid, ['shield', 'scan']);
    assert.deepEqual((await db.users.findProfile(u.uid)).loadout, ['shield', 'scan']);
  });

  test('Wardrobe: a purchase spends coins and adds the item in one update, never twice or on credit', async () => {
    const u = user(91);
    await db.users.create(u);
    const fresh = await db.users.findProfile(u.uid);
    assert.deepEqual([fresh.owned, fresh.outfit], [[], {}], 'an old account owns nothing');
    await db.models.User.updateOne({ uid: u.uid }, { $set: { coins: 300 } });
    assert.equal(await db.users.buyItem(u.uid, 'tee-ember', 150), true);
    assert.equal(await db.users.buyItem(u.uid, 'tee-ember', 150), false, 'already owned');
    assert.equal(await db.users.buyItem(u.uid, 'hoodie-night', 550), false, 'not enough coins');
    const [first, second] = await Promise.all([db.users.buyItem(u.uid, 'cap-shipit', 150), db.users.buyItem(u.uid, 'bat-bug', 150)]);
    assert.deepEqual([first, second].sort(), [false, true], 'two buys at once cannot both spend the last 150');
    await db.users.setOutfit(u.uid, { top: 'tee-ember' });
    const after = await db.users.findProfile(u.uid);
    assert.equal(after.coins, 0);
    assert.equal(after.owned.length, 2);
    assert.deepEqual(after.outfit, { top: 'tee-ember' });
  });

  test('Mail: the inbox and delivered keys round-trip; news lists only what is still running', async () => {
    const u = user(93);
    await db.users.create(u);
    const fresh = await db.users.findProfile(u.uid);
    assert.deepEqual([fresh.mail, fresh.mailGot], [[], []], 'an old account has an empty inbox');
    const mail = [{ id: 'welcome', kind: 'welcome', title: 'Hi', body: 'Hello', coins: 200, sentAt: 1, expiresAt: null, read: false, claimed: false }];
    await db.users.setMail(u.uid, mail, ['welcome']);
    assert.equal(await db.users.grant(u.uid, 200, { mail: [{ ...mail[0], read: true, claimed: true }] }), true);
    const after = await db.users.findProfile(u.uid);
    assert.deepEqual([after.coins, after.mail[0].claimed, after.mailGot], [200, true, ['welcome']]);

    const now = Date.now();
    await db.models.News.create({ _id: 'news-live', title: 'Live', body: 'On', coins: 50, sentAt: now - 2, expiresAt: now + 60_000 });
    await db.models.News.create({ _id: 'news-done', title: 'Done', body: 'Off', coins: 0, sentAt: now - 3, expiresAt: now - 1 });
    assert.deepEqual((await db.users.news(now)).map((n) => [n.id, n.coins]), [['news-live', 50]]);
  });

  test('Tech Pass: progress round-trips; a tier reward adds coins and items without dropping a Store buy', async () => {
    const u = user(94);
    await db.users.create(u);
    const fresh = await db.users.findProfile(u.uid);
    assert.deepEqual([fresh.pass, fresh.passClaimed], [null, []], 'an old account has no pass yet');
    await db.users.setPass(u.uid, { season: 's1', xp: 520 });
    await db.models.User.updateOne({ uid: u.uid }, { $set: { coins: 500 } });
    assert.equal(await db.users.buyItem(u.uid, 'tee-ember', 150), true);
    assert.equal(await db.users.grant(u.uid, 90, { passClaimed: [1, 2, 3, 4, 5] }, ['cap-ignition']), true);
    const after = await db.users.findProfile(u.uid);
    assert.deepEqual(after.pass, { season: 's1', xp: 520 });
    assert.deepEqual(after.passClaimed, [1, 2, 3, 4, 5]);
    assert.deepEqual([...after.owned].sort(), ['cap-ignition', 'tee-ember']);
    assert.equal(after.coins, 500 - 150 + 90);
  });

  test('Room Cards: bought only with enough coins; used one at a time, never below zero', async () => {
    const u = user(95);
    await db.users.create(u);
    assert.equal((await db.users.findProfile(u.uid)).roomCards, 0);
    assert.equal(await db.users.buyRoomCards(u.uid, 1, 500), false, 'no coins yet');
    await db.models.User.updateOne({ uid: u.uid }, { $set: { coins: 1200 } });
    assert.equal(await db.users.buyRoomCards(u.uid, 2, 1000), true);
    await db.users.useRoomCard(u.uid);
    await db.users.useRoomCard(u.uid);
    await db.users.useRoomCard(u.uid);
    const after = await db.users.findProfile(u.uid);
    assert.deepEqual([after.coins, after.roomCards], [200, 0]);
  });

  test('Proof-of-Skill: rated history with only the answer fields, and a card id that belongs to one player', async () => {
    const [a, b] = [user(55), user(56)];
    await db.users.create(a);
    await db.users.create(b);
    const game = (matchId, endedAt, extra = {}) =>
      summary(matchId, {
        endedAt,
        players: [
          { uid: a.uid, isBot: false, placement: 1, xp: 10, coins: 1, ratingBefore: 1200, ratingAfter: 1216 },
          { uid: b.uid, isBot: false, placement: 2, xp: 10, coins: 1, ratingBefore: 1200, ratingAfter: 1184 },
        ],
        rounds: [
          { roundIndex: 0, difficulty: 'easy', answers: [{ uid: a.uid, questionId: 'q1', optionId: 'a', correct: true }, { uid: b.uid, questionId: 'q1', optionId: 'b', correct: false }] },
          { roundIndex: 1, difficulty: 'easy', answers: [{ uid: a.uid, questionId: 'q2', optionId: null, correct: false }] },
        ],
        ...extra,
      });
    await db.persistence.saveMatchSummary(game('ps-1', 100));
    await db.persistence.saveMatchSummary(game('ps-2', 200));
    await db.persistence.saveMatchSummary(game('ps-3', 300, { ranked: false, rated: false }));
    const rows = await db.persistence.ratedHistory(a.uid, 10);
    assert.deepEqual(rows, [
      { matchId: 'ps-2', arena: 'dsa', endedAt: 200, placement: 1, opponents: [b.uid], answered: 2, correct: 1 },
      { matchId: 'ps-1', arena: 'dsa', endedAt: 100, placement: 1, opponents: [b.uid], answered: 2, correct: 1 },
    ]);
    assert.equal((await db.persistence.ratedHistory(a.uid, 1)).length, 1);

    await db.users.setCard(a.uid, { id: 'abcdefghijkl', since: 5 });
    assert.equal(await db.users.uidForCard('abcdefghijkl'), a.uid);
    assert.deepEqual((await db.users.findProfile(a.uid)).card, { id: 'abcdefghijkl', since: 5 });
    await assert.rejects(db.users.setCard(b.uid, { id: 'abcdefghijkl', since: 6 }), (err) => err?.code === 11000, 'one id, one player');
    await db.users.setCard(a.uid, null);
    assert.equal(await db.users.uidForCard('abcdefghijkl'), null);
    assert.equal((await db.users.findProfile(b.uid)).card, null);
  });

  test('College Wars: a season\'s results read back, one row per team, without void matches', async () => {
    const war = (matchId, season, winner, extra = {}) =>
      summary(matchId, {
        mode: 'war',
        ranked: false,
        rated: false,
        war: { day: '2026-12-27', season, colleges: { 'team-1': 'alpha.ac.in', 'team-2': 'beta.edu.in' } },
        players: [
          { uid: 'bot-1', isBot: true, team: winner, placement: 1, xp: 0, coins: 0 },
          { uid: 'bot-2', isBot: true, team: winner === 'team-1' ? 'team-2' : 'team-1', placement: 2, xp: 0, coins: 0 },
        ],
        ...extra,
      });
    await db.persistence.saveMatchSummary(war('w-1', '2026-Q4', 'team-2'));
    await db.persistence.saveMatchSummary(war('w-2', '2026-Q3', 'team-1'));
    await db.persistence.saveMatchSummary(war('w-3', '2026-Q4', 'team-1', { void: true }));
    assert.deepEqual(await db.persistence.warResults('2026-Q4'), [
      { matchId: 'w-1', day: '2026-12-27', college: 'alpha.ac.in', won: false },
      { matchId: 'w-1', day: '2026-12-27', college: 'beta.edu.in', won: true },
    ]);
    const indexes = await db.persistence.Match.collection.indexes();
    assert.ok(indexes.some((i) => i.key['war.season'] === 1), 'read from an index');
  });

  test('Campus Wars: one college email per account, a season record per match, and college names', async () => {
    const [a, b] = [user(53), user(54)];
    await db.users.create(a);
    await db.users.create(b);
    const campus = { college: 'iitb.ac.in', emailHash: 'hash-53', graduationYear: 2027, verifiedAt: 5 };
    await db.users.setCampus(a.uid, campus);
    await assert.rejects(db.users.setCampus(b.uid, { ...campus, verifiedAt: 6 }), (err) => err instanceof DuplicateKeyError && err.field === 'campusEmail');
    await db.users.setCampus(b.uid, { ...campus, emailHash: 'hash-54' });
    assert.deepEqual((await db.users.findProfile(a.uid)).campus, campus);

    const Q4 = Date.UTC(2026, 11, 1);
    const game = (matchId, endedAt, rated, ratingBefore) =>
      summary(matchId, { ranked: rated, rated, endedAt, players: [{ uid: a.uid, isBot: false, placement: 1, xp: 10, coins: 1, ratingBefore, ratingAfter: ratingBefore + 20 }] });
    await db.persistence.saveMatchSummary(game('c-1', Q4, false, 1200));
    await db.persistence.saveMatchSummary(game('c-2', Q4 + 1, true, 1200));
    let p = await db.users.findProfile(a.uid);
    assert.deepEqual(p.season, { id: '2026-Q4', matches: 2, ratingStart: 1200 });
    assert.equal(p.lastRankedAt, Q4 + 1);
    await db.persistence.saveMatchSummary(game('c-3', Date.UTC(2027, 0, 2), false, 1220));
    p = await db.users.findProfile(a.uid);
    assert.deepEqual(p.season, { id: '2027-Q1', matches: 1, ratingStart: 1220 }, 'a new season starts over');

    const players = await db.users.campusPlayers();
    assert.deepEqual(players.map((x) => x.uid).sort(), [a.uid, b.uid]);
    assert.equal(players.find((x) => x.uid === a.uid).season.id, '2027-Q1');
    await db.models.College.updateOne({ _id: 'iitb.ac.in' }, { $set: { name: 'IIT Bombay' } }, { upsert: true });
    assert.equal((await db.users.collegeNames()).get('iitb.ac.in'), 'IIT Bombay');
  });

  test('Victory Badges: wins count per India-time month; losses and Custom Rooms add nothing', async () => {
    const a = user(58);
    await db.users.create(a);
    const game = (matchId, endedAt, placement, extra = {}) => summary(matchId, { ranked: false, rated: false, endedAt, ...extra, players: [{ uid: a.uid, isBot: false, placement, xp: 10, coins: 1 }] });
    await db.persistence.saveMatchSummary(game('v-1', Date.UTC(2026, 11, 5), 1));
    await db.persistence.saveMatchSummary(game('v-2', Date.UTC(2026, 11, 6), 1));
    await db.persistence.saveMatchSummary(game('v-3', Date.UTC(2026, 11, 7), 2));
    await db.persistence.saveMatchSummary(game('v-4', Date.UTC(2026, 11, 8), 1, { custom: true }));
    await db.persistence.saveMatchSummary(game('v-5', Date.UTC(2026, 11, 31, 20), 1)); // already January in India
    await db.persistence.saveMatchSummary(game('v-5', Date.UTC(2026, 11, 31, 20), 1)); // a retry counts once
    assert.deepEqual((await db.users.findProfile(a.uid)).winMonths, { '2026-12': 2, '2027-01': 1 });
  });
});

describe('likes', () => {
  test('one vote per voter and profile; counts; taking it back; a deleted account takes its votes', async () => {
    const at = new Date(5);
    await db.likes.set('100000801', '100000803', 1, at);
    await db.likes.set('100000801', '100000803', 1, at);
    await db.likes.set('100000802', '100000803', -1, at);
    assert.deepEqual(await db.likes.counts('100000803'), { likes: 1, dislikes: 1 });
    assert.equal(await db.likes.mine('100000801', '100000803'), 1);
    await db.likes.set('100000801', '100000803', -1, at);
    assert.deepEqual(await db.likes.counts('100000803'), { likes: 0, dislikes: 2 });
    await db.likes.set('100000802', '100000803', 0, at);
    assert.equal(await db.likes.mine('100000802', '100000803'), 0);
    await db.likes.set('100000803', '100000801', 1, at);
    await db.likes.removeUser('100000801');
    assert.deepEqual(await db.likes.counts('100000803'), { likes: 0, dislikes: 0 });
    assert.deepEqual(await db.likes.counts('100000801'), { likes: 0, dislikes: 0 });
  });
});

describe('friends', () => {
  const A = '100000701';
  const B = '100000702';
  const C2 = '100000703';

  test('request, accept, list from both sides, remove', async () => {
    assert.equal(await db.friends.request(A, B, 1_000), 'sent');
    assert.equal(await db.friends.request(A, B, 2_000), 'exists', 'asking twice changes nothing');
    assert.deepEqual((await db.friends.list(A)).map((l) => [l.uid, l.status]), [[B, 'outgoing']]);
    assert.deepEqual((await db.friends.list(B)).map((l) => [l.uid, l.status]), [[A, 'incoming']]);
    assert.equal(await db.friends.accept(A, B, 3_000), false, 'only the receiver can accept');
    assert.equal(await db.friends.accept(B, A, 3_000), true);
    assert.deepEqual((await db.friends.list(A)).map((l) => [l.uid, l.status]), [[B, 'friends']]);
    assert.equal((await db.friends.list(B))[0].since.valueOf(), 3_000);
    assert.equal(await db.friends.remove(B, A), true);
    assert.deepEqual(await db.friends.list(A), []);
    assert.equal(await db.friends.remove(B, A), false);
  });

  test('asking back accepts, and two racing requests leave one link', async () => {
    const results = await Promise.all([db.friends.request(A, C2, 1_000), db.friends.request(C2, A, 1_000)]);
    assert.deepEqual(results.sort(), ['accepted', 'sent']);
    assert.deepEqual((await db.friends.list(C2)).map((l) => [l.uid, l.status]), [[A, 'friends']]);
    assert.equal(await db.models.Friendship.countDocuments({ users: A }), 1);
  });

  test('profile cards come from the database in one query, skipping unknown uids', async () => {
    await db.users.create(user(41));
    await db.users.create(user(42));
    const cards = await new ProfileStore({ repo: db.users }).cards(['100000041', '100000042', '999999990']);
    assert.deepEqual([...cards.keys()].sort(), ['100000041', '100000042']);
    assert.deepEqual(cards.get('100000041'), { uid: '100000041', username: 'player_41', characterId: 'kernel', level: 0, rating: 1200, outfit: {} });
  });
});

describe('leaderboards', () => {
  test('top and countAbove use the stored numbers; the rank board needs a ranked match', async () => {
    for (const [n, xp, rating, rankedMatches] of [[61, 900, 1300, 3], [62, 400, 1350, 0], [63, 50, 1250, 1]]) {
      await db.users.create(user(n));
      await db.models.User.updateOne({ uid: user(n).uid }, { $set: { xp, rating, rankedMatches } });
    }
    const level = await db.users.top('level', 3);
    assert.deepEqual(level.map((p) => p.uid).slice(0, 1), ['100000061']);
    assert.ok(level.every((p, i) => i === 0 || level[i - 1].xp >= p.xp));
    assert.equal(await db.users.countAbove('level', 400) >= 1, true);
    const rank = await db.users.top('rank', 10);
    assert.ok(!rank.some((p) => p.uid === '100000062'), 'no ranked match: not on the rank board');
    assert.equal(rank.find((p) => p.uid === '100000061').rating, 1300);
    assert.equal(await db.users.countAbove('rank', 1260), rank.filter((p) => p.rating > 1260).length);
  });
});

describe('reports', () => {
  test('one report per reporter, player and reason; the summary ranks by distinct reporters', async () => {
    const at = (m) => new Date(Date.UTC(2026, 11, 19, 12, m));
    const r = (reporter, target, reason, m, extra = {}) => ({ reporter, target, targetUsername: `name_${target}`, reason, matchId: null, at: at(m), ...extra });
    assert.equal(await db.reports.add(r('1', '9', 'cheating', 1, { matchId: 'm-7' })), true);
    assert.equal(await db.reports.add(r('1', '9', 'cheating', 2)), false, 'a repeat is ignored');
    assert.equal(await db.reports.add(r('2', '9', 'offensive-name', 3, { targetUsername: 'renamed' })), true);
    assert.equal(await db.reports.add(r('3', '8', 'other', 4)), true);
    const [top, next] = await db.reports.summary(10);
    assert.deepEqual({ ...top, lastAt: top.lastAt.toISOString() }, {
      target: '9',
      username: 'renamed',
      reporters: 2,
      reasons: { cheating: 1, 'offensive-name': 1 },
      matchIds: ['m-7'],
      messages: [],
      lastAt: at(3).toISOString(),
    });
    assert.equal(next.target, '8');
  });

  test('a chat report keeps the lines it was about', async () => {
    const at = (m) => new Date(Date.UTC(2026, 11, 24, 12, m));
    const lines = [{ at: at(1), channel: 'team', text: 'you are useless' }, { at: at(2), channel: 'team', text: '•••• off' }];
    const report = (reporter) => ({ reporter, target: '77', targetUsername: 'rude', reason: 'chat', matchId: 'm-1', at: at(3), messages: lines });
    assert.equal(await db.reports.add(report('10')), true);
    assert.equal(await db.reports.add(report('11')), true);
    const row = (await db.reports.summary(10)).find((x) => x.target === '77');
    assert.equal(row.reporters, 2);
    assert.deepEqual(row.messages.map((m) => [m.channel, m.text, m.at.toISOString()]), lines.map((m) => [m.channel, m.text, m.at.toISOString()]), 'the same lines from two reporters appear once');
  });
});

describe('password resets', () => {
  test('a link is consumed once, never after expiry; reset removes all sessions', async () => {
    const now = new Date(Date.UTC(2026, 11, 19, 12));
    const later = new Date(now.getTime() + 60_000);
    await db.resetTokens.insert({ hash: 'h1', uid: '100000077', email: 'r@example.com', expiresAt: later });
    await db.resetTokens.insert({ hash: 'h2', uid: '100000077', email: 'r@example.com', expiresAt: now });
    const [a, b] = await Promise.all([db.resetTokens.consume('h1', now), db.resetTokens.consume('h1', now)]);
    assert.deepEqual([a, b].filter(Boolean), [{ uid: '100000077', email: 'r@example.com' }], 'exactly one use wins');
    assert.equal(await db.resetTokens.consume('h2', now), null, 'expired');
    await db.resetTokens.removeUser('100000077');
    assert.equal(await db.models.PasswordReset.countDocuments({ uid: '100000077' }), 0);

    await db.refreshTokens.insert({ hash: 'rt1', uid: '100000077', username: 'r', family: 'f1', expiresAt: later });
    await db.refreshTokens.insert({ hash: 'rt2', uid: '100000077', username: 'r', family: 'f2', expiresAt: later });
    await db.refreshTokens.revokeUser('100000077');
    assert.equal((await db.refreshTokens.markUsed('rt1', now)).status, 'missing');

    await db.users.create({ uid: '100000077', email: 'r@example.com', username: 'resetter', passwordHash: 'scrypt$old' });
    await db.users.setPasswordHash('100000077', 'scrypt$new');
    assert.equal((await db.users.findByEmail('r@example.com')).passwordHash, 'scrypt$new');
  });
});

describe('moderation and blocking', () => {
  test('actions are pending until applied; block lists add and remove once; dismiss hides reports', async () => {
    const at = new Date(Date.UTC(2026, 11, 19, 13));
    await db.moderation.record({ uid: '100000088', action: 'rename', detail: { username: 'player_000088' }, at });
    await db.moderation.record({ uid: '100000088', action: 'suspend', detail: { until: '2027-01-01T00:00:00.000Z' }, at });
    const pending = await db.moderation.pending();
    assert.deepEqual(pending.map((a) => a.action), ['rename', 'suspend'], 'oldest first');
    await db.moderation.markApplied(pending.map((a) => a.id), at);
    assert.deepEqual(await db.moderation.pending(), []);
    assert.equal((await db.moderation.history('100000088')).length, 2);

    await db.users.create({ uid: '100000088', email: 'm@example.com', username: 'blocker', passwordHash: 'scrypt$x' });
    await db.users.addBlocked('100000088', '100000099');
    await db.users.addBlocked('100000088', '100000099');
    assert.deepEqual((await db.users.findProfile('100000088')).blocked, ['100000099']);
    await db.users.removeBlocked('100000088', '100000099');
    assert.deepEqual((await db.users.findProfile('100000088')).blocked, []);

    await db.reports.add({ reporter: '1', target: '100000088', targetUsername: 'blocker', reason: 'other', matchId: null, at });
    assert.ok((await db.reports.summary(50)).some((r) => r.target === '100000088'));
    assert.equal(await db.reports.dismiss('100000088', at), 1);
    assert.ok(!(await db.reports.summary(50)).some((r) => r.target === '100000088'), 'reviewed reports are hidden');
    assert.ok((await db.reports.summary(50, { all: true })).some((r) => r.target === '100000088'));
  });
});

describe('cheat flags', () => {
  test('one per match and player even if written twice; grouped by player; dismiss and TTL', async () => {
    const at = new Date(Date.UTC(2026, 11, 20));
    const flag = (matchId, uid, kind) => ({ uid, matchId, arena: 'dsa', ranked: matchId === 'c-2', at, signals: [{ kind, count: 3 }], stats: { answers: 5 } });
    await db.cheatFlags.add([flag('c-1', '100000090', 'fast-correct'), flag('c-1', '100000091', 'no-client-time')]);
    await db.cheatFlags.add([flag('c-1', '100000090', 'fast-correct')]); // a retried write
    await db.cheatFlags.add([flag('c-2', '100000090', 'perfect-fast')]);

    const [top, next] = await db.cheatFlags.summary(10);
    assert.deepEqual(
      { uid: top.uid, matches: top.matches, ranked: top.ranked, signals: top.signals, ids: top.matchIds.sort() },
      { uid: '100000090', matches: 2, ranked: 1, signals: { 'fast-correct': 1, 'perfect-fast': 1 }, ids: ['c-1', 'c-2'] },
    );
    assert.equal(next.uid, '100000091');
    assert.deepEqual((await db.cheatFlags.forPlayer('100000090')).map((f) => [f.matchId, f.stats.answers]).sort(), [['c-1', 5], ['c-2', 5]]);

    assert.equal(await db.cheatFlags.dismiss('100000090', at), 2);
    assert.deepEqual((await db.cheatFlags.summary(10)).map((r) => r.uid), ['100000091']);
    assert.equal((await db.cheatFlags.summary(10, { all: true })).length, 2);

    const ttl = (await db.models.CheatFlag.collection.indexes()).find((i) => i.key.at === 1 && i.expireAfterSeconds);
    assert.equal(ttl?.expireAfterSeconds, 180 * 24 * 60 * 60, 'Atlas deletes flags after 180 days');
  });
});

describe('account deletion', () => {
  test('findAuth, then removing a player everywhere: account, block lists, friends, reports, flags', async () => {
    await db.users.create(user(70));
    await db.users.create(user(71));
    const [gone, stays] = ['100000070', '100000071'];
    assert.deepEqual(Object.keys(await db.users.findAuth(gone)).sort(), ['email', 'passwordHash', 'uid', 'username']);
    await db.users.addBlocked(stays, gone);
    await db.friends.request(gone, stays, 1);
    const at = new Date();
    await db.reports.add({ reporter: gone, target: stays, targetUsername: 'x', reason: 'other', matchId: null, at });
    await db.reports.add({ reporter: stays, target: gone, targetUsername: 'y', reason: 'other', matchId: null, at });
    await db.cheatFlags.add([{ uid: gone, matchId: 'd-1', at, signals: [], stats: {} }]);

    assert.deepEqual(await db.friends.removeUser(gone), [stays], 'resolves to the other players');
    await db.reports.removeUser(gone);
    await db.cheatFlags.removeUser(gone);
    await db.users.remove(gone);

    assert.equal(await db.users.findAuth(gone), null);
    assert.deepEqual((await db.users.findProfile(stays)).blocked, []);
    assert.deepEqual(await db.friends.list(stays), []);
    assert.equal(await db.models.Report.countDocuments({ $or: [{ reporter: gone }, { target: gone }] }), 0);
    assert.equal(await db.models.CheatFlag.countDocuments({ uid: gone }), 0);
  });
});

describe('community questions', () => {
  const base = (id, author, createdAt) => ({
    id,
    author,
    arena: 'system-design',
    topic: 'caching',
    difficulty: 'easy',
    prompt: 'What is a cache hit?',
    options: [{ id: 'a', text: 'Found in the cache' }, { id: 'b', text: 'Not found' }, { id: 'c', text: 'A crash' }, { id: 'd', text: 'A timeout' }],
    correctOptionId: 'a',
    explanation: 'The answer came from the cache.',
    createdAt,
  });
  const t = { approvals: 3, rejections: 3 };

  test('votes: one each, never your own, counted with the status in one write; the queue is oldest first', async () => {
    const repo = db.community;
    await repo.add(base('cq-000000000a01', 'w1', 100));
    await repo.add(base('cq-000000000a02', 'w1', 200));
    assert.equal(await repo.countSince('w1', 150), 1);
    assert.equal((await repo.nextForReview('r1')).id, 'cq-000000000a01');
    assert.equal(await repo.nextForReview('w1'), null, 'never your own');
    assert.equal(await repo.vote('cq-000000000a01', 'w1', { verdict: 'approve', at: 1 }, t), null);
    for (const r of ['r1', 'r2']) assert.equal((await repo.vote('cq-000000000a01', r, { verdict: 'approve', at: 1 }, t)).status, 'pending');
    assert.equal(await repo.vote('cq-000000000a01', 'r1', { verdict: 'approve', at: 2 }, t), null, 'twice');
    const ready = await repo.vote('cq-000000000a01', 'r3', { verdict: 'approve', at: 3 }, t);
    assert.deepEqual([ready.status, ready.approvals, ready.votes.length], ['ready', 3, 3]);
    const odd = await repo.vote('cq-000000000a02', 'r1', { verdict: 'reject', reason: '$where', at: 4 }, t);
    assert.equal(odd.votes[0].reason, '$where', 'stored as text, never read as an expression');
    assert.equal((await repo.nextForReview('r1')), null, 'r1 has seen both');

    assert.deepEqual((await repo.byStatus('ready', 10)).map((q) => q.id), ['cq-000000000a01']);
    assert.equal(await repo.decide('cq-000000000a01', 'accepted', { at: 500 }) !== null, true);
    assert.equal(await repo.decide('cq-000000000a01', 'rejected', { note: 'no', at: 600 }), null, 'decided once');
    assert.deepEqual((await repo.acceptedSince(400)).map((q) => q.id), ['cq-000000000a01']);
    assert.deepEqual(await repo.acceptedSince(500), []);
    assert.equal(await repo.acceptedCount('w1'), 1);
  });

  test('a deleted account: open questions go, accepted ones lose the author, and votes are taken back', async () => {
    const repo = db.community;
    await repo.add(base('cq-000000000b01', 'gone', 100));
    await repo.add(base('cq-000000000b02', 'gone', 101));
    await repo.decide('cq-000000000b02', 'accepted', { at: 5 });
    await repo.add(base('cq-000000000b03', 'other', 102));
    await repo.vote('cq-000000000b03', 'gone', { verdict: 'approve', at: 6 }, t);
    await repo.vote('cq-000000000b03', 'r9', { verdict: 'reject', reason: 'unclear', at: 7 }, t);
    await repo.removeUser('gone');
    assert.equal(await repo.get('cq-000000000b01'), null);
    assert.equal((await repo.get('cq-000000000b02')).author, null);
    const left = await repo.get('cq-000000000b03');
    assert.deepEqual([left.approvals, left.rejections, left.votes.map((v) => v.uid)], [0, 1, ['r9']]);
  });
});

describe('daily site stats', () => {
  test('counts add up per day with $inc; recent() is newest first with zeros filled in', async () => {
    await db.dailyStats.inc(new Map([['2026-12-20', { views: 3, visitors: 2 }]]));
    await db.dailyStats.inc(new Map([['2026-12-20', { views: 1 }], ['2026-12-21', { signups: 1, matches: 4 }]]));
    await db.dailyStats.inc(new Map());
    assert.deepEqual(await db.dailyStats.recent(7), [
      { day: '2026-12-21', views: 0, visitors: 0, players: 0, signups: 1, matches: 4 },
      { day: '2026-12-20', views: 4, visitors: 2, players: 0, signups: 0, matches: 0 },
    ]);
    assert.equal((await db.dailyStats.recent(1)).length, 1);
  });
});

describe('backups', () => {
  test('a backup restores into an empty database with the same documents and types; old backups go', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'ft-backup-'));
    const copy = await connectMongo(replSet.getUri('firetech_restore'));
    try {
      await db.users.create(user(90));
      await db.users.grant('100000090', 75, {}, ['cap-ignition'], 2);
      const day = Date.UTC(2026, 11, 28, 3, 0);
      await writeFile(join(dir, 'notes.txt'), 'not a backup');
      const old = [];
      for (let i = 3; i >= 1; i--) old.push((await writeBackup(db.conn, dir, { now: day - i * 86_400_000, keep: 14 })).file);
      const { file, collections, removed } = await writeBackup(db.conn, dir, { now: day, keep: 2 });
      assert.equal(file, join(dir, backupName(day)));
      assert.equal(backupName(day), 'firetech-2026-12-28_0300.ndjson.gz');
      assert.equal(removed.length, 2, 'keeps only the newest 2');
      assert.deepEqual(await listBackups(dir), [backupName(day - 86_400_000), backupName(day)]);
      assert.ok(collections.users >= 1);

      const header = await backupInfo(file);
      assert.equal(header.at, new Date(day).toISOString());
      assert.deepEqual(header.collections, collections);

      const { collections: back } = await restoreBackup(copy.conn, file);
      assert.deepEqual(back, collections);
      const a = await db.models.User.findOne({ uid: '100000090' }).lean();
      const b = await copy.models.User.findOne({ uid: '100000090' }).lean();
      assert.deepEqual(b, a, 'same document, same _id and dates');
      assert.ok(b.createdAt instanceof Date);
      assert.equal(b.roomCards, a.roomCards);
      assert.ok(b.owned.includes('cap-ignition'));

      await assert.rejects(restoreBackup(copy.conn, file), { code: 'NOT_EMPTY' }, 'never mixes into live data by accident');
      await copy.models.User.deleteOne({ uid: '100000090' });
      await restoreBackup(copy.conn, file, { replace: true });
      assert.equal(await copy.models.User.countDocuments(), await db.models.User.countDocuments());
    } finally {
      await copy.conn.db.dropDatabase();
      await copy.close();
      await rm(dir, { recursive: true, force: true });
    }
  });
});
