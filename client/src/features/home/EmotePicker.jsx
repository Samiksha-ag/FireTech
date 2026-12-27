import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { emotesOwned } from '@firetech/shared/constants';
import { EMOTE_ICONS } from '../../components/emoteMoves.js';

/**
 * 😀 by your nameplate: the emotes you own. Tap one and your character plays it
 * (your party sees it too). The one with ★ is your MVP emote. More in the Store.
 */
export default function EmotePicker({ owned = [], equipped = null, onPlay, onStore }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !box.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', away);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const emotes = emotesOwned(owned);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Emotes"
        title="Emotes"
        className="grid size-7 place-items-center border border-accent/60 bg-ink/80 text-sm backdrop-blur hover:border-accent"
      >
        <span aria-hidden>😀</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label="Play an emote"
            initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6 }}
            className="clip-corner-sm absolute bottom-full left-1/2 z-40 mb-2 w-60 -translate-x-1/2 border border-accent/60 bg-panel/95 p-2 shadow-xl backdrop-blur"
          >
            <p className="mb-1.5 font-display text-[10px] font-bold uppercase tracking-[0.25em] text-accent">Emotes</p>
            <div className="grid grid-cols-3 gap-1">
              {emotes.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onPlay(it.id);
                    setOpen(false);
                  }}
                  className="relative flex flex-col items-center gap-0.5 border border-line bg-ink/60 px-1 py-1.5 hover:border-accent"
                  title={it.name}
                >
                  {equipped === it.id && (
                    <span className="absolute right-0.5 top-0 text-[10px] text-accent" title="Your MVP emote">
                      ★
                    </span>
                  )}
                  <span aria-hidden className="text-xl leading-none">
                    {EMOTE_ICONS[it.style] ?? '✨'}
                  </span>
                  <span className="w-full truncate text-center text-[9px] font-semibold uppercase leading-tight text-fg/85">{it.name}</span>
                </button>
              ))}
            </div>
            {onStore && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onStore();
                }}
                className="mt-1.5 w-full text-center text-[11px] font-bold text-accent hover:underline"
              >
                🛒 More emotes in the Store ▸
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
