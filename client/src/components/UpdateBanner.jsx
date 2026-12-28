import { useEffect, useState } from 'react';
import { runningBuild, newerBuildOut } from '../lib/appUpdate.js';

const EVERY_MS = 5 * 60_000;

/**
 * "A new version is ready": shown when the server serves a newer build than this
 * tab runs (checked every 5 minutes and when the tab comes back into view).
 * Hidden during a match, so a round is never interrupted.
 */
export default function UpdateBanner({ hidden = false }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const running = runningBuild();
    if (!running) return undefined; // development: Vite reloads by itself
    let stop = false;
    const check = async () => {
      if (stop || document.visibilityState === 'hidden') return;
      if (await newerBuildOut(running)) setReady(true);
    };
    const timer = setInterval(check, EVERY_MS);
    const onShow = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onShow);
    return () => {
      stop = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, []);
  if (!ready || hidden) return null;
  return (
    <div role="status" className="fixed left-1/2 top-14 z-[60] lg:top-20 flex -translate-x-1/2 items-center gap-3 border border-accent/70 bg-ink/95 px-3 py-1.5 text-xs shadow-lg backdrop-blur clip-corner-sm lg:text-sm">
      <span className="text-fg/90">✨ A new version of FireTech is ready</span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="clip-corner-sm px-3 py-1 font-display text-xs font-bold uppercase tracking-wider text-ink"
        style={{ background: 'linear-gradient(100deg, #ff5a1f, #ffb400)' }}
      >
        Refresh
      </button>
    </div>
  );
}
