import { useSyncExternalStore } from 'react';

export const NO_VOICE = Object.freeze({ wanted: false, joining: false, on: false, muted: false, speakerOff: false, links: {}, deafened: [], error: null });
const noop = () => () => {};

/** The voice engine's state (realtime/voice.js), re-rendering when it changes. */
export function useVoice(engine) {
  return useSyncExternalStore(engine?.subscribe ?? noop, engine?.getState ?? (() => NO_VOICE));
}
