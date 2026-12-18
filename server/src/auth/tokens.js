// Access tokens: short-lived HS256 JWTs, verified at the socket handshake.
// Refresh tokens: opaque random strings; only their SHA-256 is stored.
import { createHash, randomBytes } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';

const ISSUER = 'firetech';
const AUDIENCE = 'firetech-play';

export function createAccessTokens({ secret, ttlSec = 15 * 60 }) {
  if (typeof secret !== 'string' || secret.length < 32) throw new Error('JWT secret must be at least 32 characters');
  const key = new TextEncoder().encode(secret);
  return {
    ttlSec,
    /** @param {{ uid: string, username: string }} who  @param {number} nowMs */
    sign(who, nowMs) {
      const iat = Math.floor(nowMs / 1000);
      return new SignJWT({ name: who.username })
        .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
        .setSubject(who.uid)
        .setIssuer(ISSUER)
        .setAudience(AUDIENCE)
        .setIssuedAt(iat)
        .setExpirationTime(iat + ttlSec)
        .sign(key);
    },
    /** @returns {Promise<{ uid: string, username: string } | null>} null for anything invalid, expired or forged */
    async verify(token, nowMs) {
      if (typeof token !== 'string' || token.length > 2048) return null;
      try {
        const { payload } = await jwtVerify(token, key, {
          issuer: ISSUER,
          audience: AUDIENCE,
          algorithms: ['HS256'],
          currentDate: new Date(nowMs),
        });
        if (typeof payload.sub !== 'string' || typeof payload.name !== 'string') return null;
        return { uid: payload.sub, username: payload.name };
      } catch {
        return null;
      }
    },
  };
}

export const newRefreshToken = () => randomBytes(32).toString('base64url');
export const hashRefreshToken = (raw) => createHash('sha256').update(String(raw)).digest('hex');
export const newTokenFamily = () => randomBytes(12).toString('base64url');
