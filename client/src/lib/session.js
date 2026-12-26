// Account sessions. The refresh token is an httpOnly cookie the browser sends
// to /api/v1/auth by itself; page scripts never see it. The access token
// lives only in this module's memory and is refreshed shortly before it expires.
import { SERVER_URL } from './config.js';

const AUTH = `${SERVER_URL}/api/v1/auth`;
const EARLY_REFRESH_MS = 60_000;

let access = null; // { token, expiresAt }
let inflight = null; // one refresh at a time, shared by every caller

export class ApiError extends Error {
  constructor(status, code, message, fields = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

async function post(path, body, token = null) {
  let res;
  try {
    res = await fetch(`${AUTH}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Cannot reach the server.');
  }
  if (res.status === 204) return null;
  // Caddy answers 502-504 itself while the Node server is restarting (an update or a reboot).
  if (res.status >= 502 && res.status <= 504) throw new ApiError(res.status, 'RESTARTING', 'The server is restarting. Try again in a few seconds.');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error?.code ?? 'INTERNAL', data.error?.message ?? 'Something went wrong.', data.error?.fields);
  return data;
}

function remember(data) {
  access = { token: data.accessToken, expiresAt: Date.now() + data.accessExpiresIn };
  return { kind: 'account', uid: data.user.uid, username: data.user.username };
}

export const signUp = async (fields) => remember(await post('/register', fields));
export const signIn = async (fields) => remember(await post('/login', fields));
export const forgotPassword = async (email) => void (await post('/forgot', { email }));
export const resetPassword = async (token, password) => void (await post('/reset', { token, password }));

/** Restores a session from the cookie on page load. Resolves to null when there is none. */
export async function resume({ tries = 4, waitMs = 2_000 } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      return remember(await refreshOnce());
    } catch (err) {
      if (err.status === 401) return null;
      // No answer or a restart: wait and ask again before showing an error.
      const passing = err.status === 0 || err.status >= 500;
      if (!passing || attempt >= tries) throw err;
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }
}

function refreshOnce() {
  inflight ??= post('/refresh').finally(() => {
    inflight = null;
  });
  return inflight;
}

/** A valid access token for the socket handshake, refreshing it if it's about to expire. */
export async function accessToken() {
  if (access && access.expiresAt - Date.now() > EARLY_REFRESH_MS) return access.token;
  remember(await refreshOnce());
  return access.token;
}

/** Account settings. Both need the current password; the server reads who you are from the access token. */
export const changePassword = async (currentPassword, password) => remember(await post('/password', { currentPassword, password }, await accessToken()));
export async function deleteAccount(password) {
  await post('/delete', { password }, await accessToken());
  access = null;
}

export async function signOut() {
  access = null;
  await post('/logout').catch(() => {});
}
