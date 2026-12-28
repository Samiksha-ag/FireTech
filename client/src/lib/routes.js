// Every page of the game has its own address, so the browser's back button,
// a refresh and a shared link all land on the right page.

const ROUTES = Object.freeze({
  home: '/',
  modes: '/modes',
  character: '/character',
  learn: '/learn',
  events: '/events',
  leaderboard: '/leaderboard',
  campus: '/campus',
  community: '/write',
  skillcard: '/skill-card', // /card/<id> is the public card page, so not /card
  notes: '/notes',
  skills: '/skills',
  tracks: '/tracks',
  cup: '/cup',
  store: '/store',
  missions: '/missions',
  room: '/room',
  mail: '/mail',
  pass: '/pass',
});

/** The address of a page, or null for screens that have none (a practice run, a placement test). */
export function pathFor(page) {
  return ROUTES[page] ?? null;
}

/** The page at an address. Anything unknown is the lobby. */
export function pageFor(path) {
  const clean = (path || '/').replace(/\/+$/, '') || '/';
  return Object.keys(ROUTES).find((page) => ROUTES[page] === clean) ?? 'home';
}
