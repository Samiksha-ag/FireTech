// Custom Room links: https://<site>/?room=<code>. Like party links
// (partyLink.js): the code moves from the address bar into this tab's storage
// at start-up, and the game joins the room once it is connected.
import { ROOM_CODE_RULE, normaliseRoomCode } from '@firetech/shared/constants';

const KEY = 'firetech.joinRoom';

export function captureRoomCode({ location = window.location, history = window.history, storage = safeSession() } = {}) {
  const url = new URL(location.href);
  const raw = url.searchParams.get('room');
  if (raw === null) return null;
  url.searchParams.delete('room');
  history.replaceState(history.state, '', `${url.pathname}${url.search}${url.hash}`);
  const code = normaliseRoomCode(raw);
  if (!ROOM_CODE_RULE.test(code)) return null;
  storage?.setItem(KEY, code);
  return code;
}

/** The room code waiting to be used, once: reading it clears it. */
export function takeRoomCode(storage = safeSession()) {
  const code = storage?.getItem(KEY) ?? null;
  storage?.removeItem(KEY);
  return code && ROOM_CODE_RULE.test(code) ? code : null;
}

export function roomUrl(origin, code) {
  return `${origin}/?room=${encodeURIComponent(code)}`;
}

export function roomMessage({ username, code, url }) {
  return `🔥 ${username} made a FireTech Custom Room! Room code: ${code}. Tap to join: ${url}`;
}

function safeSession() {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}
