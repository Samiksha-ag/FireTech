// Pure helpers for chat and voice, kept out of the components so tests can import them.
import { CHAT, VOICE, quickChatById, canTypeChat } from '@firetech/shared/constants';

/** What a chat line says: its text, or the Quick Chat line it names. */
export const lineText = (line) => line.text ?? quickChatById(line.quick)?.text ?? '';

/**
 * Why the text box is closed right now, or null when typing is open. Quick
 * Chat stays open in every case.
 */
export function typingBlocked({ level, questionOpen, channel = 'team' }) {
  // Friends in a party type from day one; a match team can be strangers, so it waits for the level.
  if (channel !== 'party' && !canTypeChat(level)) return `Typing unlocks at level ${CHAT.TYPE_MIN_LEVEL}. Quick Chat works now.`;
  if (questionOpen) return 'Typing opens between rounds. Quick Chat works now.';
  return null;
}

/** Lines from others that arrived after the last one you saw. */
export function unreadCount(lines, seenId, myUid) {
  return lines.filter((l) => l.id > seenId && l.from.uid !== myUid).length;
}

/**
 * Why voice can't start, or null. A match team can be strangers, so its voice
 * waits for level 3; a party is friends, so it has no level to reach.
 */
export function voiceBlocked({ level, supported, channel = 'team' }) {
  if (!supported) return 'This browser has no microphone access here. Voice needs https.';
  if (channel !== 'party' && (!Number.isFinite(level) || level < VOICE.MIN_LEVEL)) return `Team voice with other players unlocks at level ${VOICE.MIN_LEVEL}.`;
  return null;
}

/**
 * What one tap on the lobby's mic or speaker button does, as steps for the voice
 * engine. The first tap joins the party's voice (the browser asks for the mic
 * once); turning both off leaves voice, so the mic is released.
 *   mic:     off → on joins talking (and hearing); on → off mutes.
 *   speaker: off → on joins listening with the mic off; on → off stops hearing.
 */
export function voiceSteps(v, button) {
  if (!v.on) return button === 'mic' ? [['join', { muted: false }], ['speaker', false]] : [['join', { muted: true }], ['speaker', false]];
  if (button === 'mic') {
    if (v.muted) return [['mute', false]];
    return v.speakerOff ? [['leave']] : [['mute', true]];
  }
  if (v.speakerOff) return [['speaker', false]];
  return v.muted ? [['leave']] : [['speaker', true]];
}

/** A teammate's mic as the lobby shows it: 'on', 'off', or null when they aren't in voice. */
export function micOf(voice, uid) {
  if (voice?.channel !== 'party') return null;
  const p = voice.peers.find((x) => x.uid === uid);
  return p ? (p.muted ? 'off' : 'on') : null;
}

const LINKS = { connecting: 'connecting…', connected: 'connected', failed: "can't connect" };
/** A teammate's call, as the voice row shows it. */
export const linkLabel = (status) => LINKS[status] ?? '';
