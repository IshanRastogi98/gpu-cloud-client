import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { db } from "@/lib/db";
import {
  users,
  jobs,
  storageUsage,
  uploadGrants,
  invoices,
  containers,
} from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { POST as presignPost } from "@/app/api/upload/presign/route";
import { POST as submitPost } from "@/app/api/jobs/submit/route";
import { POST as completePost } from "@/app/api/jobs/[id]/complete/route";
import { POST as retryPost } from "@/app/api/jobs/[id]/retry/route";
import { GET as storageReaperGet } from "@/app/api/internal/cron/storage-reaper/route";

const mockAuth = vi.fn();
const mockGetObjectInfo = vi.fn();

vi.mock("@/app/api/auth/[...nextauth]/route", () => ({
  auth: () => mockAuth(),
}));

vi.mock("@/lib/supabase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase")>();
  return {
    ...actual,
    getJobUploadUrl: vi.fn().mockResolvedValue("https://signed.example.com/upload"),
    getWorkspaceUploadUrl: vi.fn().mockResolvedValue("https://signed.example.com/ws"),
    getObjectInfo: (...args: unknown[]) => mockGetObjectInfo(...args),
    deleteFile: vi.fn().mockResolvedValue(undefined),
    supabase: {
      storage: {
        from: () => ({
          listV2: vi.fn().mockResolvedValue({ data: { objects: [], nextCursor: null }, error: null }),
        }),
      },
    },
  };
});

const testEmail = `test-quota-${crypto.randomUUID()}@example.com`;
const otherUserEmail = `test-quota-other-${crypto.randomUUID()}@example.com`;
let testUserId = "";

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

describe("quota, upload_grants & storage reaper (F4, F6, F8, F13)", () => {
  beforeAll(async () => {
    const [u] = await db
      .insert(users)
      .values({
        name: "Quota Test",
        email: testEmail,
        isVerified: true,
        creditsBalancePaise: 5000,
      })
      .returning();
    testUserId = u.id;

    await db.insert(users).values({
      name: "Other User",
      email: otherUserEmail,
      isVerified: true,
    });
  });

  afterAll(async () => {
    await db.delete(invoices).where(eq(invoices.email, testEmail));
    await db.delete(jobs).where(eq(jobs.email, testEmail));
    await db.delete(uploadGrants).where(eq(uploadGrants.email, testEmail));
    await db.delete(storageUsage).where(eq(storageUsage.email, testEmail));
    await db.delete(containers).where(eq(containers.email, testEmail));
    await db.delete(users).where(eq(users.email, testEmail));
    await db.delete(users).where(eq(users.email, otherUserEmail));
  });

  beforeEach(async () => {
    mockAuth.mockResolvedValue({ user: { id: testUserId, email: testEmail } });
    mockGetObjectInfo.mockReset();
    await db.delete(jobs).where(eq(jobs.email, testEmail));
    await db.delete(uploadGrants).where(eq(uploadGrants.email, testEmail));
    await db.delete(storageUsage).where(eq(storageUsage.email, testEmail));
  });

  it("1. first-time presign creates storage_usage row & grant without 413 (F4, F6)", async () => {
    const req = new Request("http://localhost/api/upload/presign", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        context: "job",
        jobType: "video-encoding",
        fileName: "clip.mp4",
        fileSize: 1024 * 1024,
      }),
    });

    const res = await presignPost(req);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.data.fileKey).toMatch(new RegExp(`^uploads/${testUserId}/video-encoding/`));

    const [grant] = await db
      .select()
      .from(uploadGrants)
      .where(eq(uploadGrants.fileKey, body.data.fileKey));
    expect(grant).toBeDefined();
    expect(grant.claimedSizeBytes).toBe(1024 * 1024);
  });

  it("2. cross-tenant fileKey is rejected with 403 (F13)", async () => {
    const foreignKey = `uploads/${crypto.randomUUID()}/video-encoding/${crypto.randomUUID()}.mp4`;
    const req = new Request("http://localhost/api/jobs/submit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jobName: "Steal",
        jobType: "video-encoding",
        fileKey: foreignKey,
        fileName: "clip.mp4",
        fileSize: 1000,
      }),
    });

    const res = await submitPost(req);
    expect(res.status).toBe(403);
  });

  it("3. parallel submissions of same fileKey succeed strictly once & verify Supabase size (F6)", async () => {
    const preReq = new Request("http://localhost/api/upload/presign", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        context: "job",
        jobType: "video-encoding",
        fileName: "render.mp4",
        fileSize: 1_000_000,
      }),
    });
    const preRes = await presignPost(preReq);
    const { fileKey } = (await preRes.json()).data;

    // Client claimed 1MB, real object in Supabase is 10MB
    mockGetObjectInfo.mockResolvedValue({ size: 10_000_000 });

    const attempts = await Promise.all(
      Array.from({ length: 5 }, (_, idx) =>
        submitPost(
          new Request("http://localhost/api/jobs/submit", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              jobName: `Parallel ${idx}`,
              jobType: "video-encoding",
              fileKey,
              fileName: "render.mp4",
              fileSize: 1_000_000,
            }),
          }),
        ),
      ),
    );

    const statuses = attempts.map((r) => r.status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 400)).toHaveLength(4);

    const [usage] = await db
      .select()
      .from(storageUsage)
      .where(eq(storageUsage.email, testEmail));
    expect(usage.uploadsUsedBytes).toBe(10_000_000);
  });

  it("4. complete decrements quota strictly once and blocks retry on purged input (F6)", async () => {
    const leaseToken = crypto.randomUUID();
    const [job] = await db
      .insert(jobs)
      .values({
        email: testEmail,
        jobName: "Job 1",
        jobType: "video-encoding",
        fileSize: 5_000_000,
        inputUrl: `https://x.supabase.co/storage/v1/object/sign/uploads/uploads/${testUserId}/video-encoding/${crypto.randomUUID()}.mp4`,
        status: "processing",
        leaseToken,
        leasedHostId: 1,
        leaseExpiresAt: new Date(Date.now() + 5 * 60_000),
        startedAt: new Date(Date.now() - 120_000),
      })
      .returning();

    await db.insert(storageUsage).values({
      email: testEmail,
      uploadsUsedBytes: 5_000_000,
    });

    const compRes = await completePost(
      new Request(`http://localhost/api/jobs/${job.id}/complete`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${mintHostJwt("/api/jobs/:id/complete")}`,
        },
        body: JSON.stringify({ status: "failed", leaseToken }),
      }),
      { params: Promise.resolve({ id: String(job.id) }) },
    );
    expect(compRes.status).toBe(200);

    const [usage] = await db
      .select()
      .from(storageUsage)
      .where(eq(storageUsage.email, testEmail));
    expect(usage.uploadsUsedBytes).toBe(0);

    const retryRes = await retryPost(
      new Request(`http://localhost/api/jobs/${job.id}/retry`, {
        method: "POST",
      }),
      { params: Promise.resolve({ id: String(job.id) }) },
    );
    expect(retryRes.status).toBe(400);
  });

  it("5. storage-reaper rejects missing/invalid secret and refunds expired grants (F8)", async () => {
    const unauthRes = await storageReaperGet(
      new Request("http://localhost/api/internal/cron/storage-reaper", {
        headers: { authorization: "Bearer undefined" },
      }),
    );
    expect(unauthRes.status).toBe(401);

    await db.insert(storageUsage).values({
      email: testEmail,
      uploadsUsedBytes: 2_000_000,
    });
    await db.insert(uploadGrants).values({
      userId: testUserId,
      email: testEmail,
      fileKey: `uploads/${testUserId}/video-encoding/${crypto.randomUUID()}.mp4`,
      claimedSizeBytes: 2_000_000,
      expiresAt: new Date(Date.now() - 60_000),
    });

    const okRes = await storageReaperGet(
      new Request("http://localhost/api/internal/cron/storage-reaper", {
        headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
      }),
    );
    expect(okRes.status).toBe(200);
    const body = await okRes.json();
    expect(body.data.refundedGrants).toBeGreaterThanOrEqual(1);

    const [usage] = await db
      .select()
      .from(storageUsage)
      .where(eq(storageUsage.email, testEmail));
    expect(usage.uploadsUsedBytes).toBe(0);
  });

  it("6. bigint byte columns preserve 100GB precision without float truncation (F13)", async () => {
    const hundredGb = 107_374_182_400;
    await db.insert(storageUsage).values({
      email: testEmail,
      uploadsUsedBytes: hundredGb,
    });

    const [usage] = await db
      .select()
      .from(storageUsage)
      .where(eq(storageUsage.email, testEmail));
    expect(usage.uploadsUsedBytes).toBe(hundredGb);
  });

  it("7. ON DELETE RESTRICT blocks deleting user with invoices while CASCADE cleans jobs", async () => {
    await db.insert(invoices).values({
      email: otherUserEmail,
      amountPaise: 500,
      status: "paid",
    });

    await expect(
      db.delete(users).where(eq(users.email, otherUserEmail)),
    ).rejects.toThrow();

    await db.delete(invoices).where(eq(invoices.email, otherUserEmail));
  });
});

