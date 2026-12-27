import { useEffect, useRef, useState } from 'react';
import { canPrompt, installMode, isInstalled, isIos, onInstallChange, promptInstall } from '../lib/install.js';

/**
 * 📲 in the lobby's top bar: installs FireTech as an app (full screen, its own
 * icon). On iPhone it shows the two Safari steps instead. Hidden once installed.
 */
export default function InstallButton({ className = '' }) {
  const [, redraw] = useState(0);
  const [tip, setTip] = useState(false);
  const box = useRef(null);
  useEffect(() => onInstallChange(() => redraw((n) => n + 1)), []);
  useEffect(() => {
    if (!tip) return undefined;
    const away = (e) => !box.current?.contains(e.target) && setTip(false);
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [tip]);

  const mode = installMode({ installed: isInstalled(), ios: isIos(), canPrompt: canPrompt() });
  if (!mode) return null;
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => (mode === 'prompt' ? promptInstall() : setTip((t) => !t))}
        aria-label="Install FireTech as an app"
        title="Install the app"
        className={`clip-corner-sm flex h-9 items-center gap-1 border border-cyan/60 bg-ink/70 px-2 font-display text-xs font-bold uppercase tracking-wider text-cyan backdrop-blur hover:bg-cyan/10 ${className}`}
      >
        <span aria-hidden className="text-base">📲</span>
        <span className="hidden lg:inline">Install</span>
      </button>
      {tip && (
        <div role="status" className="clip-corner-sm absolute right-0 top-11 z-30 w-60 border border-cyan/50 bg-panel p-3 text-xs leading-snug shadow-xl">
          <p className="font-display text-sm font-bold uppercase tracking-wider text-cyan">Install on iPhone</p>
          <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-fg/85">
            <li>
              Tap <b>Share</b> <span aria-hidden>⬆️</span> at the bottom of Safari.
            </li>
            <li>
              Tap <b>Add to Home Screen</b>.
            </li>
          </ol>
          <p className="mt-1.5 text-muted">FireTech then opens full screen from its own icon.</p>
        </div>
      )}
    </div>
  );
}
