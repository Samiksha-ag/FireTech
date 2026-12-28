// How each emote moves the character (CharacterFigure). Arms turn from the
// shoulder: the left arm (on screen) lifts with + degrees, the right with −.
// `body` moves the whole figure from its feet. Keyframes are spread evenly over
// the emote's length; every move starts and ends at rest.
import { EMOTE_PLAY_MS } from '@firetech/shared/constants';

/** Seconds one play of an emote lasts on screen (a little under the server's play time). */
export const EMOTE_SECONDS = (EMOTE_PLAY_MS - 200) / 1000;

export const EMOTE_MOVES = Object.freeze({
  wave: { body: { y: [0, -3, 0, -3, 0] }, left: [0, 6, 0], right: [0, -155, -125, -155, -125, -155, 0] },
  fistpump: { body: { y: [0, -10, 0, -10, 0] }, left: [0, 10, 0, 10, 0], right: [0, -150, -115, -150, -115, 0] },
  shrug: { body: { y: [0, -5, 0, -5, 0] }, left: [0, 55, 40, 55, 40, 0], right: [0, -55, -40, -55, -40, 0] },
  cheer: { body: { y: [0, -12, 0, -12, 0, -12, 0] }, left: [0, 165, 140, 165, 140, 165, 0], right: [0, -165, -140, -165, -140, -165, 0] },
  flex: { body: { y: [0, -4, 0, -4, 0], scale: [1, 1.06, 1, 1.06, 1] }, left: [0, 100, 85, 100, 85, 0], right: [0, -100, -85, -100, -85, 0] },
  hop: { body: { y: [0, -16, 0, -16, 0, -16, 0] }, left: [0, 40, 0, 40, 0, 40, 0], right: [0, -40, 0, -40, 0, -40, 0] },
  dance: {
    body: { y: [0, -6, 0, -6, 0, -6, 0, -6, 0], rotate: [0, -8, 0, 8, 0, -8, 0, 8, 0] },
    left: [0, 130, 30, 130, 30, 130, 0],
    right: [0, -30, -130, -30, -130, -30, 0],
  },
  spin: { body: { y: [0, -10, -10, -10, -10, 0], scaleX: [1, -1, 1, -1, 1, 1] }, left: [0, 80, 80, 80, 80, 0], right: [0, -80, -80, -80, -80, 0] },
  inferno: { body: { y: [0, -12, -9, -12, 0], scale: [1, 1.04, 1.04, 1.04, 1] }, left: [0, 170, 160, 170, 0], right: [0, -170, -160, -170, 0], burst: true },
  // Tech Pass Season 1: a salute, then a fist up
  salute: { body: { y: [0, -2, -2, -2, -10, 0] }, left: [0, 8, 8, 8, 20, 0], right: [0, -135, -135, -135, -165, 0] },
  // Tech Pass Season 2: both hands hammer an invisible keyboard
  typing: { body: { y: [0, -2, 0, -2, 0, -2, 0, -2, 0] }, left: [0, 70, 50, 70, 50, 70, 50, 70, 0], right: [0, -50, -70, -50, -70, -50, -70, -50, 0] },
  // Not for sale: the MVP card's move for a bot, or a player with no emote equipped.
  victory: { body: { y: [0, -14, 0, -14, 0] }, left: [0, 20, 20, 20, 0], right: [0, -165, -150, -165, 0] },
});

/** The picture on each emote's Store tile and in the lobby's emote list. */
export const EMOTE_ICONS = Object.freeze({ wave: '👋', fistpump: '✊', shrug: '🤷', cheer: '🙌', flex: '💪', hop: '🐇', dance: '🕺', spin: '🌀', inferno: '🔥', salute: '🫡', typing: '⌨️', victory: '🏆' });
