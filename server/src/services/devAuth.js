// Development-only identity: the client claims a 9-digit uid and a username in
// the handshake. Enabled only with --dev-auth; without it every connection is
// rejected until JWT auth (POST /auth/login) replaces this function.

const UID = /^\d{9}$/;
const USERNAME = /^[A-Za-z0-9_]{3,20}$/;

export async function devAuthenticate(handshake) {
  const { devUid, username } = handshake?.auth ?? {};
  if (typeof devUid !== 'string' || !UID.test(devUid)) return null;
  if (typeof username !== 'string' || !USERNAME.test(username)) return null;
  return { uid: devUid, username };
}

export async function rejectAll() {
  return null;
}
