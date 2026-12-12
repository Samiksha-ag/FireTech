// Token bucket. Pure: the caller passes `now`.

export function createTokenBucket({ capacity, refillPerSec }, now) {
  let tokens = capacity;
  let last = now;
  return {
    take(at) {
      tokens = Math.min(capacity, tokens + ((at - last) / 1000) * refillPerSec);
      last = at;
      if (tokens < 1) return false;
      tokens -= 1;
      return true;
    },
  };
}
