// One page view per page load, for the daily counts in `npm run stats`. No
// cookie, no ID and no body: the server counts the hit and stores nothing about
// who sent it (server/src/services/siteStats.js). Browsers asking not to be
// tracked aren't counted at all, and neither is local development.
export function countPageView(serverUrl, { env = import.meta.env, nav = globalThis.navigator } = {}) {
  if (!env.PROD || !nav?.sendBeacon) return false;
  if (nav.doNotTrack === '1' || nav.globalPrivacyControl === true) return false;
  try {
    return nav.sendBeacon(`${serverUrl}/api/v1/hit`);
  } catch {
    return false;
  }
}
