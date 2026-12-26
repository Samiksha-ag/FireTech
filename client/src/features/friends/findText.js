/** Keep only digits, at most nine: people paste UIDs with spaces or a "UID " in front. */
export function cleanUid(text) {
  return String(text).replace(/\D/g, '').slice(0, 9);
}

export const isUid = (uid) => /^\d{9}$/.test(uid);
