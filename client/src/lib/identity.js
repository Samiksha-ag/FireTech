// Dev identity, per tab (sessionStorage), so two tabs can be two players.
// Replaced by real sign-in when auth lands.

const IDENTITY_KEY = 'firetech.dev.identity';
const MATCH_KEY = 'firetech.matchId';

export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;

export function loadIdentity() {
  try {
    return JSON.parse(sessionStorage.getItem(IDENTITY_KEY));
  } catch {
    return null;
  }
}

export function createIdentity(username) {
  const identity = { uid: String(100_000_000 + Math.floor(Math.random() * 900_000_000)), username };
  sessionStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
  return identity;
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
