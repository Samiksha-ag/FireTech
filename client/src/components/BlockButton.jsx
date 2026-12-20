import { useState } from 'react';

/**
 * "Block", with a one-line confirmation: a blocked player can't add you and
 * never lands in your matches, and any friendship between you ends.
 */
export default function BlockButton({ player, blocked, onBlock, onUnblock }) {
  const [confirming, setConfirming] = useState(false);
  if (blocked) {
    return (
      <button type="button" onClick={onUnblock} className="px-1 text-[11px] text-muted underline-offset-2 hover:text-fg hover:underline">
        Unblock
      </button>
    );
  }
  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className="px-1 text-[11px] text-muted underline-offset-2 hover:text-danger hover:underline" aria-label={`Block ${player.username}`}>
        Block
      </button>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-1 text-[11px]" role="group" aria-label={`Block ${player.username}?`}>
      <span className="text-muted">They can't add you or meet you in matches.</span>
      <button
        type="button"
        onClick={() => {
          onBlock();
          setConfirming(false);
        }}
        className="clip-corner-sm border border-danger/60 px-1.5 py-0.5 font-bold uppercase text-danger hover:bg-danger/10"
      >
        Block
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="px-1 text-muted hover:text-fg" aria-label="Cancel block">
        ×
      </button>
    </span>
  );
}
