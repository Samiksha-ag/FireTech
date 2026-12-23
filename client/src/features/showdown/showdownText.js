// What the Daily Showdown card says. Plain functions, so they are tested without a browser.
import { SHOWDOWN, streakBefore } from '@firetech/shared/constants';

/** 5h 12m, 9m 05s, 42s: a countdown that stays short on a phone. */
export function countdownText(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m) return `${m}m ${String(sec).padStart(2, '0')}s`;
  return `${sec}s`;
}

/** The start in the player's own time zone: "9:00 PM" in India, "4:30 PM" in Paris. */
export function localTime(at, locale) {
  return new Date(at).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
}

/** One line about the streak, or null when there is nothing to say yet. */
export function streakText(streak, day) {
  const s = streakBefore(streak, day);
  if (s.played) return `🔥 ${s.count}-day streak · done for today`;
  if (s.count === 0) return s.best ? `Streak ended · best ${s.best} days. Start a new one today.` : null;
  if (s.atRisk) return `🔥 ${s.count}-day streak · play today or it ends`;
  return `🔥 ${s.count}-day streak${s.shield ? ' · 🛡 one missed day is forgiven' : ''}`;
}

/** What the card says right now, from the status, your entry and the local time. */
export function showdownLine(status, entry, now) {
  if (status.phase === 'upcoming') return `Starts in ${countdownText(status.startsAt - now)} · joining opens ${SHOWDOWN.JOIN_OPENS_MS / 60_000} min before`;
  if (status.phase === 'open') {
    const who = `${status.players} ${status.players === 1 ? 'player' : 'players'} in`;
    return entry?.joined ? `You're in! Starts in ${countdownText(status.startsAt - now)} · ${who}` : `Joining is open · starts in ${countdownText(status.startsAt - now)} · ${who}`;
  }
  if (entry?.result?.day === status.day) return `You placed #${entry.result.position} of ${entry.result.of} today · see you tomorrow`;
  if (entry?.playing) return 'Your Showdown match is on!';
  if (entry?.missed) return "You were busy when it started, so you missed today's. See you tomorrow!";
  return `Live now · ${status.players} ${status.players === 1 ? 'player' : 'players'} · join tomorrow`;
}
