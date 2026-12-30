import { useEffect, useRef, useState } from 'react';
import { canPrompt, installMode, isInApp, isInstalled, isIos, isMobile, onInstallChange, promptInstall } from '../lib/install.js';

const STEPS = {
  ios: {
    title: 'Install on iPhone',
    steps: [
      <>
        Open this page in <b>Safari</b>.
      </>,
      <>
        Tap <b>Share</b> <span aria-hidden>⬆️</span> at the bottom.
      </>,
      <>
        Tap <b>Add to Home Screen</b>.
      </>,
    ],
  },
  android: {
    title: 'Install on your phone',
    steps: [
      <>
        Tap the browser menu <b>⋮</b> (top right; <b>≡</b> at the bottom in Samsung Internet).
      </>,
      <>
        Tap <b>Install app</b> or <b>Add to Home screen</b>.
      </>,
      <>
        Tap <b>Install</b> to confirm.
      </>,
    ],
  },
  inapp: {
    title: 'Open in your browser first',
    steps: [
      <>
        This app&apos;s browser can&apos;t install games. Tap <b>⋮</b> or <b>…</b> at the top.
      </>,
      <>
        Tap <b>Open in Chrome</b> (or <b>Open in browser</b>).
      </>,
      <>
        There, tap <b>📲 Install</b> again.
      </>,
    ],
  },
};

/**
 * 📲 in the lobby's top bar: installs FireTech as an app (full screen, its own
 * icon). Where the browser gives no install dialog it shows the steps instead.
 * Hidden once installed.
 */
export default function InstallButton({ className = '', wide = false }) {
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

  const mode = installMode({ installed: isInstalled(), ios: isIos(), canPrompt: canPrompt(), inApp: isInApp(), mobile: isMobile() });
  if (!mode) return null;
  const help = STEPS[mode];
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => (mode === 'prompt' ? promptInstall() : setTip((t) => !t))}
        aria-label="Install FireTech as an app"
        aria-expanded={help ? tip : undefined}
        title="Install the app"
        className={`clip-corner-sm flex items-center gap-1 border border-cyan/60 bg-ink/70 font-display font-bold uppercase tracking-wider text-cyan backdrop-blur hover:bg-cyan/10 ${wide ? 'w-full justify-center gap-2 py-3 text-base' : 'h-9 px-2 text-xs short:h-8'} ${className}`}
      >
        <span aria-hidden className="text-base">
          📲
        </span>
        <span>{wide ? 'Install the app' : 'Install'}</span>
      </button>
      {tip && help && (
        <div role="status" className={`clip-corner-sm z-30 border border-cyan/50 bg-panel p-3 text-left text-xs leading-snug shadow-xl ${wide ? 'mt-2' : 'absolute right-0 top-11 w-64'}`}>
          <p className="font-display text-sm font-bold uppercase tracking-wider text-cyan">{help.title}</p>
          <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-fg/85">
            {help.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          <p className="mt-1.5 text-muted">FireTech then opens full screen from its own icon.</p>
        </div>
      )}
    </div>
  );
}
