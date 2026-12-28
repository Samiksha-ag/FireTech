import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mailBadge, liveMail, levelMail, LEVEL_GIFTS } from '@firetech/shared/constants';
import { sentText, expiryText, coinsWaiting, cardsWaiting, giftsWaiting, giftText } from '../src/features/mail/mailText.js';

const DAY = 86_400_000;
const m = (id, extra) => ({ id, kind: 'news', title: id, body: '', coins: 0, sentAt: 0, expiresAt: null, read: false, claimed: false, ...extra });

describe('mail', () => {
  test('the badge counts unread mail and coins still waiting; ended announcements drop out', () => {
    const now = 10 * DAY;
    const mail = [m('a'), m('b', { read: true }), m('c', { read: true, coins: 50 }), m('d', { read: true, coins: 50, claimed: true }), m('e', { expiresAt: now - 1 })];
    assert.equal(mailBadge(mail, now), 2);
    assert.deepEqual(liveMail(mail, now).map((x) => x.id), ['a', 'b', 'c', 'd']);
    assert.equal(mailBadge(null, now), 0);
    assert.equal(coinsWaiting(mail), 50, 'only coins not yet claimed');
  });

  test('a Room Card gift counts as something to claim, and reads in a few words', () => {
    const mail = [m('w', { read: true, coins: 200 }), m('g', { read: true, roomCards: 1 }), m('old', { read: true, roomCards: 1, claimed: true })];
    assert.equal(mailBadge(mail, 0), 2, 'a read mail still holding a card shows in the badge');
    assert.equal(giftsWaiting(mail), 2);
    assert.equal(cardsWaiting(mail), 1);
    assert.equal(giftText(mail[1]), '🔑 ×1');
    assert.equal(giftText({ coins: 200, roomCards: 1 }), '◆ 200 · 🔑 ×1');
    assert.equal(giftText({ coins: 0, roomCards: 0 }), '');
  });

  test('dates and expiry in a few words', () => {
    const now = 40 * DAY;
    assert.equal(sentText(now - 1000, now), 'Today');
    assert.equal(sentText(now - DAY - 5, now), 'Yesterday');
    assert.equal(sentText(now - 5 * DAY, now), '5 days ago');
    assert.equal(expiryText(null, now), '');
    assert.equal(expiryText(now + 3 * DAY, now), 'Ends in 3 days');
    assert.equal(expiryText(now + 5 * 3_600_000, now), 'Ends in 5 hours');
    assert.equal(expiryText(now - 1, now), 'Ended');
  });

  test('level gifts grow with the level', () => {
    assert.deepEqual(LEVEL_GIFTS.map((g) => g.level), [5, 10, 20, 30, 40, 50]);
    assert.ok(LEVEL_GIFTS.every((g, i) => i === 0 || g.coins > LEVEL_GIFTS[i - 1].coins));
    assert.equal(levelMail(LEVEL_GIFTS[1]).key, 'level-10');
  });
});
