import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PARTY_LINK_TTL_MS } from '@firetech/shared/constants';
import { inviteUrl, inviteMessage, whatsappUrl } from '../../lib/partyLink.js';

/**
 * The leader's invite link: send it on WhatsApp, copy it, or use the phone's
 * share sheet. Anyone who opens it joins the party, friends or not, while a
 * seat is free and the link lasts (30 minutes from the last share).
 */
export default function InviteLinkModal({ open, link, username, seatsFree, onClose }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    setCopied(false);
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const url = link ? inviteUrl(window.location.origin, link.code) : '';
  const text = link ? inviteMessage({ username, size: link.size, url }) : '';
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const team = link?.size === 2 ? 'Duo' : 'Squad';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false); // no clipboard (an old browser, http): the link is on screen to copy by hand
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-ink/80 p-3 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label="Party invite link"
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="clip-corner relative w-full max-w-md border-2 border-cyan bg-panel p-4 shadow-[0_0_60px_-12px] shadow-teal-400 lg:p-6"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-2 top-2 grid size-8 place-items-center border border-line text-lg hover:border-danger hover:text-danger"
            >
              ✕
            </button>
            <p className="font-display text-xs font-bold uppercase tracking-[0.3em] text-cyan">Invite link</p>
            <h2 className="font-display text-2xl font-bold uppercase tracking-wide">{link ? `Fill your ${team}` : 'Making your link…'}</h2>
            <p className="mb-3 text-xs text-fg/75">
              Anyone who opens it joins your party, friends or not.{' '}
              {link && (
                <>
                  {seatsFree === 1 ? '1 seat is free.' : `${seatsFree} seats are free.`} It works for {Math.round(PARTY_LINK_TTL_MS / 60_000)} minutes.
                </>
              )}
            </p>

            <div className="mb-3 flex items-center gap-2 border border-line bg-ink px-2 py-1.5">
              <span className="min-w-0 flex-1 select-all truncate font-mono text-xs text-fg/90">{url || '…'}</span>
              <button type="button" disabled={!link} onClick={copy} className="shrink-0 font-display text-xs font-bold uppercase text-accent hover:underline disabled:opacity-40">
                {copied ? 'Copied ✓' : 'Copy'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <a
                href={link ? whatsappUrl(text) : undefined}
                target="_blank"
                rel="noopener noreferrer"
                aria-disabled={!link}
                className={`clip-corner-sm flex items-center justify-center gap-2 py-2.5 font-display text-sm font-bold uppercase tracking-wider text-ink ${link ? 'hover:brightness-110' : 'pointer-events-none opacity-40'}`}
                style={{
                  background: 'linear-gradient(100deg, #25d366, #14e0c8)',
                }}
              >
                <WhatsAppMark /> WhatsApp
              </a>
              {canShare ? (
                <button
                  type="button"
                  disabled={!link}
                  onClick={() => navigator.share({ title: 'FireTech party', text, url }).catch(() => {})}
                  className="clip-corner-sm border-2 border-accent py-2.5 font-display text-sm font-bold uppercase tracking-wider text-accent hover:bg-accent/10 disabled:opacity-40"
                >
                  📤 Share
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!link}
                  onClick={copy}
                  className="clip-corner-sm border-2 border-accent py-2.5 font-display text-sm font-bold uppercase tracking-wider text-accent hover:bg-accent/10 disabled:opacity-40"
                >
                  🔗 {copied ? 'Copied ✓' : 'Copy link'}
                </button>
              )}
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** A simple speech-bubble mark (our own drawing, not the WhatsApp logo). */
function WhatsAppMark() {
  return (
    <svg viewBox="0 0 20 20" className="size-4" aria-hidden>
      <path d="M10 2a8 8 0 0 0-6.9 12l-1 4 4.1-1A8 8 0 1 0 10 2Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M7 7.5c.3 2.6 2.4 4.9 5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
