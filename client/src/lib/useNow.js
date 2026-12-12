import { useEffect, useState } from 'react';

/** Re-renders every `intervalMs` with the current local time. Display only — the server enforces every timer. */
export function useNow(intervalMs = 100, active = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs, active]);
  return now;
}
