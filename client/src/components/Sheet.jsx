import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

/**
 * A panel that slides in from the right over the lobby, for everything that
 * doesn't fit on one game screen: match setup, learning, characters, chat.
 * It scrolls on its own, so the lobby behind it never does. Esc closes it.
 */
export default function Sheet({ open, title, onClose, children, wide = false }) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button type="button" aria-label={`Close ${title}`} className="absolute inset-0 bg-ink/70" onClick={onClose} />
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            className={`absolute inset-y-0 right-0 flex w-full flex-col border-l border-accent/40 bg-panel shadow-[-20px_0_60px_-20px] shadow-accent/30 ${wide ? 'max-w-2xl' : 'max-w-lg'}`}
          >
            <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
              <h2 className="font-display text-xl font-bold uppercase tracking-wider">{title}</h2>
              <button type="button" onClick={onClose} className="clip-corner-sm border border-line px-3 py-1 font-display text-sm font-bold uppercase tracking-wider hover:border-accent hover:text-accent">
                Done
              </button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8">{children}</div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
