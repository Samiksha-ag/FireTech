// A tab left open across a deploy keeps running the old game until it reloads.
// This asks the server for the page now and then: when it names a different
// main script (/assets/index-<hash>.js), a new version is out.

const MAIN = /\/assets\/index-[\w-]+\.js/;

/** The main script a page loads, or null (the dev server has none). */
export function buildIdIn(html) {
  return typeof html === 'string' ? (html.match(MAIN)?.[0] ?? null) : null;
}

/** The main script this tab is running, or null in development. */
export function runningBuild(doc = globalThis.document) {
  const src = [...(doc?.querySelectorAll?.('script[type="module"][src]') ?? [])].map((s) => s.getAttribute('src')).find((s) => MAIN.test(s ?? ''));
  return src ? buildIdIn(src) : null;
}

/** True when the server now serves another build than this tab runs. A failed check is not news. */
export async function newerBuildOut(running, { fetchPage = () => fetch('/', { cache: 'no-store' }).then((r) => (r.ok ? r.text() : null)) } = {}) {
  if (!running) return false;
  try {
    const live = buildIdIn(await fetchPage());
    return Boolean(live && live !== running);
  } catch {
    return false;
  }
}
