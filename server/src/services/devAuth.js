// Development-only identity: the client claims a 9-digit uid and a username in
// the handshake, so each browser tab can be its own player. Enabled only with
// --dev-auth, which also forces in-memory storage (a claimed uid must never
// reach a real account) and is refused in production. Real players sign in
// through /api/v1/auth and present a JWT instead.

const UID = /^\d{9}$/;
const USERNAME = /^[A-Za-z0-9_]{3,20}$/;

export async function devAuthenticate(handshake) {
  const { devUid, username } = handshake?.auth ?? {};
  if (typeof devUid !== 'string' || !UID.test(devUid)) return null;
  if (typeof username !== 'string' || !USERNAME.test(username)) return null;
  return { uid: devUid, username, dev: true };
}

export async function rejectAll() {
  return null;
}
