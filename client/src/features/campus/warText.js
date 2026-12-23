// What the College War card says. Plain functions, so they are tested without a browser.
import { COLLEGE_WAR, CAMPUS } from '@firetech/shared/constants';
import { countdownText } from '../showdown/showdownText.js';

/** The start in the player's own time zone: "Sun, 8:00 PM" in India. */
export function warTime(at, locale) {
  return new Date(at).toLocaleString(locale, { weekday: 'short', hour: 'numeric', minute: '2-digit' });
}

/** Days and hours for a long wait, the Showdown countdown for a short one. */
export function warCountdown(ms) {
  const days = Math.floor(Math.max(0, ms) / 86_400_000);
  return days >= 1 ? `${days}d ${Math.floor((ms % 86_400_000) / 3_600_000)}h` : countdownText(ms);
}

/** Why you can't join, or null when you can. */
export function warBlocker(profile) {
  if (!profile?.campus?.college) return 'Verify your college email below to fight for your college.';
  const left = CAMPUS.COUNT_AFTER_RANKED - (profile.rankedMatches ?? 0);
  return left > 0 ? `${left} more ranked ${left === 1 ? 'match' : 'matches'} and you can join the war.` : null;
}

/** "3 of 5 from your college so far": a team needs five. */
export function teamText(n, size = COLLEGE_WAR.TEAM_SIZE) {
  if (n >= size) return `${n} from your college joined: ${Math.floor(n / size)} ${Math.floor(n / size) === 1 ? 'team' : 'teams'} of ${size}`;
  return `${n} of ${size} from your college so far: bring ${size - n} more!`;
}

/** What the card says right now, from the status, your entry and the local time. */
export function warLine(status, entry, now) {
  const starts = warCountdown(status.startsAt - now);
  if (status.phase === 'upcoming') return `Next war in ${starts} · joining opens ${COLLEGE_WAR.JOIN_OPENS_MS / 60_000} min before`;
  if (status.phase === 'open') return entry?.joined ? `You're in! Starts in ${starts} · ${teamText(entry.collegeJoined, status.teamSize)}` : `Joining is open · starts in ${starts}`;
  switch (entry?.state) {
    case 'playing':
      return `Your war against ${entry.opponent} is on!`;
    case 'done':
      return entry.won ? `Victory! Your college beat ${entry.opponent} this week.` : `${entry.opponent} won this one. Next Sunday!`;
    case 'bench':
      return `Fewer than ${status.teamSize} from your college were free at the start, so you sat this one out.`;
    case 'bye':
      return 'No other college was free to play your team this week. Next Sunday!';
    case 'missed':
      return 'You were busy or offline at the start, so you missed this week.';
    default:
      return `Live now · ${status.colleges} ${status.colleges === 1 ? 'college' : 'colleges'} at war · join next week`;
  }
}

/** "4–1" */
export const recordText = (r) => `${r.wins}–${r.losses}`;

/** A College War, your side first: "nitk.ac.in vs iitb.ac.in". */
export function warVersus(colleges, team) {
  const others = Object.entries(colleges).filter(([id]) => id !== team).map(([, c]) => c);
  return [colleges[team], ...others].filter(Boolean).join(' vs ');
}
