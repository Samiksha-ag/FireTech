import { useCallback, useEffect, useState } from 'react';
import { pageFor, pathFor } from './routes.js';

const MARK = 'firetech'; // history entries this app pushed, so "back" knows it can go back

/**
 * The current page, kept in the address bar. `go(page)` opens a page (a new
 * history entry); `back()` returns to the previous page, or to the lobby when
 * the page was opened straight from a link.
 */
export function useRoute() {
  const [page, setPage] = useState(() => pageFor(window.location.pathname));

  useEffect(() => {
    const onPop = () => setPage(pageFor(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const go = useCallback((next, { replace = false } = {}) => {
    const path = pathFor(next);
    if (path && path !== window.location.pathname) {
      if (replace) window.history.replaceState(window.history.state, '', path);
      else window.history.pushState({ [MARK]: true }, '', path);
    }
    setPage(next);
  }, []);

  const back = useCallback(() => {
    if (window.history.state?.[MARK]) window.history.back();
    else go('home', { replace: true });
  }, [go]);

  return { page, go, back };
}
