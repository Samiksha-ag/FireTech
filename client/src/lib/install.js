// "Install the app": Android and desktop Chrome/Edge offer a prompt we can
// trigger from a button; iPhone and iPad Safari only have Share → Add to Home
// Screen, so there we show how. Once installed, nothing is shown.

let deferred = null;
const listeners = new Set();
const tell = () => listeners.forEach((fn) => fn());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // keep it for our own button
    deferred = e;
    tell();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    tell();
  });
}

/** Already running as the installed app. */
export function isInstalled(win = globalThis.window) {
  if (!win) return false;
  return Boolean(win.matchMedia?.('(display-mode: fullscreen), (display-mode: standalone)').matches || win.navigator?.standalone);
}

/** iPhone/iPad, where installing is done from Safari's Share menu. */
export function isIos(nav = globalThis.navigator) {
  if (!nav) return false;
  return /iPhone|iPad|iPod/.test(nav.userAgent ?? '') || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
}

/** An Android phone or tablet (or another phone browser). */
export function isMobile(nav = globalThis.navigator) {
  if (!nav) return false;
  return /Android|Mobi/i.test(nav.userAgent ?? '');
}

/** Opened inside an app (Instagram, Facebook, Android web views), where a page can't be installed. */
export function isInApp(nav = globalThis.navigator) {
  if (!nav) return false;
  return /FBAN|FBAV|Instagram|Line\/|; wv\)/.test(nav.userAgent ?? '');
}

/**
 * What the install button should do: 'prompt' (the browser's own dialog), 'ios'
 * (Safari's Share steps), 'inapp' (open in Chrome first), 'android' (the browser
 * menu steps, when the browser offers no dialog) or null (hide it).
 */
export function installMode({ installed, ios, canPrompt, inApp = false, mobile = false }) {
  if (installed) return null;
  if (inApp) return 'inapp';
  if (canPrompt) return 'prompt';
  if (ios) return 'ios';
  if (mobile) return 'android';
  return null;
}

export const canPrompt = () => Boolean(deferred);

export function onInstallChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Opens the browser's install prompt. Resolves to true when the player accepted. */
export async function promptInstall() {
  if (!deferred) return false;
  const e = deferred;
  deferred = null;
  tell();
  e.prompt();
  const { outcome } = await e.userChoice;
  return outcome === 'accepted';
}

/** Registers the service worker (production builds only). Never blocks the game. */
export function registerServiceWorker({ prod, nav = globalThis.navigator, win = globalThis.window }) {
  if (!prod || !nav?.serviceWorker || !win) return;
  win.addEventListener('load', () => {
    nav.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {});
  });
}
