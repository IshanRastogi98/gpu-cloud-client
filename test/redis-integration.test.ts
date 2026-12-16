import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import crypto from "crypto";
import fs from "fs";
import path from "path";

const mockExec = vi.fn();
const mockIncr = vi.fn();
const mockExpire = vi.fn();
const mockMulti = vi.fn(() => ({
  incr: mockIncr,
  expire: mockExpire,
  exec: mockExec,
}));

vi.mock("@upstash/redis", () => {
  return {
    Redis: class MockRedis {
      multi = mockMulti;
    },
  };
});

describe("CH_004 Phase 2 — Redis Hardening, Billing Guard & Route Isolation", () => {
  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const prevNodeEnv = process.env.NODE_ENV;
  const prevVercelEnv = process.env.VERCEL_ENV;
  const prevRuntime = process.env.NEXT_RUNTIME;
  const prevPhase = process.env.NEXT_PHASE;

  beforeEach(() => {
    vi.resetModules();
    mockExec.mockReset();
    mockIncr.mockReset();
    mockExpire.mockReset();
    mockMulti.mockClear();

    process.env.UPSTASH_REDIS_REST_URL = "https://mock-upstash.example.com";
    process.env.UPSTASH_REDIS_REST_TOKEN = "mock-token";
  });

  afterEach(() => {
    if (prevUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = prevUrl;

    if (prevToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;

    (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;

    if (prevVercelEnv === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = prevVercelEnv;

    if (prevRuntime === undefined) delete process.env.NEXT_RUNTIME;
    else process.env.NEXT_RUNTIME = prevRuntime;

    if (prevPhase === undefined) delete process.env.NEXT_PHASE;
    else process.env.NEXT_PHASE = prevPhase;
  });

  it("1. uses atomic MULTI/EXEC (INCR + EXPIRE NX) and validates bounds (P2-5)", async () => {
    const { safeRateLimit } = await import("@/lib/redis");
    mockExec.mockResolvedValueOnce([1, 1]);

    const allowed = await safeRateLimit("rate:test:key", 3, 900);
    expect(allowed).toBe(true);
    expect(mockMulti).toHaveBeenCalledTimes(1);
    expect(mockIncr).toHaveBeenCalledWith("rate:test:key");
    expect(mockExpire).toHaveBeenCalledWith("rate:test:key", 900, "NX");

    await expect(safeRateLimit("rate:bad", 0, 60)).rejects.toThrow(/limit/);
    await expect(safeRateLimit("rate:bad", 5, 0)).rejects.toThrow(/windowSeconds/);
    await expect(safeRateLimit("rate:bad", 5, 901)).rejects.toThrow(/windowSeconds/);
    await expect(safeRateLimit("rate:bad", 5, 1.5)).rejects.toThrow(/windowSeconds/);

    // Invalid/errored MULTI response triggers failClosed error
    mockExec.mockResolvedValueOnce([1, null]);
    await expect(
      safeRateLimit("rate:bad-resp", 5, 60, { failClosed: true }),
    ).rejects.toThrow(/Rate limiter backend unavailable|Redis rate-limit check failed/);
  });

  it("2. enforces failClosed vs failOpen on 1500ms timeout and Redis error (P2-1)", async () => {
    const { safeRateLimit, RedisUnavailableError, clearMemoryRateLimits } =
      await import("@/lib/redis");
    clearMemoryRateLimits();

    mockExec.mockImplementationOnce(
      () => new Promise((resolve) => setTimeout(() => resolve([1, 1]), 1700)),
    );
    await expect(
      safeRateLimit("rate:timeout-closed", 5, 60, { failClosed: true }),
    ).rejects.toBeInstanceOf(RedisUnavailableError);

    mockExec.mockRejectedValueOnce(new Error("ECONNRESET"));
    const failOpenAllowed = await safeRateLimit("rate:timeout-open", 2, 60, {
      failClosed: false,
    });
    expect(failOpenAllowed).toBe(true);
  });

  it("3. localFallbackLimit caps memoryBuckets at MAX_MEMORY_BUCKETS=2000 in O(1) (P2-4)", async () => {
    const {
      localFallbackLimit,
      clearMemoryRateLimits,
      getMemoryBucketCount,
      MAX_MEMORY_BUCKETS,
    } = await import("@/lib/redis");
    clearMemoryRateLimits();

    const now = Date.now();
    for (let i = 0; i < 3000; i++) {
      expect(localFallbackLimit(`flood:${i}`, 5, 60, now)).toBe(true);
    }
    expect(getMemoryBucketCount()).toBe(MAX_MEMORY_BUCKETS);
  });

  it("4. /api/auth/verify/resend checks IP gate first, hashes email with SHA-256, and fails closed 503 (P2-1, P2-3)", async () => {
    const { POST: resendPost } = await import(
      "@/app/api/auth/verify/resend/route"
    );

    const targetEmail = "User.Test@Example.com";
    const expectedHash = crypto
      .createHash("sha256")
      .update("user.test@example.com")
      .digest("hex");

    // 1st call: IP gate (count=1), 2nd call: email gate (count=4 > limit=3 -> 429)
    mockExec.mockResolvedValueOnce([1, 1]).mockResolvedValueOnce([4, 0]);

    const res429 = await resendPost(
      new Request("http://localhost/api/auth/verify/resend", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-vercel-forwarded-for": "198.51.100.10",
        },
        body: JSON.stringify({ email: targetEmail }),
      }),
    );
    expect(res429.status).toBe(429);
    expect(mockIncr).toHaveBeenNthCalledWith(1, "rate:otp-resend:ip:198.51.100.10");
    expect(mockIncr).toHaveBeenNthCalledWith(2, `rate:otp-resend:acct:${expectedHash}`);

    // Redis outage -> 503 Retry-After: 60
    mockExec.mockRejectedValueOnce(new Error("Upstash down"));
    const res503 = await resendPost(
      new Request("http://localhost/api/auth/verify/resend", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-vercel-forwarded-for": "198.51.100.10",
        },
        body: JSON.stringify({ email: targetEmail }),
      }),
    );
    expect(res503.status).toBe(503);
    expect(res503.headers.get("Retry-After")).toBe("60");
  });

  it("5. /api/auth/signup and /api/auth/verify enforce IP limits and fail closed 503 (P2-2, P2-8)", async () => {
    const { POST: signupPost } = await import("@/app/api/auth/signup/route");
    const { POST: verifyPost } = await import("@/app/api/auth/verify/route");

    mockExec.mockResolvedValueOnce([11, 0]);
    const signup429 = await signupPost(
      new Request("http://localhost/api/auth/signup", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-vercel-forwarded-for": "198.51.100.20",
        },
        body: JSON.stringify({
          name: "Test",
          email: "newuser@example.com",
          password: "Password123!",
        }),
      }),
    );
    expect(signup429.status).toBe(429);
    expect(mockIncr).toHaveBeenCalledWith("rate:signup:ip:198.51.100.20");

    mockExec.mockRejectedValueOnce(new Error("Upstash down"));
    const verify503 = await verifyPost(
      new Request("http://localhost/api/auth/verify", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-vercel-forwarded-for": "198.51.100.20",
        },
        body: JSON.stringify({
          email: "newuser@example.com",
          code: "123456",
        }),
      }),
    );
    expect(verify503.status).toBe(503);
  });

  it("6. /api/payments/webhook acknowledges valid HMAC during Redis outage while invalid HMAC fails closed 503 (P2-1)", async () => {
    const prevWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    process.env.RAZORPAY_WEBHOOK_SECRET = "test_webhook_secret_123";
    try {
      const { POST: webhookPost } = await import(
        "@/app/api/payments/webhook/route"
      );

      const body = JSON.stringify({ event: "unknown.ignored.event" });
      const validSig = crypto
        .createHmac("sha256", "test_webhook_secret_123")
        .update(body)
        .digest("hex");

      // Valid HMAC must never touch Redis (returns 200 even if Redis would reject)
      mockExec.mockRejectedValue(new Error("Upstash down"));
      const validRes = await webhookPost(
        new Request("http://localhost/api/payments/webhook", {
          method: "POST",
          headers: { "x-razorpay-signature": validSig },
          body,
        }),
      );
      expect(validRes.status).toBe(200);
      expect(mockMulti).not.toHaveBeenCalled();

      // Invalid HMAC hits Redis and returns 503 on outage
      const invalidRes = await webhookPost(
        new Request("http://localhost/api/payments/webhook", {
          method: "POST",
          headers: {
            "x-razorpay-signature": "bad_sig",
            "x-vercel-forwarded-for": "198.51.100.30",
          },
          body,
        }),
      );
      expect(invalidRes.status).toBe(503);
    } finally {
      if (prevWebhookSecret === undefined) {
        delete process.env.RAZORPAY_WEBHOOK_SECRET;
      } else {
        process.env.RAZORPAY_WEBHOOK_SECRET = prevWebhookSecret;
      }
    }
  });

  it("7. instrumentation.ts skips build phase and throws in VERCEL_ENV=production if Redis missing (P2-6)", async () => {
    const { register } = await import("@/instrumentation");

    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    process.env.NEXT_RUNTIME = "nodejs";
    process.env.VERCEL_ENV = "production";

    // Build phase must not throw
    process.env.NEXT_PHASE = "phase-production-build";
    await expect(register()).resolves.toBeUndefined();

    // Runtime in production must throw
    delete process.env.NEXT_PHASE;
    await expect(register()).rejects.toThrow(/UPSTASH_REDIS_REST_URL/);
  });

  it("8. polling and hot routes never import @/lib/redis or call safeRateLimit (P2-10)", () => {
    const isolatedRoutes = [
      "app/api/jobs/my/route.ts",
      "app/api/containers/route.ts",
      "app/api/internal/containers/active/route.ts",
      "app/api/internal/jobs/dequeue/route.ts",
      "app/api/internal/jobs/[id]/progress/route.ts",
      "app/api/host/heartbeat/route.ts",
      "app/api/user/balance/route.ts",
      "app/api/upload/presign/route.ts",
      "app/api/containers/launch/route.ts",
      "app/api/jobs/submit/route.ts",
      "app/api/payments/order/route.ts",
    ];

    for (const relPath of isolatedRoutes) {
      const fullPath = path.resolve(process.cwd(), relPath);
      expect(fs.existsSync(fullPath), `Missing route: ${relPath}`).toBe(true);
      const source = fs.readFileSync(fullPath, "utf8");
      expect(source).not.toMatch(/safeRateLimit|@\/lib\/redis/);
    }
  });
});

