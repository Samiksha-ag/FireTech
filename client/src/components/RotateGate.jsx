import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import InstallButton from './InstallButton.jsx';
import { dismissPortrait, goLandscape, needsTurning, portraitDismissed, readDevice } from './orientation.js';

/**
 * FireTech plays sideways on phones and tablets. Held upright, this screen asks
 * to turn the device; on Android one tap goes full screen and locks landscape.
 * "Play upright anyway" keeps portrait for this visit.
 */
export default function RotateGate() {
  const [device, setDevice] = useState(() => readDevice());
  const [dismissed, setDismissed] = useState(portraitDismissed);
  const calm = useReducedMotion();

  useEffect(() => {
    const update = () => setDevice(readDevice());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  if (dismissed || !needsTurning(device)) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label="Turn your device sideways" className="fixed inset-0 z-[60] grid place-items-center bg-ink/95 p-6 text-center backdrop-blur">
      <div className="max-w-xs">
        <motion.div
          aria-hidden
          className="mx-auto h-24 w-14 rounded-xl border-4 border-accent shadow-[0_0_24px_-4px] shadow-accent"
          animate={calm ? undefined : { rotate: [0, 0, 90, 90, 0] }}
          transition={{ repeat: Infinity, duration: 2.6, times: [0, 0.25, 0.5, 0.85, 1], ease: 'easeInOut' }}
        >
          <div className="mx-auto mt-1.5 h-1 w-4 rounded bg-accent/60" />
        </motion.div>
        <h2 className="mt-8 font-display text-2xl font-bold uppercase tracking-wider">
          Turn your <span className="text-accent">device</span>
        </h2>
        <p className="mt-2 text-sm text-muted">FireTech plays sideways, like a real battle lobby. Turn your phone or tablet, and switch auto-rotate on if it doesn't turn.</p>
        <button
          type="button"
          onClick={async () => {
            await goLandscape();
            setDevice(readDevice());
          }}
          className="clip-corner-sm mt-6 w-full bg-accent py-3 font-display text-lg font-bold uppercase tracking-wider text-ink"
        >
          ⛶ Full screen &amp; turn
        </button>
        <div className="mt-3">
          <InstallButton wide />
        </div>
        <p className="mt-1.5 text-[11px] text-muted">The installed app opens sideways and full screen by itself.</p>
        <button
          type="button"
          onClick={() => {
            dismissPortrait();
            setDismissed(true);
          }}
          className="mt-4 text-xs text-muted underline hover:text-fg"
        >
          Play upright anyway
        </button>
      </div>
    </div>
  );
}
