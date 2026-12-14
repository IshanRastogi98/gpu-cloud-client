import { Redis } from "@upstash/redis";
import { logger } from "@/lib/logger";

interface MemoryBucket {
  count: number;
  resetAt: number;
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

export async function safeRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  if (!redis) {
    if (process.env.STRICT_REDIS === "true") {
      throw new Error("Redis is required when STRICT_REDIS=true");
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
    // Atomic increment with EXPIRE NX prevents sliding-window TTL reset on repeated hits (F9)
    const pipeline = redis.pipeline();
    pipeline.incr(key);
    pipeline.expire(key, windowSeconds, "NX");

    const results = await Promise.race([
      pipeline.exec(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Redis timeout")), 200),
      ),
    ]);

    const count = Number(results[0]);
    return count <= limit;
  } catch (err) {
    logger.warn({ err, key }, "[redis] Reverting to in-memory rate limiting");
    return localFallbackLimit(key, limit, windowSeconds);
  }
}

