import { mutateAuthDb } from './store.ts';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export async function consumeRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;

  return mutateAuthDb((db) => {
    let bucket = db.rateLimits.find((b) => b.key === key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = {
        key,
        count: 1,
        resetAt: now + windowMs,
      };
      db.rateLimits = db.rateLimits.filter((b) => b.key !== key && b.resetAt > now);
      db.rateLimits.push(bucket);
      return {
        allowed: true,
        remaining: Math.max(0, limit - 1),
        retryAfterSeconds: 0,
      };
    }

    if (bucket.count >= limit) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
      };
    }

    bucket.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, limit - bucket.count),
      retryAfterSeconds: 0,
    };
  });
}

export function getLockoutDurationMinutes(failedAttempts: number): number {
  if (failedAttempts < 5) return 0;
  if (failedAttempts < 8) return 15;
  if (failedAttempts < 12) return 30;
  return 60;
}
