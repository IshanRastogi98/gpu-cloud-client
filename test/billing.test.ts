import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import crypto from "crypto";
import { db } from "@/lib/db";
import {
  users,
  hostNodes,
  containers,
  invoices,
  containerHistory,
  walletTransactions,
} from "@/drizzle/schema";
import { eq, sql } from "drizzle-orm";
import { closeOutContainerInDb } from "@/lib/container-lifecycle";
import { POST as closeoutRoutePost } from "@/app/api/internal/containers/[id]/closeout/route";
import { POST as launchRoutePost } from "@/app/api/containers/launch/route";
import { POST as webhookPost } from "@/app/api/payments/webhook/route";
import jwt from "jsonwebtoken";

const mockAuth = vi.fn();

vi.mock("@/app/api/auth/[...nextauth]/route", () => ({
  auth: () => mockAuth(),
}));

vi.mock("@/lib/mailer", () => ({
  sendSessionEndedEmail: vi.fn().mockResolvedValue(undefined),
  sendWarningEmail: vi.fn().mockResolvedValue(undefined),
  sendVerificationEmail: vi.fn().mockResolvedValue(undefined),
}));

const testEmail = `test-billing-${crypto.randomUUID()}@example.com`;
let originalHostNode: typeof hostNodes.$inferSelect | null = null;

function mintHostJwt(action: string): string {
  return jwt.sign(
    {
      iss: "gpu-cloud-host",
      aud: "gpu-cloud-client",
      sub: "host",
      act: action,
      jti: crypto.randomUUID(),
    },
    process.env.AGENT_SECRET!,
    { algorithm: "HS256", expiresIn: 60 },
  );
}

describe("billing & closeout CTE (F2, F3, F4, F17)", () => {
  beforeAll(async () => {
    const existingHosts = await db
      .select()
      .from(hostNodes)
      .where(eq(hostNodes.id, 1))
      .limit(1);
    originalHostNode = existingHosts[0] ?? null;

    await db
      .insert(hostNodes)
      .values({
        id: 1,
        tunnelUrl: "https://billing-test-host.trycloudflare.com",
        gpuName: "NVIDIA RTX 4090",
        vramMb: 24576,
        status: "online",
        lastSeen: new Date(),
      })
      .onConflictDoUpdate({
        target: hostNodes.id,
        set: {
          status: "online",
          lastSeen: new Date(),
        },
      });

    await db.insert(users).values({
      name: "Billing Test",
      email: testEmail,
      isVerified: true,
      creditsBalancePaise: 10000,
      debtPaise: 0,
    });
  });

  afterAll(async () => {
    await db
      .delete(walletTransactions)
      .where(eq(walletTransactions.email, testEmail));
    await db.delete(invoices).where(eq(invoices.email, testEmail));
    await db
      .delete(containerHistory)
      .where(eq(containerHistory.email, testEmail));
    await db.delete(containers).where(eq(containers.email, testEmail));
    await db.delete(users).where(eq(users.email, testEmail));

    if (originalHostNode) {
      await db
        .update(hostNodes)
        .set({
          tunnelUrl: originalHostNode.tunnelUrl,
          status: originalHostNode.status,
          lastSeen: originalHostNode.lastSeen,
        })
        .where(eq(hostNodes.id, 1));
    }
  });

  beforeEach(async () => {
    await db
      .update(users)
      .set({ creditsBalancePaise: 10000, debtPaise: 0, usedComputeMinutes: 0 })
      .where(eq(users.email, testEmail));
    await db
      .update(hostNodes)
      .set({ status: "online", lastSeen: new Date() })
      .where(eq(hostNodes.id, 1));
  });

  it("1. failed boot (running_at IS NULL) bills 0 paise and ignores host duration", async () => {
    const [row] = await db
      .insert(containers)
      .values({
        email: testEmail,
        hostId: 1,
        status: "booting",
        startedAt: new Date(Date.now() - 60 * 60 * 1000),
        runningAt: null,
      })
      .returning();

    const req = new Request(
      `http://localhost/api/internal/containers/${row.id}/closeout`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${mintHostJwt("/api/internal/containers/:id/closeout")}`,
        },
        body: JSON.stringify({
          actualDurationSeconds: 7200,
          reason: "ERROR",
        }),
      },
    );

    const res = await closeoutRoutePost(req, {
      params: Promise.resolve({ id: String(row.id) }),
    });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.data.billedAmountPaise).toBe(0);
    expect(body.data.elapsedMinutes).toBe(0);
  });

  it("2. concurrent closeout calls execute atomic gate strictly once (F3, F4)", async () => {
    const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000);
    const [row] = await db
      .insert(containers)
      .values({
        email: testEmail,
        hostId: 1,
        containerId: `c-${crypto.randomUUID()}`,
        status: "running",
        startedAt: thirtyMinsAgo,
        runningAt: thirtyMinsAgo,
      })
      .returning();

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        closeOutContainerInDb(row.id, "USER_STOPPED", 1),
      ),
    );

    const primary = results.filter((r) => !r.alreadyClosed);
    const duplicates = results.filter((r) => r.alreadyClosed);
    expect(primary).toHaveLength(1);
    expect(duplicates).toHaveLength(4);
    expect(primary[0].elapsedMinutes).toBeGreaterThanOrEqual(30);
    expect(primary[0].billedAmountPaise).toBeGreaterThanOrEqual(1250);

    const [updatedUser] = await db
      .select({ creditsBalancePaise: users.creditsBalancePaise })
      .from(users)
      .where(eq(users.email, testEmail));
    expect(updatedUser.creditsBalancePaise).toBe(
      10000 - primary[0].billedAmountPaise!,
    );
  });

  it("3. session duration is capped at 240 minutes (F2)", async () => {
    const tenHoursAgo = new Date(Date.now() - 10 * 60 * 60 * 1000);
    const [row] = await db
      .insert(containers)
      .values({
        email: testEmail,
        hostId: 1,
        containerId: `c-${crypto.randomUUID()}`,
        status: "running",
        startedAt: tenHoursAgo,
        runningAt: tenHoursAgo,
      })
      .returning();

    const result = await closeOutContainerInDb(row.id, "MAX_DURATION_EXCEEDED", 1);
    expect(result.elapsedMinutes).toBe(240);
    expect(result.billedAmountPaise).toBe(10000);
  });

  it("4. tenant self-crash bills while platform crash (stale host) bills 0 (F17)", async () => {
    const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000);

    // Healthy host -> tenant container terminated -> billed
    const [cTenant] = await db
      .insert(containers)
      .values({
        email: testEmail,
        hostId: 1,
        containerId: `c-${crypto.randomUUID()}`,
        status: "running",
        startedAt: tenMinsAgo,
        runningAt: tenMinsAgo,
      })
      .returning();

    const tenantCrash = await closeOutContainerInDb(
      cTenant.id,
      "CONTAINER_DISAPPEARED",
      1,
    );
    expect(tenantCrash.billedAmountPaise).toBeGreaterThan(0);

    // Stale host (>90s) -> platform fault -> 0 billed
    await db
      .update(hostNodes)
      .set({ lastSeen: new Date(Date.now() - 180 * 1000) })
      .where(eq(hostNodes.id, 1));

    const [cPlatform] = await db
      .insert(containers)
      .values({
        email: testEmail,
        hostId: 1,
        containerId: `c-${crypto.randomUUID()}`,
        status: "running",
        startedAt: tenMinsAgo,
        runningAt: tenMinsAgo,
      })
      .returning();

    const platformCrash = await closeOutContainerInDb(
      cPlatform.id,
      "HOST_SHUTDOWN",
      1,
    );
    expect(platformCrash.billedAmountPaise).toBe(0);
  });

  it("5. launch blocked under 2500 paise and debt settles on webhook top-up (F17)", async () => {
    await db
      .update(users)
      .set({ creditsBalancePaise: 500, debtPaise: 1000 })
      .where(eq(users.email, testEmail));

    mockAuth.mockResolvedValue({ user: { email: testEmail } });
    const launchReq = new Request("http://localhost/api/containers/launch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ gpuName: "RTX 4090" }),
    });
    const launchRes = await launchRoutePost(launchReq);
    expect(launchRes.status).toBe(402);

    // Simulate top-up of 2500 paise against 1000 paise debt -> 0 debt, 1500+500 = 2000 balance
    process.env.RAZORPAY_WEBHOOK_SECRET =
      process.env.RAZORPAY_WEBHOOK_SECRET || "test_webhook_secret_1234567890";
    const orderId = `order_${crypto.randomUUID()}`;
    const paymentId = `pay_${crypto.randomUUID()}`;

    await db.insert(walletTransactions).values({
      email: testEmail,
      type: "pending",
      amountPaise: 2500,
      razorpayOrderId: orderId,
    });

    const payload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: paymentId,
            order_id: orderId,
            amount: 2500,
            currency: "INR",
            status: "captured",
          },
        },
      },
    });
    const sig = crypto
      .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(payload)
      .digest("hex");

    const webhookReq = new Request("http://localhost/api/payments/webhook", {
      method: "POST",
      headers: { "x-razorpay-signature": sig },
      body: payload,
    });
    const whRes = await webhookPost(webhookReq);
    expect(whRes.status).toBe(200);

    const [afterUser] = await db
      .select({
        creditsBalancePaise: users.creditsBalancePaise,
        debtPaise: users.debtPaise,
      })
      .from(users)
      .where(eq(users.email, testEmail));

    expect(afterUser.debtPaise).toBe(0);
    expect(afterUser.creditsBalancePaise).toBe(2000);
  });
});

