import { Redis } from "@upstash/redis";
import { logger } from "@/lib/logger";

export const MAX_RATE_LIMIT_WINDOW_SECONDS = 900;
export const MAX_MEMORY_BUCKETS = 2000;

interface MemoryBucket {
  count: number;
  resetAt: number;
}

export interface RateLimitOptions {
  failClosed?: boolean;
}

export class RedisUnavailableError extends Error {
  constructor(message = "Rate limiter backend unavailable") {
    super(message);
    this.name = "RedisUnavailableError";
  }
}

const memoryBuckets = new Map<string, MemoryBucket>();

export const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;

export function localFallbackLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  nowMs = Date.now(),
): boolean {
  const bucket = memoryBuckets.get(key);

  if (!bucket || bucket.resetAt <= nowMs) {
    if (!bucket && memoryBuckets.size >= MAX_MEMORY_BUCKETS) {
      // O(1) oldest-key eviction avoids O(N) full-map scans under key-floods (P2-4)
      const oldestKey = memoryBuckets.keys().next().value;
      if (oldestKey !== undefined) {
        memoryBuckets.delete(oldestKey);
      }
    }
    memoryBuckets.set(key, {
      count: 1,
      resetAt: nowMs + windowSeconds * 1000,
    });
    return true;
  }

  if (bucket.count >= limit) {
    return false;
  }

  bucket.count++;
  return true;
}

export function clearMemoryRateLimits(): void {
  memoryBuckets.clear();
}

export function getMemoryBucketCount(): number {
  return memoryBuckets.size;
}

export function isRedisConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN,
  );
}

export function assertRedisConfiguredInProd(): void {
  if (process.env.NODE_ENV === "production" && !isRedisConfigured()) {
    throw new Error(
      "FATAL: UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must be configured in production.",
    );
  }
}

function validateRateLimitArgs(limit: number, windowSeconds: number): void {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error(`Invalid rate limit: ${limit}`);
  }
  if (
    !Number.isInteger(windowSeconds) ||
    windowSeconds < 1 ||
    windowSeconds > MAX_RATE_LIMIT_WINDOW_SECONDS
  ) {
    throw new Error(
      `Invalid rate limit windowSeconds: ${windowSeconds} (must be integer 1..${MAX_RATE_LIMIT_WINDOW_SECONDS})`,
    );
  }
}

export async function safeRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  options?: RateLimitOptions,
): Promise<boolean> {
  validateRateLimitArgs(limit, windowSeconds);
  const failClosed = options?.failClosed ?? false;

  if (!redis) {
    if (
      process.env.STRICT_REDIS === "true" ||
      (process.env.NODE_ENV === "production" && failClosed)
    ) {
      throw new RedisUnavailableError(
        "Redis is required when STRICT_REDIS=true or failClosed=true in production",
      );
    }
    if (process.env.NODE_ENV === "production") {
      logger.warn(
        { key },
        "[redis] UPSTASH_REDIS_REST_* missing in production; falling back to per-instance memory",
      );
    }
    return localFallbackLimit(key, limit, windowSeconds);
  }

  try {
    // Atomic MULTI/EXEC prevents interleaving between INCR and EXPIRE NX (P2-5)
    const tx = redis.multi();
    tx.incr(key);
    tx.expire(key, windowSeconds, "NX");

    const timeoutMs = Number(process.env.REDIS_TIMEOUT_MS) || 1500;
    const results = await Promise.race([
      tx.exec(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Redis timeout")), timeoutMs),
      ),
    ]);

    if (!Array.isArray(results) || results.length < 2) {
      throw new Error("Unexpected Redis MULTI response");
    }

    const count = Number(results[0]);
    const rawExpire = results[1];
    const validExpire =
      rawExpire === 0 || rawExpire === 1 || rawExpire === "0" || rawExpire === "1";
    if (!Number.isFinite(count) || count < 1 || !validExpire) {
      throw new Error("Invalid Redis MULTI command result");
    }

    return count <= limit;
  } catch (err) {
    if (failClosed) {
      logger.error({ err, key }, "[redis] Fail-closed rate limit error");
      throw new RedisUnavailableError("Redis rate-limit check failed");
    }
    logger.warn({ err, key }, "[redis] Reverting to in-memory rate limiting");
    return localFallbackLimit(key, limit, windowSeconds);
  }
}
