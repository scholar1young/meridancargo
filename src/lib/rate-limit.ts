import "server-only";

/**
 * Fixed-window in-memory rate limiter. Suitable for a single-instance deployment.
 * For horizontally-scaled deployments, swap the store for Redis while keeping this interface.
 */
type Bucket = { count: number; resetAt: number };
const g = globalThis as typeof globalThis & { __mcRate?: Map<string, Bucket> };
const store = (g.__mcRate ??= new Map<string, Bucket>());

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  const b = store.get(key);
  if (!b || b.resetAt < now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    if (store.size > 10000) for (const [k, v] of store) if (v.resetAt < now) store.delete(k);
    return { ok: true, retryAfterSec: 0 };
  }
  b.count++;
  if (b.count > limit) return { ok: false, retryAfterSec: Math.ceil((b.resetAt - now) / 1000) };
  return { ok: true, retryAfterSec: 0 };
}
