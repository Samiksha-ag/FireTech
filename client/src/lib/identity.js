// Dev identity, per tab (sessionStorage), so two tabs can be two players.
// Only for local testing against a server started with --dev-auth.

const IDENTITY_KEY = 'firetech.dev.identity';
const MATCH_KEY = 'firetech.matchId';

export function loadIdentity() {
  try {
    const id = JSON.parse(sessionStorage.getItem(IDENTITY_KEY));
    return id ? { ...id, kind: 'dev' } : null;
  } catch {
    return null;
  }
}

export function createIdentity(username) {
  const identity = { uid: String(100_000_000 + Math.floor(Math.random() * 900_000_000)), username };
  sessionStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
  return { ...identity, kind: 'dev' };
}

export function clearIdentity() {
  sessionStorage.removeItem(IDENTITY_KEY);
  sessionStorage.removeItem(MATCH_KEY);
}

/** The live match this tab belongs to, so a reload or reconnect can rejoin it. */
export const storedMatch = {
  get: () => sessionStorage.getItem(MATCH_KEY),
  set: (id) => sessionStorage.setItem(MATCH_KEY, id),
  clear: () => sessionStorage.removeItem(MATCH_KEY),
};
