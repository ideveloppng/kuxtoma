/**
 * Lightweight sliding-window rate limiter.
 * Uses an in-process Map — effective within a warm serverless instance.
 * For cross-instance limiting in production, swap for Upstash Redis.
 */

interface Entry {
  count: number;
  reset: number; // epoch ms when the window resets
}

const store = new Map<string, Entry>();

// Periodically prune expired entries to prevent unbounded memory growth
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now();
    store.forEach((entry, key) => {
      if (now > entry.reset) store.delete(key);
    });
  }, 60_000);
}

/**
 * Returns true if the request is allowed, false if the limit is exceeded.
 * @param key      Unique identifier (e.g. `ip:1.2.3.4` or `email:user@x.com`)
 * @param limit    Max allowed requests per window
 * @param windowMs Window size in milliseconds
 */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || now > entry.reset) {
    store.set(key, { count: 1, reset: now + windowMs });
    return true;
  }

  if (entry.count >= limit) return false;

  entry.count += 1;
  return true;
}
