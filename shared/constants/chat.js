// Team chat, party chat, Quick Chat and voice. Shared so the client shows the
// same rules the server enforces.
//
// Who hears whom: your team in a Duo, Squad or College War match, and your
// party while it is not in a match. Never opponents. Quick Chat (preset lines
// with no answer in them) works for everyone, any time. Typing needs level 3,
// and in a match it waits for the gap between rounds, so nobody can type the
// answer to the team while a question is open. Voice needs level 3 too.
//
// Nothing is stored: the server passes a message on and forgets it, except the
// last few lines of each player, kept in memory for a while so a chat report
// can carry what was actually said. Voice goes player to player and never
// through the server (a TURN relay, if set up, only forwards encrypted audio).

export const CHAT = Object.freeze({
  CHANNELS: Object.freeze(['team', 'party']),
  TYPE_MIN_LEVEL: 3,
  MAX_LENGTH: 120,
  /** Messages a player can send: a short burst, then one every 2 s. Quick Chat counts too. */
  RATE: Object.freeze({ capacity: 5, refillPerSec: 0.5 }),
  /** Lines kept per player for chat reports, and for how long. */
  KEEP_FOR_REPORTS: 10,
  KEEP_MS: 30 * 60_000,
  /** Lines the client keeps on screen per channel. */
  SHOWN: 40,
});

/** Preset lines. None of them can carry an answer, so they work while a question is open. */
export const QUICK_CHAT = Object.freeze([
  Object.freeze({ id: 'good-luck', text: 'Good luck! 🍀' }),
  Object.freeze({ id: 'nice', text: 'Nice one! 🔥' }),
  Object.freeze({ id: 'well-played', text: 'Well played 👏' }),
  Object.freeze({ id: 'revive', text: 'Revive me! ✚' }),
  Object.freeze({ id: 'hurry', text: 'Hurry, time is running out ⏱' }),
  Object.freeze({ id: 'focus', text: 'Stay focused 🎯' }),
  Object.freeze({ id: 'oops', text: 'Oops 😅' }),
  Object.freeze({ id: 'wow', text: 'Wow 😮' }),
  Object.freeze({ id: 'thanks', text: 'Thanks! 🙏' }),
  Object.freeze({ id: 'gg', text: 'GG 🤝' }),
]);
export const QUICK_CHAT_IDS = Object.freeze(QUICK_CHAT.map((q) => q.id));
export const quickChatById = (id) => QUICK_CHAT.find((q) => q.id === id) ?? null;

export const VOICE = Object.freeze({
  MIN_LEVEL: 3,
  /**
   * Voice stays on while a question is open. It can't be checked anyway (friends
   * can call each other on any app), and a 4-second gap between rounds is too
   * short to talk in. Set false to mute every mic while the timer runs.
   */
  DURING_ROUNDS: true,
  /** Public STUN servers: enough for most home and mobile networks. A TURN relay (TURN_URLS) covers the rest. */
  STUN_URLS: Object.freeze(['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302']),
  /** How long TURN credentials last. */
  TURN_TTL_S: 6 * 3600,
  /** A WebRTC offer or answer, with its network candidates inside. */
  SDP_MAX: 10_000,
});

// ------------------------------------------------------------------ filter

// Abuse in English and Hinglish, written plainly (it is a filter list). Words
// are read after undoing common disguises (fvck, f.u.c.k, b1tch, fuuuck).
// EXACT words match only as the whole word; ROOTS also match as the start of a
// word (fucking, chutiyapa). A root goes in EXACT when it starts ordinary words:
// "rand" (random, randint), "loda" (lodash), "gand" (Gandhi), "saala" (salary).
const EXACT = [
  'bc', 'mc', 'bsdk', 'bkl', 'mkc', 'tmkc', 'lodu', 'lund', 'gand', 'gaand', 'ass', 'cum', 'fag', 'kys', 'stfu', 'dick', 'chut',
  'randi', 'loda', 'lauda', 'laude', 'suar', 'tatti', 'tatte', 'kamina', 'kamine', 'kutta', 'kutti', 'kutiya', 'mader', 'chinal',
  'hijra', 'chakka', 'dalla', 'bhadwa', 'bhadwe', 'jhatu', 'penis', 'vagina', 'harami', 'cock', 'nazi', 'pedo',
];
const ROOTS = [
  'fuck', 'fuk', 'fck', 'phuck', 'shit', 'bitch', 'bastard', 'asshole', 'cunt', 'slut', 'whore', 'pussy', 'motherfuck', 'nigger',
  'nigga', 'faggot', 'retard', 'rape', 'porn', 'boob', 'dumbass', 'jackass', 'bollock', 'wanker', 'chutiya', 'chutia', 'chutiye',
  'chod', 'bhenchod', 'behenchod', 'bhanchod', 'madarchod', 'maderchod', 'bhosdi', 'bhosda', 'bhosad', 'gandu', 'gaandu', 'jhaant',
  'lavda', 'lawda', 'lavde', 'haramkhor', 'rapist',
];
const collapse = (w) => w.replace(/(.)\1+/g, '$1');
const EXACT_SET = new Set(EXACT);
const ROOT_LIST = [...new Set(ROOTS.map(collapse))];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' };

/** The ways a word is read: as typed, with digits and symbols as letters, with v as u, and with repeated letters once. */
function readings(word) {
  const plain = word.toLowerCase().replace(/[.\-_*!]+$/, '').replace(/[.\-_*]/g, '');
  const leet = [...plain].map((c) => LEET[c] ?? c).join('');
  const forms = new Set([plain, leet, leet.replace(/v/g, 'u')]);
  for (const f of [...forms]) forms.add(collapse(f));
  return forms;
}

function isAbuse(word) {
  for (const form of readings(word)) {
    if (EXACT_SET.has(form)) return true;
    if (ROOT_LIST.some((r) => form.startsWith(r))) return true;
  }
  return false;
}

const INVISIBLE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202f\u2060-\u206f\ufeff]/g;
const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]{2,}\.(?:com|in|net|org|io|me|xyz|gg|ly|co|link|app|dev|site|online|tk|ru|info|biz|shop|live)\b(?:\/\S*)?/gi;
const EMAIL = /\b[\w.+-]+@[\w-]+\.[\w.]+\b/g;
const PHONE = /(?:\+?\d[\s-]?){8,}\d/g;
const HANDLE = /(?:^|\s)@[\w.]{3,}/g; // "add me @someone" on another app

/**
 * Cleans a typed message: strips invisible characters, squeezes spaces, hides
 * links, emails, phone numbers and social handles (students meet strangers
 * here), and masks abuse.
 * @returns {{ ok: true, text: string, masked: boolean } | { ok: false, why: string }}
 */
export function cleanChatText(raw) {
  if (typeof raw !== 'string') return { ok: false, why: 'Type a message first.' };
  let text = raw.normalize('NFKC').replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
  if (!text) return { ok: false, why: 'Type a message first.' };
  if (text.length > CHAT.MAX_LENGTH) return { ok: false, why: `Keep it under ${CHAT.MAX_LENGTH} characters.` };
  let masked = false;
  const hide = (label) => () => {
    masked = true;
    return label;
  };
  text = text.replace(EMAIL, hide('[email hidden]')).replace(LINK, hide('[link hidden]')).replace(PHONE, hide('[number hidden]'));
  text = text.replace(HANDLE, (m) => {
    masked = true;
    return `${m.startsWith(' ') ? ' ' : ''}[handle hidden]`;
  });
  text = text.replace(/[\p{L}\p{N}@$!.*_-]+/gu, (word) => {
    if (!isAbuse(word)) return word;
    masked = true;
    return '•'.repeat(Math.min(word.length, 8));
  });
  return { ok: true, text, masked };
}

/** Can this player type (not just Quick Chat)? */
export const canTypeChat = (level) => Number.isFinite(level) && level >= CHAT.TYPE_MIN_LEVEL;
export const canUseVoice = (level) => Number.isFinite(level) && level >= VOICE.MIN_LEVEL;
