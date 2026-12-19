// Account rules shared by the sign-up form and the server's validation.
export const USERNAME_RULE = /^[A-Za-z0-9_]{3,20}$/;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128; // bounds the hashing work an attacker can request

// ------------------------------------------------------------ username filter
// A worldwide game needs names that are safe to show in a lobby. Two checks:
//   1. Reserved: names that could pass for staff or the game itself.
//   2. Offensive: slurs and abuse in English and Hindi/Hinglish.
// Names are compared after lower-casing, undoing common digit swaps (b1tch,
// sh1t) and collapsing repeated letters (fuuuck), so simple tricks don't get
// through. Short or ambiguous words only count as a whole part of the name
// (split on _ and digits), so "class", "Dickens" or "badminton" stay allowed.
// This catches the obvious; a report button and moderators catch the rest.

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', 9: 'g' };
/** Lower-case letters only, digit swaps undone: "Sh1t_Head" → "shithead". */
const letters = (s) => s.toLowerCase().replace(/[013457-9]/g, (d) => LEET[d]).replace(/[^a-z]/g, '');
const collapse = (s) => s.replace(/(.)\1+/g, '$1');
const squash = (s) => collapse(letters(s));

/**
 * Never allowed anywhere in a name: no common word or name contains them.
 * A word with a double letter is matched as written ("nigga" must not catch
 * "Nigam"); the rest are matched with repeats collapsed, so "fuuuck" counts.
 */
const OFFENSIVE_ANYWHERE = [
  // English
  'fuck', 'motherf', 'bullshit', 'shithead', 'shitty', 'bitch', 'cunt', 'nigger', 'nigga', 'faggot', 'whore', 'slut', 'porn', 'pussy', 'penis', 'vagina', 'boobs', 'retard', 'asshole', 'bastard', 'dickhead', 'jackass', 'wanker', 'blowjob', 'handjob', 'dildo', 'hitler', 'terrorist', 'molest', 'incest',
  // Hindi / Hinglish
  'chutiya', 'chutia', 'chootiya', 'chodu', 'madarchod', 'maderchod', 'madarjat', 'bhenchod', 'behenchod', 'bhanchod', 'benchod', 'bhosdi', 'bhosda', 'bhosri', 'gaandu', 'gandu', 'randwa', 'lavda', 'lawda', 'lodu', 'jhaatu', 'jhant', 'harami', 'haraami', 'kutiya', 'kutte', 'kamine', 'bhadwa', 'bhadva', 'hijda', 'hijra',
].map((w) => (/(.)\1/.test(w) ? { text: w, exact: true } : { text: squash(w), exact: false }));

/** Refused only as a whole part of the name, because longer words contain them innocently ("class", "Kshitij", "therapist", "Gandhi"). */
const OFFENSIVE_PART = ['ass', 'dick', 'cock', 'rape', 'rapist', 'sex', 'fag', 'shit', 'nazi', 'isis', 'pedo', 'lund', 'loda', 'chod', 'gand', 'gaand', 'randi', 'lauda', 'tatti', 'suar', 'chinal', 'chakka', 'kutta', 'kamina', 'bsdk', 'mkc', 'bkl', 'tmkc'].map(squash);

/** Passing for staff: refused at the start or end of a name ("admin_raj", "the_moderator"). */
const RESERVED_EDGE = ['admin', 'moderator'].map(squash);
/** Refused as a whole part of the name ("support_team"), not inside a word ("supportive"). */
const RESERVED_PART = ['official', 'support', 'staff'].map(squash);
/** Refused as the whole name. */
const RESERVED_WHOLE = ['mod', 'root', 'bot', 'owner', 'system', 'guest', 'null', 'undefined', 'anonymous', 'everyone', 'here', 'server', 'help'].map(squash);

/**
 * Why a name can't be used, or null when it can. Checks content only; the
 * shape (USERNAME_RULE) is checked separately.
 * @returns {null | 'reserved' | 'offensive'}
 */
export function usernameProblem(name) {
  const raw = String(name ?? '').trim();
  const plain = letters(raw);
  const whole = collapse(plain);
  const parts = raw.split(/[_0-9]+/).filter(Boolean).map(squash);
  if (OFFENSIVE_ANYWHERE.some((w) => (w.exact ? plain : whole).includes(w.text))) return 'offensive';
  if (OFFENSIVE_PART.includes(whole) || parts.some((p) => OFFENSIVE_PART.includes(p))) return 'offensive';
  if (whole.includes('firetech')) return 'reserved';
  if (RESERVED_WHOLE.includes(whole) || RESERVED_WHOLE.includes(squash(raw.replace(/[_0-9]/g, '')))) return 'reserved';
  if (RESERVED_EDGE.some((w) => whole.startsWith(w) || whole.endsWith(w))) return 'reserved';
  if (parts.length > 1 && parts.some((p) => RESERVED_PART.includes(p))) return 'reserved';
  if (RESERVED_PART.includes(whole)) return 'reserved';
  if (/^bot[_0-9]/i.test(raw)) return 'reserved'; // bots are shown as "Bot 123"
  return null;
}

export const USERNAME_PROBLEM_MESSAGES = Object.freeze({
  reserved: 'That name is reserved. Please pick another.',
  offensive: "That name isn't allowed. Please pick another.",
});
