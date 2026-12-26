import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cleanUid, isUid } from './findText.js';

/** Look anyone up by their 9-digit UID and open their profile: level, rank, character and record. */
export default function FindPlayer({ open, onClose, onFind }) {
  const [uid, setUid] = useState('');
  const input = useRef(null);
  const valid = isUid(uid);

  // The lobby re-renders often (online counts); only opening the box clears it.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return undefined;
    setUid('');
    const id = setTimeout(() => input.current?.focus(), 50);
    const onKey = (e) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(id);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button type="button" aria-label="Close" className="absolute inset-0 bg-ink/75" onClick={onClose} />
          <motion.form
            role="dialog"
            aria-modal="true"
            aria-label="Find a player"
            initial={{ scale: 0.95, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            className="clip-corner relative w-full max-w-sm border border-accent/50 bg-panel p-5 shadow-[0_0_40px_-12px] shadow-accent"
            onSubmit={(e) => {
              e.preventDefault();
              if (!valid) return;
              onClose();
              onFind(uid);
            }}
          >
            <h2 className="font-display text-xl font-bold uppercase tracking-wider">
              🔍 Find a <span className="text-accent">player</span>
            </h2>
            <p className="mt-1 text-xs text-muted">Enter their 9-digit UID to see their level, rank, character and record.</p>
            <label htmlFor="find-uid" className="mt-4 block text-xs font-semibold uppercase tracking-wider text-muted">
              Player UID
            </label>
            <input
              id="find-uid"
              ref={input}
              inputMode="numeric"
              autoComplete="off"
              value={uid}
              onChange={(e) => setUid(cleanUid(e.target.value))}
              placeholder="123456789"
              className="mt-1.5 w-full border border-line bg-ink px-3 py-2.5 font-mono text-lg tracking-[0.2em] outline-none focus:border-accent"
            />
            <p className="mt-1 text-[11px] text-muted">{uid.length}/9 digits</p>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={onClose} className="clip-corner-sm flex-1 border border-line py-2.5 text-sm font-bold uppercase">
                Cancel
              </button>
              <button type="submit" disabled={!valid} className="clip-corner-sm flex-1 bg-accent py-2.5 font-display font-bold uppercase tracking-wider text-ink disabled:opacity-40">
                Inspect
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
