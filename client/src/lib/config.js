// Where the server lives. A production build talks to the site it was served
// from (Caddy sends /api and /socket.io on to Node), so one build works on any
// domain. VITE_SERVER_URL overrides both, e.g. for a client hosted elsewhere.
export const SERVER_URL = import.meta.env.VITE_SERVER_URL || (import.meta.env.PROD ? window.location.origin : 'http://localhost:3000');
