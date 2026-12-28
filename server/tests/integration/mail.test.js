import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { xpForLevel, WELCOME_MAIL, ROOM_CARD_MAIL } from '@firetech/shared/constants';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { startHarness } from './harness.js';

let h;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.stop();
});

const errorOf = async (p) => (await p.inbox.waitFor(S.ERROR)).code;

describe('mail', () => {
  test('the welcome gift arrives once; its coins are claimed once; mail with coins is never deleted', async () => {
    const a = await h.player('100000801', 'mail_a');
    const first = await a.inbox.waitFor(S.MAIL, (v) => v.mail.length > 0);
    assert.deepEqual(first.mail.map((m) => [m.id, m.read, m.claimed, m.coins, m.roomCards ?? 0]), [
      ['welcome', false, false, WELCOME_MAIL.coins, 0],
      [ROOM_CARD_MAIL.key, false, false, 0, 1],
    ]);

    a.socket.emit(C.MAIL_DELETE, { id: 'welcome' });
    assert.equal(await errorOf(a), 'MAIL_HAS_COINS');
    a.socket.emit(C.MAIL_READ, { id: 'welcome' });
    await a.inbox.waitFor(S.MAIL, (v) => v.mail[0]?.read);

    a.socket.emit(C.MAIL_CLAIM, { id: 'welcome' });
    assert.equal((await a.inbox.waitFor(S.REWARD_CLAIMED)).coins, WELCOME_MAIL.coins);
    await a.inbox.waitFor(S.MAIL, (v) => v.mail[0]?.claimed);
    assert.equal(h.profiles.get(a.uid).coins, WELCOME_MAIL.coins);
    a.socket.emit(C.MAIL_CLAIM, { id: 'welcome' });
    assert.equal(await errorOf(a), 'NOTHING_TO_CLAIM');
    assert.equal(h.profiles.get(a.uid).coins, WELCOME_MAIL.coins, 'never twice');

    // A second tab, later: nothing comes again.
    const again = h.connect('100000801', 'mail_a');
    await again.ready;
    const inbox = await again.inbox.waitFor(S.MAIL);
    assert.equal(inbox.mail.length, 2);

    a.socket.emit(C.MAIL_DELETE, { id: ROOM_CARD_MAIL.key });
    assert.equal(await errorOf(a), 'MAIL_HAS_COINS', 'a Room Card is never thrown away either');
    a.socket.emit(C.MAIL_CLAIM, { id: ROOM_CARD_MAIL.key });
    const card = await a.inbox.waitFor(S.REWARD_CLAIMED, (v) => v.roomCards);
    assert.deepEqual([card.coins, card.roomCards], [0, 1]);
    assert.equal(h.profiles.get(a.uid).roomCards, 1, 'the card is yours');
    assert.equal(h.profiles.get(a.uid).coins, WELCOME_MAIL.coins, 'and no coins came with it');

    a.socket.emit(C.MAIL_DELETE, { id: null }); // every read mail with nothing to claim
    await a.inbox.waitFor(S.MAIL, (v) => v.mail.length === 0);
    a.socket.emit(C.MAIL_READ, { id: 'welcome' });
    assert.equal(await errorOf(a), 'NO_SUCH_MAIL');
  });

  test('level gifts arrive after the match that reaches them; announcements reach everyone, until they end', async () => {
    h.app.newsRepo.addNews({ id: 'news-abc', title: 'Weekend event', body: 'Play with friends!', coins: 100, sentAt: h.clock.now(), expiresAt: h.clock.now() + 60_000 });
    h.app.newsRepo.addNews({ id: 'news-old', title: 'Over', body: 'Gone', coins: 50, sentAt: h.clock.now() - 10, expiresAt: h.clock.now() - 1 });
    const a = await h.player('100000811', 'news_a');
    const inbox = await a.inbox.waitFor(S.MAIL, (v) => v.mail.length > 0);
    assert.deepEqual(inbox.mail.map((m) => m.id).sort(), [ROOM_CARD_MAIL.key, 'news-abc', 'welcome']);

    h.profiles.applyMatchSummary({ void: false, rated: false, players: [{ uid: a.uid, isBot: false, xp: xpForLevel(11), coins: 0, placement: 2 }] });
    h.app.mail.matchFinished({ void: false, players: [{ uid: a.uid, isBot: false }] });
    const gifts = await a.inbox.waitFor(S.MAIL, (v) => v.mail.some((m) => m.id === 'level-10'));
    assert.ok(gifts.mail.some((m) => m.id === 'level-5'), 'every milestone passed');

    a.socket.emit(C.MAIL_CLAIM, { id: null });
    const claimed = await a.inbox.waitFor(S.REWARD_CLAIMED);
    assert.equal(claimed.coins, WELCOME_MAIL.coins + 100 + 150 + 250);
    assert.equal(claimed.roomCards, 1, 'Claim all takes the Room Card too');
    a.socket.emit(C.MAIL_CLAIM, { id: null });
    assert.equal(await errorOf(a), 'NOTHING_TO_CLAIM');

    h.clock.advance(61_000);
    const later = h.connect('100000811', 'news_a');
    await later.ready;
    const now = await later.inbox.waitFor(S.MAIL);
    assert.ok(!now.mail.some((m) => m.id === 'news-abc'), 'an ended announcement leaves the inbox');
  });

  test('custom room matches send no level gifts', async () => {
    const a = await h.player('100000821', 'cust_a');
    await a.inbox.waitFor(S.MAIL, (v) => v.mail.length > 0);
    assert.equal(h.app.mail.deliver(a.uid), false, 'nothing new');
    h.app.mail.matchFinished({ void: false, custom: true, players: [{ uid: a.uid, isBot: false }] });
    assert.equal(h.profiles.get(a.uid).mail.length, 2);
  });
});
