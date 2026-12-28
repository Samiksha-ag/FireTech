const DAY = 24 * 60 * 60_000;

export const MAIL_ICONS = Object.freeze({ welcome: '🎁', gift: '🔑', level: '⭐', news: '📣' });

/** When a mail came, in a few words. */
export function sentText(sentAt, now) {
  const days = Math.floor((now - sentAt) / DAY);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days} days ago`;
  return new Date(sentAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/** How long an announcement still runs (its unclaimed coins go with it), or '' for mail that stays. */
export function expiryText(expiresAt, now) {
  if (!expiresAt) return '';
  const left = expiresAt - now;
  if (left <= 0) return 'Ended';
  const days = Math.ceil(left / DAY);
  if (days > 1) return `Ends in ${days} days`;
  const hours = Math.ceil(left / 3_600_000);
  return hours > 1 ? `Ends in ${hours} hours` : 'Ends within the hour';
}

/** Coins waiting across the whole inbox. */
export const coinsWaiting = (mail) => (mail ?? []).filter((m) => m.coins > 0 && !m.claimed).reduce((n, m) => n + m.coins, 0);

/** Room Cards waiting across the whole inbox. */
export const cardsWaiting = (mail) => (mail ?? []).filter((m) => m.roomCards > 0 && !m.claimed).reduce((n, m) => n + m.roomCards, 0);

/** Mails with a gift still to claim (coins or Room Cards). */
export const giftsWaiting = (mail) => (mail ?? []).filter((m) => (m.coins > 0 || m.roomCards > 0) && !m.claimed).length;

/** What a mail holds, in a few words: "◆ 200", "🔑 ×1", "◆ 100 · 🔑 ×1", or ''. */
export function giftText(m) {
  const parts = [];
  if (m.coins > 0) parts.push(`◆ ${m.coins}`);
  if (m.roomCards > 0) parts.push(`🔑 ×${m.roomCards}`);
  return parts.join(' · ');
}
