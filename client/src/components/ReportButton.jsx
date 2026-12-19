import { useState } from 'react';
import { REPORT_REASONS, REPORT_REASON_LABELS } from '@firetech/shared/constants';

/**
 * A quiet "Report" link that opens into the reasons. One tap on a reason sends
 * it; the server answers with report:received, which marks it as done.
 */
export default function ReportButton({ player, reported, onReport, compact = false }) {
  const [open, setOpen] = useState(false);
  const text = compact ? 'text-[10px]' : 'text-[11px]';
  if (reported) return <span className={`${text} px-1 text-muted`}>Reported</span>;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`${text} px-1 text-muted underline-offset-2 hover:text-danger hover:underline`} aria-label={`Report ${player.username}`}>
        Report
      </button>
    );
  }
  return (
    <span className="flex flex-wrap items-center justify-end gap-1" role="group" aria-label={`Why report ${player.username}?`}>
      {REPORT_REASONS.map((reason) => (
        <button
          key={reason}
          type="button"
          onClick={() => {
            onReport(reason);
            setOpen(false);
          }}
          className={`clip-corner-sm border border-danger/60 px-1.5 py-0.5 ${text} font-bold uppercase text-danger hover:bg-danger/10`}
        >
          {REPORT_REASON_LABELS[reason]}
        </button>
      ))}
      <button type="button" onClick={() => setOpen(false)} className={`${text} px-1 text-muted hover:text-fg`} aria-label="Cancel report">
        ×
      </button>
    </span>
  );
}
