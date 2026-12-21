import { useState } from 'react';
import { cardFacts, drawCard, shareText } from '../../lib/shareCard.js';

const toBlob = (canvas) => new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));

/**
 * "Share result": the phone share sheet with the card image where the browser
 * can do that, otherwise the image is downloaded and the text copied.
 */
export default function ShareResult({ result, accent }) {
  const [status, setStatus] = useState(null);
  const url = window.location.origin;

  async function share() {
    const facts = cardFacts(result);
    const text = shareText(facts, url);
    try {
      await document.fonts?.ready;
      const blob = await toBlob(drawCard(document.createElement('canvas'), facts, { accent, url }));
      const file = blob && new File([blob], 'firetech-result.png', { type: 'image/png' });
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text, title: 'FireTech' });
        return setStatus('Shared');
      }
      if (blob) {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'firetech-result.png';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      }
      await navigator.clipboard?.writeText(text);
      setStatus(blob ? 'Image saved, text copied' : 'Text copied');
    } catch (err) {
      if (err?.name === 'AbortError') return; // they closed the share sheet
      setStatus('Could not share from this browser');
    }
  }

  return (
    <div className="mt-3 text-center">
      <button
        type="button"
        onClick={share}
        className="clip-corner-sm w-full border border-accent/60 py-2.5 font-display text-sm font-bold uppercase tracking-wider text-accent hover:bg-accent/10"
      >
        📤 Share result
      </button>
      {status && (
        <p className="mt-1 text-xs text-muted" role="status">
          {status}
        </p>
      )}
    </div>
  );
}
