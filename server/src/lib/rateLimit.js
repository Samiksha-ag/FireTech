// Token bucket. Pure: the caller passes `now`.

export function createTokenBucket({ capacity, refillPerSec }, now) {
  let tokens = capacity;
  let last = now;
  const refill = (at) => {
    tokens = Math.min(capacity, tokens + ((at - last) / 1000) * refillPerSec);
    last = at;
  };
  return {
    /** Spends a token if there is one. */
    take(at) {
      refill(at);
      if (tokens < 1) return false;
      tokens -= 1;
      return true;
    },
    /** Whether a take would succeed, without spending anything. */
    peek(at) {
      refill(at);
      return tokens >= 1;
    },
  };
}
