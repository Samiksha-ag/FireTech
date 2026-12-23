// Game sounds, synthesised with Web Audio: no audio files to download or
// license, and each one is a few oscillator notes. Muted state is remembered
// in this browser. Browsers allow audio only after the first click or key
// press; the context is created lazily, so before that, play() is silent.
import { useSyncExternalStore } from 'react';

const MUTE_KEY = 'firetech.muted';
let ctx = null;
let muted = readMuted();
const listeners = new Set();

function readMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = Boolean(value);
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Not remembered in private mode; still applies for this visit.
  }
  for (const l of listeners) l();
}

/** React: [muted, setMuted], shared by every toggle on screen. */
export function useMuted() {
  const value = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => muted,
    () => false,
  );
  return [value, setMuted];
}

function audio() {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext ?? window.webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

/** One note: frequency (Hz), start offset and length (s), wave shape, peak volume, optional slide target. */
function note(ac, out, { f, at = 0, len = 0.12, type = 'sine', vol = 0.18, to = null }) {
  const t = ac.currentTime + at;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + len);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + len + 0.02);
}

// Short and distinct: you should know what happened without looking.
const SOUNDS = {
  roundStart: [{ f: 440, len: 0.08, type: 'triangle' }, { f: 660, at: 0.08, len: 0.12, type: 'triangle' }],
  tick: [{ f: 1200, len: 0.04, type: 'square', vol: 0.06 }],
  lockIn: [{ f: 520, len: 0.06, type: 'triangle', vol: 0.12 }],
  correct: [
    { f: 523, len: 0.1, type: 'triangle' },
    { f: 659, at: 0.08, len: 0.1, type: 'triangle' },
    { f: 784, at: 0.16, len: 0.18, type: 'triangle' },
  ],
  wrong: [{ f: 220, len: 0.28, type: 'sawtooth', vol: 0.1, to: 130 }],
  knockout: [{ f: 160, len: 0.18, type: 'square', vol: 0.07, to: 90 }], // someone else is out
  eliminated: [
    { f: 300, len: 0.2, type: 'sawtooth', vol: 0.12, to: 150 },
    { f: 150, at: 0.18, len: 0.4, type: 'sawtooth', vol: 0.12, to: 60 },
  ],
  victory: [
    { f: 523, len: 0.14, type: 'triangle' },
    { f: 659, at: 0.13, len: 0.14, type: 'triangle' },
    { f: 784, at: 0.26, len: 0.14, type: 'triangle' },
    { f: 1047, at: 0.39, len: 0.5, type: 'triangle', vol: 0.2 },
  ],
  matchEnd: [{ f: 392, len: 0.18, type: 'triangle' }, { f: 523, at: 0.16, len: 0.3, type: 'triangle' }],
  notify: [{ f: 880, len: 0.08, vol: 0.12 }, { f: 1175, at: 0.09, len: 0.14, vol: 0.12 }],
};

export const SOUND_NAMES = Object.freeze(Object.keys(SOUNDS));

export function play(name) {
  if (muted || !SOUNDS[name]) return;
  try {
    const ac = audio();
    if (!ac) return;
    const out = ac.createGain();
    out.gain.value = 0.8;
    out.connect(ac.destination);
    for (const n of SOUNDS[name]) note(ac, out, n);
  } catch {
    // Audio is a nicety: never let it break the game.
  }
}

/**
 * Which sound a server event deserves, if any. Pure, so it is tested without audio.
 * @param {string} type  server event name
 * @param {object} payload
 * @param {string} myUid
 */
export function soundFor(type, payload, myUid) {
  switch (type) {
    case 'round:start':
      return 'roundStart';
    case 'round:result':
      if (!payload?.you) return null;
      if (payload.you.revive?.revived) return 'victory'; // back in the fight
      return payload.you.correct ? 'correct' : 'wrong';
    case 'player:eliminated':
      return payload?.uid === myUid ? 'eliminated' : 'knockout';
    case 'match:end': {
      const place = payload?.you?.placement ?? payload?.placements?.find((p) => p.uid === myUid)?.placement;
      return place === 1 ? 'victory' : 'matchEnd';
    }
    case 'friends:update':
      return payload?.notice ? 'notify' : null;
    case 'party:invited':
      return 'notify';
    default:
      return null;
  }
}
