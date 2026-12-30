// Every page of the game has its own address, so the browser's back button,
// a refresh and a shared link all land on the right page.

const ROUTES = Object.freeze({
  home: '/',
  modes: '/modes',
  character: '/character',
  learn: '/learn',
  events: '/events',
  leaderboard: '/leaderboard',
  community: '/write',
  skillcard: '/skill-card', // /card/<id> is the public card page, so not /card
  review: '/review', // your past matches' questions (was Battle Notes at /notes)
  skills: '/skills',
  tracks: '/tracks',
  cup: '/cup',
  store: '/store',
  missions: '/missions',
  room: '/room',
  mail: '/mail',
  pass: '/pass',
  training: '/training',
  friends: '/friends',
});

// An arena's own page (its topics and question level), opened from Modes: page
// 'arena:dsa' lives at /modes/dsa.
const ARENA_PAGE = 'arena:';
const ARENA_PATH = /^\/modes\/([a-z][a-z-]{1,30})$/;

/** The page of one arena, for go(). */
export const arenaPage = (arenaId) => `${ARENA_PAGE}${arenaId}`;
/** The arena an arena page is about, or null for any other page. */
export const arenaOfPage = (page) => (typeof page === 'string' && page.startsWith(ARENA_PAGE) ? page.slice(ARENA_PAGE.length) : null);

/** The address of a page, or null for screens that have none (a practice run, a placement test). */
export function pathFor(page) {
  const arena = arenaOfPage(page);
  if (arena) return `/modes/${arena}`;
  return ROUTES[page] ?? null;
}

// Addresses that moved: old links and bookmarks still land on the right page.
const OLD_PATHS = Object.freeze({ '/notes': 'review' });

/** The page at an address. Anything unknown is the lobby. */
export function pageFor(path) {
  const clean = (path || '/').replace(/\/+$/, '') || '/';
  const arena = clean.match(ARENA_PATH)?.[1];
  if (arena) return arenaPage(arena);
  if (OLD_PATHS[clean]) return OLD_PATHS[clean];
  return Object.keys(ROUTES).find((page) => ROUTES[page] === clean) ?? 'home';
}
