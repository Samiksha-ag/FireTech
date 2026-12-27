// Landscape play on phones and tablets. A web page can't turn the screen by
// itself everywhere: Android Chrome can lock landscape once the page is full
// screen, and iPhones and iPads can't lock at all, so they get a "turn your
// device" screen instead.

const DISMISS_KEY = 'firetech.portraitOk';

/** A touch phone or tablet (not a laptop with a touch screen) held upright. */
export function needsTurning({ coarse, portrait, shortSide }) {
  return Boolean(coarse && portrait && shortSide < 1100);
}

export function readDevice(win = window) {
  return {
    coarse: win.matchMedia('(pointer: coarse)').matches,
    portrait: win.matchMedia('(orientation: portrait)').matches,
    shortSide: Math.min(win.innerWidth, win.innerHeight),
  };
}

/** Full screen, then landscape. Resolves true when the screen is locked sideways. */
export async function goLandscape(doc = document, scr = window.screen) {
  try {
    if (!doc.fullscreenElement && doc.documentElement.requestFullscreen) await doc.documentElement.requestFullscreen({ navigationUI: 'hide' });
    if (scr.orientation?.lock) {
      await scr.orientation.lock('landscape');
      return true;
    }
  } catch {
    // iOS, desktop browsers, or the player said no: the turn-your-device screen stays.
  }
  return false;
}

export const portraitDismissed = () => sessionStorage.getItem(DISMISS_KEY) === '1';
export const dismissPortrait = () => sessionStorage.setItem(DISMISS_KEY, '1');
