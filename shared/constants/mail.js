// The Mail inbox: messages from FireTech, some with coins attached to claim.
// Three kinds arrive: a welcome gift, a gift at level milestones, and news
// (announcements the team posts with `npm run announce`). Each arrives once
// per player and its coins can be claimed once.

export const MAIL_MAX = 30; // the inbox keeps the newest 30
export const MAIL_TITLE_MAX = 60;
export const MAIL_BODY_MAX = 600;
export const NEWS_MAX_COINS = 1000; // a typo in an announcement can't flood the economy
export const MAIL_ID_RULE = /^[a-z0-9-]{1,40}$/;

export const WELCOME_MAIL = Object.freeze({
  key: 'welcome',
  kind: 'welcome',
  title: 'Welcome to FireTech!',
  body: 'Thanks for joining the arena. Answer fast, stay alive, and learn as you play. Here are some coins to start your look in the Store. Good luck out there!',
  coins: 200,
});

/** Every player (new or old) gets one free Room Card, to try a Custom Room with friends. */
export const ROOM_CARD_MAIL = Object.freeze({
  key: 'gift-room-card',
  kind: 'gift',
  title: 'A free Room Card!',
  body: 'Custom Rooms are here: host 1v1, 2v2, 3v3, 4v4 or Free-for-all matches with your friends. Here is one Room Card on us. It is used when you start a match as the host. Share the room code on WhatsApp and have fun!',
  coins: 0,
  roomCards: 1,
});

/** A gift when you reach these levels. */
export const LEVEL_GIFTS = Object.freeze([
  { level: 5, coins: 150 },
  { level: 10, coins: 250 },
  { level: 20, coins: 400 },
  { level: 30, coins: 600 },
  { level: 40, coins: 800 },
  { level: 50, coins: 1200 },
]);

export function levelMail({ level, coins }) {
  return {
    key: `level-${level}`,
    kind: 'level',
    title: `Level ${level} reached!`,
    body: `You made it to LV ${level}. That takes real practice. Here's a gift from the FireTech team: keep climbing!`,
    coins,
  };
}

/** A mail still holding something to claim: coins or Room Cards. */
export const holdsGift = (m) => (m.coins > 0 || m.roomCards > 0) && !m.claimed;

/** Mails that still count: not past their expiry. */
export const liveMail = (mail, now) => (mail ?? []).filter((m) => !m.expiresAt || m.expiresAt > now);

/** The badge on the 📬 button: unread mails, and read ones still holding a gift. */
export const mailBadge = (mail, now) => liveMail(mail, now).filter((m) => !m.read || holdsGift(m)).length;
