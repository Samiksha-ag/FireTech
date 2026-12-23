import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CAMPUS, collegeOf, seasonOf, seasonEndsAt, nextSeason, graduationYears, campusBoards, countsForCampus } from '@firetech/shared/constants';
import { CampusService, campusEmailHash, maskEmail } from '../../src/services/campusService.js';
import { ProfileStore } from '../../src/services/profileStore.js';
import { MemoryUserRepo } from '../../src/repos/memory.js';
import { FakeClock } from '../../src/lib/clock.js';
import { silentLogger } from '../../src/lib/logger.js';

const NOW = Date.UTC(2026, 11, 23, 12); // in 2026-Q4
const DAY = 86_400_000;

describe('colleges and seasons', () => {
  test('a college is the domain under .ac.in or .edu.in', () => {
    assert.equal(collegeOf('Ana@cs.IITB.ac.in'), 'iitb.ac.in');
    assert.equal(collegeOf('x@student.mit.edu.in'), 'mit.edu.in');
    assert.equal(collegeOf('x@nitk.ac.in'), 'nitk.ac.in');
    for (const bad of ['x@gmail.com', 'x@ac.in', 'x@.ac.in', 'x@foo.in', 'nope', '', null, 'x@-bad.ac.in']) assert.equal(collegeOf(bad), null, String(bad));
  });

  test('seasons are calendar quarters; a new one starts the count again', () => {
    assert.equal(seasonOf(NOW), '2026-Q4');
    assert.equal(seasonOf(Date.UTC(2027, 0, 1)), '2027-Q1');
    assert.equal(seasonEndsAt(NOW), Date.UTC(2027, 0, 1));
    let s = nextSeason(null, { season: '2026-Q4', ratingBefore: 1200 });
    s = nextSeason(s, { season: '2026-Q4', ratingBefore: 1250 });
    assert.deepEqual(s, { id: '2026-Q4', matches: 2, ratingStart: 1200 });
    assert.deepEqual(nextSeason(s, { season: '2027-Q1', ratingBefore: 1300 }), { id: '2027-Q1', matches: 1, ratingStart: 1300 });
    assert.deepEqual([graduationYears(NOW)[0], graduationYears(NOW).at(-1)], [2025, 2032]);
  });

  test('the boards: only counted players, enough active ones for Elite, this season for the rest', () => {
    const player = (college, i, extra = {}) => ({
      uid: `${college}-${i}`,
      campus: { college },
      rating: 1500 + i * 10,
      rankedMatches: CAMPUS.COUNT_AFTER_RANKED,
      lastRankedAt: NOW - DAY,
      season: { id: '2026-Q4', matches: 3, ratingStart: 1500 },
      ...extra,
    });
    const players = [
      ...Array.from({ length: 12 }, (_, i) => player('big.ac.in', i)), // 12 active: top 10 are 1520..1610
      ...Array.from({ length: 9 }, (_, i) => player('small.ac.in', i, { rating: 2000 })), // strong, but only 9 active
      player('small.ac.in', 9, { lastRankedAt: NOW - 40 * DAY, rating: 2000 }), // 10th, but not active
      ...Array.from({ length: 5 }, (_, i) => player('new.ac.in', i, { rankedMatches: 19, rating: 3000 })), // not counted yet
      player('old.ac.in', 0, { season: { id: '2026-Q3', matches: 50, ratingStart: 1000 } }), // last season
    ];
    assert.equal(countsForCampus(players.at(-2)), false);
    const b = campusBoards(players, { now: NOW });
    assert.equal(b.season, '2026-Q4');
    assert.deepEqual(b.elite, [{ position: 1, college: 'big.ac.in', score: 1565, players: 12 }]);
    assert.deepEqual(b.activity.map((r) => [r.college, r.score, r.players]), [['big.ac.in', 36, 12], ['small.ac.in', 30, 10]]);
    assert.equal(b.improved[0].college, 'small.ac.in', '+500 on average beats +115');
    assert.ok(!JSON.stringify(b).includes('new.ac.in') && !JSON.stringify(b).includes('old.ac.in'));
  });
});

/** A campus service over a real ProfileStore and memory repo, with a mailer that keeps what it sends. */
function setup({ mailerEnabled = true, failSend = false } = {}) {
  const clock = new FakeClock(NOW);
  const repo = new MemoryUserRepo();
  const profiles = new ProfileStore({ repo });
  const sent = [];
  const mails = [];
  const mailer = {
    enabled: mailerEnabled,
    send: async (m) => {
      if (failSend) throw new Error('smtp down');
      mails.push(m);
    },
  };
  const campus = new CampusService({ profiles, mailer, out: { toUser: (uid, type, payload) => sent.push({ uid, type, payload }) }, clock, log: silentLogger });
  const codeIn = (mail) => mail.subject.match(/^(\d{6})/)[1];
  const account = async (n) => {
    const uid = String(100000000 + n);
    await repo.create({ uid, email: `p${n}@example.com`, username: `player_${n}`, passwordHash: 'x' });
    await profiles.load({ uid, username: `player_${n}` });
    return uid;
  };
  return { clock, repo, profiles, campus, sent, mails, codeIn, account };
}

describe('CampusService', () => {
  test('a code to a college email verifies the college; the email itself is never kept', async () => {
    const { campus, sent, mails, codeIn, account, profiles, repo } = setup();
    const uid = await account(1);
    assert.equal(await campus.start(uid, { email: 'ana@gmail.com', graduationYear: 2027 }), 'NOT_COLLEGE_EMAIL');
    assert.equal(await campus.start(uid, { email: 'ana@cs.iitb.ac.in', graduationYear: 2040 }), 'INVALID_PAYLOAD');
    assert.equal(await campus.start(uid, { email: 'Ana@CS.iitb.ac.in', graduationYear: 2027 }), null);
    assert.equal(mails[0].to, 'Ana@CS.iitb.ac.in');
    assert.deepEqual(sent.at(-1).payload, { email: 'a***@cs.iitb.ac.in', college: 'iitb.ac.in', expiresInMs: CAMPUS.CODE_TTL_MS, resendInMs: CAMPUS.RESEND_MS });
    const code = codeIn(mails[0]);
    assert.equal(await campus.confirm(uid, { code: code === '000000' ? '111111' : '000000' }), 'CAMPUS_CODE_WRONG');
    assert.equal(await campus.confirm(uid, { code }), null);
    assert.deepEqual(profiles.view(uid).campus, { college: 'iitb.ac.in', graduationYear: 2027, verifiedAt: NOW });
    assert.ok(sent.some((e) => e.type === 'campus:verified' && e.payload.college === 'iitb.ac.in'));
    const stored = await repo.findProfile(uid);
    assert.equal(stored.campus.emailHash, campusEmailHash('ana@cs.iitb.ac.in'));
    assert.ok(!JSON.stringify(stored).includes('ana@'), 'no email in the profile');
    assert.equal(await campus.confirm(uid, { code }), 'CAMPUS_CODE_EXPIRED', 'a code works once');
  });

  test('one college email, one account (case and +tags included)', async () => {
    const { campus, mails, codeIn, account } = setup();
    const a = await account(2);
    const b = await account(3);
    await campus.start(a, { email: 'ravi@nitk.ac.in', graduationYear: 2027 });
    assert.equal(await campus.confirm(a, { code: codeIn(mails[0]) }), null);
    await campus.start(b, { email: 'RAVI+alt@nitk.ac.in', graduationYear: 2027 });
    assert.equal(await campus.confirm(b, { code: codeIn(mails[1]) }), 'CAMPUS_EMAIL_TAKEN');
    assert.equal(campusEmailHash('RAVI+alt@NITK.ac.in'), campusEmailHash('ravi@nitk.ac.in'));
    assert.equal(maskEmail('ravi@nitk.ac.in'), 'r***@nitk.ac.in');
  });

  test('limits: a minute between codes, five a day, five tries, ten minutes, and 90 days before changing college', async () => {
    const { campus, clock, mails, codeIn, account } = setup();
    const uid = await account(4);
    const ask = () => campus.start(uid, { email: 'x@vit.ac.in', graduationYear: 2028 });
    assert.equal(await ask(), null);
    assert.equal(await ask(), 'CAMPUS_WAIT');
    for (let i = 1; i < CAMPUS.CODES_PER_DAY; i++) {
      clock.advance(CAMPUS.RESEND_MS);
      assert.equal(await ask(), null);
    }
    clock.advance(CAMPUS.RESEND_MS);
    assert.equal(await ask(), 'CAMPUS_CODES_TODAY');

    clock.advance(DAY);
    await ask();
    const code = codeIn(mails.at(-1));
    const wrong = code === '123456' ? '654321' : '123456';
    for (let i = 1; i < CAMPUS.CODE_ATTEMPTS; i++) assert.equal(await campus.confirm(uid, { code: wrong }), 'CAMPUS_CODE_WRONG');
    assert.equal(await campus.confirm(uid, { code: wrong }), 'CAMPUS_CODE_EXPIRED', 'the fifth wrong try uses the code up');
    assert.equal(await campus.confirm(uid, { code }), 'CAMPUS_CODE_EXPIRED');

    clock.advance(CAMPUS.RESEND_MS);
    await ask();
    clock.advance(CAMPUS.CODE_TTL_MS + 1);
    assert.equal(await campus.confirm(uid, { code: codeIn(mails.at(-1)) }), 'CAMPUS_CODE_EXPIRED', 'ten minutes');

    await ask();
    assert.equal(await campus.confirm(uid, { code: codeIn(mails.at(-1)) }), null);
    clock.advance(CAMPUS.RESEND_MS);
    assert.equal(await ask(), 'CAMPUS_CHANGE_COOLDOWN');
    clock.advance(CAMPUS.CHANGE_MS);
    assert.equal(await ask(), null);
  });

  test('no email set up, or a failed send: nothing is waiting, and the player is told', async () => {
    const off = setup({ mailerEnabled: false });
    assert.equal(await off.campus.start(await off.account(5), { email: 'x@vit.ac.in', graduationYear: 2028 }), 'MAIL_UNAVAILABLE');
    const down = setup({ failSend: true });
    const uid = await down.account(6);
    assert.equal(await down.campus.start(uid, { email: 'x@vit.ac.in', graduationYear: 2028 }), 'MAIL_UNAVAILABLE');
    assert.equal(await down.campus.confirm(uid, { code: '123456' }), 'CAMPUS_CODE_EXPIRED');
  });

  test('the boards say where you stand, and are reused for 5 minutes', async () => {
    const { campus, sent, account, profiles, repo, clock } = setup();
    const uid = await account(7);
    await profiles.setCampus(uid, { college: 'iitb.ac.in', emailHash: 'h7', graduationYear: 2027, verifiedAt: NOW });
    let calls = 0;
    const real = repo.campusPlayers.bind(repo);
    repo.campusPlayers = async () => (calls++, real());
    await campus.boards(uid);
    await campus.boards(uid);
    assert.equal(calls, 1);
    const view = sent.findLast((e) => e.type === 'campus:boards').payload;
    assert.deepEqual(view.you, { college: 'iitb.ac.in', rankedMatches: 0, needed: CAMPUS.COUNT_AFTER_RANKED, counted: false });
    assert.equal(view.season, '2026-Q4');
    assert.equal(view.endsInMs, Date.UTC(2027, 0, 1) - NOW);
    clock.advance(CAMPUS.BOARD_CACHE_MS);
    await campus.boards(uid);
    assert.equal(calls, 2);
  });

  test('a match moves the season record; a ranked one marks the player active', () => {
    const profiles = new ProfileStore();
    profiles.ensure({ uid: 'u', username: 'u' });
    const summary = (rated, endedAt) => ({ rated, endedAt, void: false, players: [{ uid: 'u', isBot: false, xp: 10, coins: 1, placement: 2, ratingBefore: 1200, ratingAfter: 1210 }] });
    profiles.applyMatchSummary(summary(false, NOW));
    assert.deepEqual(profiles.get('u').season, { id: '2026-Q4', matches: 1, ratingStart: 1200 });
    assert.equal(profiles.get('u').lastRankedAt, null);
    profiles.applyMatchSummary(summary(true, NOW + 1));
    assert.deepEqual([profiles.get('u').season.matches, profiles.get('u').lastRankedAt], [2, NOW + 1]);
  });
});
