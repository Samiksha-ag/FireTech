// What the Community Questions page says. Plain functions, so they are tested without a browser.
import { COMMUNITY } from '@firetech/shared/constants';

export const STATUS_TEXT = Object.freeze({
  pending: 'In review',
  ready: 'Approved by reviewers · waiting for the final check',
  accepted: '✅ In the game',
  rejected: 'Not accepted',
});

/** Why you can't write or review yet, or null when you can. */
export function gateText(level, what) {
  const need = what === 'review' ? COMMUNITY.REVIEW_MIN_LEVEL : COMMUNITY.SUBMIT_MIN_LEVEL;
  if (level >= need) return null;
  return `${what === 'review' ? 'Voting on questions' : 'Writing questions'} opens at level ${need}. You are level ${level}: ${need - level} to go.`;
}

/** "2 of 3 today" */
export const todayText = (list) => (list ? `${list.today} of ${list.perDay} today` : '');

/** Characters left in a field, for a small counter. */
export const left = (text, max) => max - String(text ?? '').length;
