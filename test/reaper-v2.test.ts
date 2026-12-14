import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import crypto from "crypto";
import { db } from "@/lib/db";
import { users, usedJtis, walletTransactions } from "@/drizzle/schema";
import { eq, inArray } from "drizzle-orm";
import { GET as reaperGet } from "@/app/api/internal/cron/reaper/route";
import { POST as webhookPost } from "@/app/api/payments/webhook/route";
import { assertRedisConfiguredInProd, clearMemoryRateLimits } from "@/lib/redis";

const mockOrderFetch = vi.fn();
const mockOrderFetchPayments = vi.fn();

vi.mock("@/lib/razorpay", () => ({
  razorpay: {
    orders: {
      fetch: (...args: unknown[]) => mockOrderFetch(...args),
      fetchPayments: (...args: unknown[]) => mockOrderFetchPayments(...args),
    },
  },
}));

const testEmail = `test-reaper-v2-${crypto.randomUUID()}@example.com`;
const recentNonce = `jti-recent-${crypto.randomUUID()}`;
const oldNonce = `jti-old-${crypto.randomUUID()}`;

describe("CH_004 Phase 1 v2 security patches (F1, F2, F3, F7)", () => {
  beforeAll(async () => {
    await db.insert(users).values({
      name: "Reaper V2",
      email: testEmail,
      isVerified: true,
      creditsBalancePaise: 0,
      debtPaise: 500,
    });
  });

  afterAll(async () => {
    await db.delete(usedJtis).where(inArray(usedJtis.jti, [recentNonce, oldNonce]));
    await db
      .delete(walletTransactions)
      .where(eq(walletTransactions.email, testEmail));
    await db.delete(users).where(eq(users.email, testEmail));
  });

  beforeEach(() => {
    mockOrderFetch.mockReset();
    mockOrderFetchPayments.mockReset();
    clearMemoryRateLimits();
  });

  it("1. reaper prunes used_jtis only past 15-minute skew buffer (F3)", async () => {
    await db.insert(usedJtis).values([
      {
        jti: recentNonce,
        expiresAt: new Date(Date.now() - 5 * 60 * 1000),
      },
      {
        jti: oldNonce,
        expiresAt: new Date(Date.now() - 20 * 60 * 1000),
      },
    ]);

    const res = await reaperGet(
      new Request("http://localhost/api/internal/cron/reaper", {
        headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
      }),
    );
    expect(res.status).toBe(200);

    const remaining = await db
      .select()
      .from(usedJtis)
      .where(inArray(usedJtis.jti, [recentNonce, oldNonce]));
    expect(remaining.map((r) => r.jti)).toEqual([recentNonce]);
  });

  it("2. reaper skips Razorpay order with mismatched currency/amount and credits valid INR order (F7)", async () => {
    const staleAt = new Date(Date.now() - 25 * 60 * 60 * 1000);
    const badOrderId = `order_bad_${crypto.randomUUID()}`;
    const goodOrderId = `order_good_${crypto.randomUUID()}`;

    await db.insert(walletTransactions).values([
      {
        email: testEmail,
        type: "pending",
        amountPaise: 2500,
        razorpayOrderId: badOrderId,
        createdAt: staleAt,
      },
      {
        email: testEmail,
        type: "pending",
        amountPaise: 2500,
        razorpayOrderId: goodOrderId,
        createdAt: staleAt,
      },
    ]);

    mockOrderFetch.mockImplementation(async (orderId: string) => {
      if (orderId === badOrderId) {
        return { id: badOrderId, status: "paid", amount: 2500, currency: "USD" };
      }
      return { id: goodOrderId, status: "paid", amount: 2500, currency: "INR" };
    });

    mockOrderFetchPayments.mockResolvedValue({
      items: [
        {
          id: `pay_${crypto.randomUUID()}`,
          status: "captured",
          amount: 2500,
          currency: "INR",
          order_id: goodOrderId,
        },
      ],
    });

    const res = await reaperGet(
      new Request("http://localhost/api/internal/cron/reaper", {
        headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.walletReconciled).toBe(1);

    const [u] = await db
      .select({
        creditsBalancePaise: users.creditsBalancePaise,
        debtPaise: users.debtPaise,
      })
      .from(users)
      .where(eq(users.email, testEmail));
    expect(u.debtPaise).toBe(0);
    expect(u.creditsBalancePaise).toBe(2000);
  });

  it("3. webhook probe limiter keys from x-vercel-forwarded-for regardless of spoofed x-forwarded-for (F2)", async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET =
      process.env.RAZORPAY_WEBHOOK_SECRET || "test_webhook_secret_1234567890";

    let lastStatus = 401;
    for (let i = 0; i < 12; i++) {
      const res = await webhookPost(
        new Request("http://localhost/api/payments/webhook", {
          method: "POST",
          headers: {
            "x-vercel-forwarded-for": "203.0.113.9",
            "x-forwarded-for": `198.51.100.${i}`,
            "x-razorpay-signature": "invalid_sig",
          },
          body: JSON.stringify({ event: "payment.captured" }),
        }),
      );
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);
  });

  it("4. assertRedisConfiguredInProd throws when NODE_ENV=production without Upstash env vars (F1, F4)", () => {
    const prevEnv = process.env.NODE_ENV;
    const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
    const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;

    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      delete process.env.UPSTASH_REDIS_REST_URL;
      delete process.env.UPSTASH_REDIS_REST_TOKEN;
      expect(() => assertRedisConfiguredInProd()).toThrow(
        /UPSTASH_REDIS_REST_URL/,
      );
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
      if (prevUrl !== undefined) process.env.UPSTASH_REDIS_REST_URL = prevUrl;
      if (prevToken !== undefined) process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;
    }
  });
});

