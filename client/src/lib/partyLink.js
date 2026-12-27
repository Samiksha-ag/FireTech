// Party invite links: https://<site>/?join=<code>. Opening one keeps the code
// for this tab (through sign-in, if needed) and the game joins the party once
// it is connected. The code leaves the address bar straight away, so a refresh
// or a screenshot doesn't carry it further.
import { PARTY_CODE_RULE } from '@firetech/shared/constants';

const KEY = 'firetech.joinParty';

/** Called once at start-up: moves ?join=<code> from the address into this tab's storage. */
export function captureJoinCode({ location = window.location, history = window.history, storage = safeSession() } = {}) {
  const url = new URL(location.href);
  const code = url.searchParams.get('join');
  if (code === null) return null;
  url.searchParams.delete('join');
  history.replaceState(history.state, '', `${url.pathname}${url.search}${url.hash}`);
  if (!PARTY_CODE_RULE.test(code)) return null;
  storage?.setItem(KEY, code);
  return code;
}

/** The code waiting to be used, once: reading it clears it. */
export function takeJoinCode(storage = safeSession()) {
  const code = storage?.getItem(KEY) ?? null;
  storage?.removeItem(KEY);
  return code && PARTY_CODE_RULE.test(code) ? code : null;
}

export function inviteUrl(origin, code) {
  return `${origin}/?join=${encodeURIComponent(code)}`;
}

/** The message that goes with the link on WhatsApp or the share sheet. */
export function inviteMessage({ username, size, url }) {
  const team = size === 2 ? 'Duo' : 'Squad';
  return `🔥 ${username} wants you in their FireTech ${team}! Tap to join the party and battle it out on tech questions: ${url}`;
}

export function whatsappUrl(text) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function safeSession() {
  try {
    return window.sessionStorage;
  } catch {
    return null; // storage switched off: the link just opens the game
  }
}
