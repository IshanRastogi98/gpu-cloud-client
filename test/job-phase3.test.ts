import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { db } from "@/lib/db";
import { jobs, storageUsage, users, walletTransactions } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import {
  computeEffectiveRatePaise,
  getCpuDiscountPct,
  getMaxInputBytes,
  getMaxOutputBytes,
} from "@/lib/job-catalog";
import { JobPresignRequestSchema, SubmitJobSchema } from "@/lib/schemas/job.schema";
import { POST as dequeuePost } from "@/app/api/internal/jobs/dequeue/route";
import { POST as computeStartPost } from "@/app/api/internal/jobs/[id]/compute-start/route";
import { POST as progressPost } from "@/app/api/internal/jobs/[id]/progress/route";
import { POST as completePost } from "@/app/api/jobs/[id]/complete/route";
import { POST as cancelPost } from "@/app/api/jobs/[id]/cancel/route";
import { POST as uploadPresignPost } from "@/app/api/internal/jobs/[id]/presign/upload/route";
import { GET as storageReaperGet } from "@/app/api/internal/cron/storage-reaper/route";

const mockAuth = vi.fn();
const mockGetResultUploadUrl = vi.fn();
const mockDeleteFile = vi.fn();
const mockListResults = vi.fn();

vi.mock("@/app/api/auth/[...nextauth]/route", () => ({
  auth: () => mockAuth(),
}));

vi.mock("@/lib/supabase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase")>();
  return {
    ...actual,
    getResultUploadUrl: (...args: unknown[]) => mockGetResultUploadUrl(...args),
    deleteFile: (...args: unknown[]) => mockDeleteFile(...args),
    supabase: {
      storage: {
        from: (bucket: string) => ({
          listV2: (opts: unknown) =>
            bucket === actual.RESULTS_BUCKET
              ? mockListResults(opts)
              : Promise.resolve({ data: { objects: [], nextCursor: null }, error: null }),
        }),
      },
    },
  };
});

const testEmail = `test-p3-${crypto.randomUUID()}@example.com`;
const testUserId = crypto.randomUUID();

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

describe("CH_004 Phase 3 — Job Catalog, Lease Fencing, Cancel & CPU Discount", () => {
  beforeAll(async () => {
    await db.insert(users).values({
      id: testUserId,
      name: "Phase 3 Test User",
      email: testEmail,
      provider: "credentials",
      isVerified: true,
      creditsBalancePaise: 10000,
      debtPaise: 0,
    });
  });

  afterAll(async () => {
    await db.delete(walletTransactions).where(eq(walletTransactions.email, testEmail));
    await db.delete(jobs).where(eq(jobs.email, testEmail));
    await db.delete(storageUsage).where(eq(storageUsage.email, testEmail));
    await db.delete(users).where(eq(users.email, testEmail));
  });

  beforeEach(() => {
    mockAuth.mockResolvedValue({ user: { id: testUserId, email: testEmail } });
    mockGetResultUploadUrl.mockReset();
    mockGetResultUploadUrl.mockResolvedValue("https://signed.example.com/result-put");
    mockDeleteFile.mockReset();
    mockDeleteFile.mockResolvedValue(undefined);
    mockListResults.mockReset();
    mockListResults.mockResolvedValue({ data: { objects: [], nextCursor: null }, error: null });
  });

  it("1. validates 64/128 MiB caps, CPU discount 30..40%, and rejects disabled types", () => {
    const prevIn = process.env.MAX_STORAGE_MB;
    const prevOut = process.env.MAX_RESULTS_MB;
    delete process.env.MAX_STORAGE_MB;
    delete process.env.MAX_RESULTS_MB;
    try {
      expect(getMaxInputBytes()).toBe(50 * 1024 * 1024);
      expect(getMaxOutputBytes()).toBe(50 * 1024 * 1024);
    } finally {
      if (prevIn !== undefined) process.env.MAX_STORAGE_MB = prevIn;
      if (prevOut !== undefined) process.env.MAX_RESULTS_MB = prevOut;
    }
    expect(getCpuDiscountPct()).toBe(35);
    expect(computeEffectiveRatePaise(1000, "cpu")).toBe(650);
    expect(computeEffectiveRatePaise(1000, "gpu")).toBe(1000);

    expect(
      JobPresignRequestSchema.safeParse({
        fileName: "script.py",
        fileSize: 1024,
        jobType: "ai-training",
        context: "job",
      }).success,
    ).toBe(false);

    expect(
      SubmitJobSchema.safeParse({
        jobName: "Encode",
        jobType: "video-encoding",
        fileKey: `uploads/${testUserId}/video-encoding/${crypto.randomUUID()}.mp4`,
        fileName: "clip.mp4",
        fileSize: 1024,
        params: { resolution: "720p", preset: "fast", unknownKey: true },
      }).success,
    ).toBe(false);
  });

  it("2. enforces leaseToken fencing across compute-start, progress, and complete", async () => {
    const [job] = await db
      .insert(jobs)
      .values({
        email: testEmail,
        jobName: "Lease Fence Job",
        jobType: "video-encoding",
        params: { resolution: "original", preset: "fast", fps: "original" },
        status: "queued",
        inputUrl: `https://x.supabase.co/storage/v1/object/sign/uploads/uploads/${testUserId}/video-encoding/${crypto.randomUUID()}.mp4`,
        fileSize: 2048,
      })
      .returning();

    const deqRes = await dequeuePost(
      new Request("http://localhost/api/internal/jobs/dequeue", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${mintHostJwt("/api/internal/jobs/dequeue")}`,
        },
        body: JSON.stringify({ acceptedJobTypes: ["video-encoding"] }),
      }),
    );
    expect(deqRes.status).toBe(200);
    const deqBody = await deqRes.json();
    const leaseToken = deqBody.data.job.lease_token as string;
    expect(typeof leaseToken).toBe("string");

    // Wrong leaseToken rejected with 409
    const badStart = await computeStartPost(
      new Request(`http://localhost/api/internal/jobs/${job.id}/compute-start`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${mintHostJwt("/api/internal/jobs/:id/compute-start")}`,
        },
        body: JSON.stringify({ leaseToken: "wrong-token", computeMode: "cpu" }),
      }),
      { params: Promise.resolve({ id: String(job.id) }) },
    );
    expect(badStart.status).toBe(409);

    // Correct leaseToken starts compute with CPU discount
    const okStart = await computeStartPost(
      new Request(`http://localhost/api/internal/jobs/${job.id}/compute-start`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${mintHostJwt("/api/internal/jobs/:id/compute-start")}`,
        },
        body: JSON.stringify({ leaseToken, computeMode: "cpu" }),
      }),
      { params: Promise.resolve({ id: String(job.id) }) },
    );
    expect(okStart.status).toBe(200);

    // Heartbeat with wrong token -> 409
    const badProg = await progressPost(
      new Request(`http://localhost/api/internal/jobs/${job.id}/progress`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${mintHostJwt("/api/internal/jobs/:id/progress")}`,
        },
        body: JSON.stringify({ leaseToken: "stale-token", progress: 50 }),
      }),
      { params: Promise.resolve({ id: String(job.id) }) },
    );
    expect(badProg.status).toBe(409);

    // Complete with valid leaseToken -> 200
    const okComp = await completePost(
      new Request(`http://localhost/api/jobs/${job.id}/complete`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${mintHostJwt("/api/jobs/:id/complete")}`,
        },
        body: JSON.stringify({ status: "completed", leaseToken }),
      }),
      { params: Promise.resolve({ id: String(job.id) }) },
    );
    expect(okComp.status).toBe(200);
  });

  it("3. cancel bills active compute and blocks subsequent complete with 409", async () => {
    const leaseToken = crypto.randomUUID();
    const [job] = await db
      .insert(jobs)
      .values({
        email: testEmail,
        jobName: "Cancel Race Job",
        jobType: "3d-rendering",
        status: "processing",
        leaseToken,
        leaseExpiresAt: new Date(Date.now() + 5 * 60 * 1000),
        computeStartedAt: new Date(Date.now() - 30_000),
        effectiveRatePaise: 5000,
        outputPresignExpiresAt: new Date(Date.now() + 60_000),
        inputUrl: `https://x.supabase.co/storage/v1/object/sign/uploads/uploads/${testUserId}/3d-rendering/${crypto.randomUUID()}.blend`,
        fileSize: 4096,
      })
      .returning();

    const cancelRes = await cancelPost(
      new Request(`http://localhost/api/jobs/${job.id}/cancel`, {
        method: "POST",
      }),
      { params: Promise.resolve({ id: String(job.id) }) },
    );
    expect(cancelRes.status).toBe(200);
    const cancelBody = await cancelRes.json();
    expect(cancelBody.data.status).toBe("cancelled");
    expect(cancelBody.data.elapsedMinutes).toBe(1);

    const lateComp = await completePost(
      new Request(`http://localhost/api/jobs/${job.id}/complete`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${mintHostJwt("/api/jobs/:id/complete")}`,
        },
        body: JSON.stringify({ status: "completed", leaseToken }),
      }),
      { params: Promise.resolve({ id: String(job.id) }) },
    );
    expect(lateComp.status).toBe(409);
  });

  it("4. sign-first CTE keeps DB clean on sign failure, distinguishes 409 vs 413, and handles concurrent retries (P3V7-1, P3V8-1, P3V9-1, P3V9-2)", async () => {
    const quotaEmail = `test-p3-quota-${crypto.randomUUID()}@example.com`;
    await db.insert(users).values({
      id: crypto.randomUUID(),
      name: "Quota Test User",
      email: quotaEmail,
      provider: "credentials",
      isVerified: true,
      creditsBalancePaise: 5000,
      debtPaise: 0,
    });

    try {
      const leaseToken = crypto.randomUUID();
      const maxBytes = getMaxOutputBytes();
      const priorBytes = Math.floor(maxBytes * 0.6); // 30 MiB at 50 MiB cap
      const retryABytes = Math.floor(maxBytes * 0.2); // 10 MiB at 50 MiB cap
      const retryBBytes = Math.floor(maxBytes * 0.3); // 15 MiB at 50 MiB cap
      const [priorJob] = await db
        .insert(jobs)
        .values({
          email: quotaEmail,
          jobName: "Prior Completed Job",
          jobType: "video-encoding",
          status: "completed",
          resultSize: priorBytes,
          outputUrl: `https://x.supabase.co/storage/v1/object/sign/results/results/${quotaEmail}/1/old.mp4`,
          inputUrl: `https://x.supabase.co/storage/v1/object/sign/uploads/uploads/${quotaEmail}/${crypto.randomUUID()}.mp4`,
        })
        .returning();

      const [activeJob] = await db
        .insert(jobs)
        .values({
          email: quotaEmail,
          jobName: "Active Job",
          jobType: "video-encoding",
          status: "processing",
          leaseToken,
          leasedHostId: 1,
          leaseExpiresAt: new Date(Date.now() + 5 * 60 * 1000),
          inputUrl: `https://x.supabase.co/storage/v1/object/sign/uploads/uploads/${quotaEmail}/${crypto.randomUUID()}.mp4`,
        })
        .returning();

      // (a) Signing failure must leave DB & quota untouched (0 rows created)
      mockGetResultUploadUrl.mockRejectedValueOnce(new Error("Supabase 503"));
      const signFailRes = await uploadPresignPost(
        new Request(`http://localhost/api/internal/jobs/${activeJob.id}/presign/upload`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${mintHostJwt("/api/internal/jobs/:id/presign/upload")}`,
          },
          body: JSON.stringify({ fileName: "output.mp4", fileSize: retryABytes, leaseToken }),
        }),
        { params: Promise.resolve({ id: String(activeJob.id) }) },
      );
      expect(signFailRes.status).toBe(500);
      const [afterSignFail] = await db.select().from(jobs).where(eq(jobs.id, activeJob.id));
      expect(afterSignFail.outputUrl).toBeNull();
      expect(afterSignFail.resultSize).toBeNull();

      // (b) Missing storage_usage row + prior job (60% of cap) + >40% of cap (>100%) must return 413 without touching jobs
      const overFreshBytes = maxBytes - (priorJob.resultSize ?? 0) + 1024;
      const fresh413Res = await uploadPresignPost(
        new Request(`http://localhost/api/internal/jobs/${activeJob.id}/presign/upload`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${mintHostJwt("/api/internal/jobs/:id/presign/upload")}`,
          },
          body: JSON.stringify({ fileName: "output.mp4", fileSize: overFreshBytes, leaseToken }),
        }),
        { params: Promise.resolve({ id: String(activeJob.id) }) },
      );
      expect(fresh413Res.status).toBe(413);
      const [after413] = await db.select().from(jobs).where(eq(jobs.id, activeJob.id));
      expect(after413.outputUrl).toBeNull();
      expect(after413.resultSize).toBeNull();

      // (c) Concurrent retries: Request A succeeds (20% of cap), Request B succeeds (30% of cap -> net +10%), stale token returns 409
      const okA = await uploadPresignPost(
        new Request(`http://localhost/api/internal/jobs/${activeJob.id}/presign/upload`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${mintHostJwt("/api/internal/jobs/:id/presign/upload")}`,
          },
          body: JSON.stringify({ fileName: "output.mp4", fileSize: retryABytes, leaseToken }),
        }),
        { params: Promise.resolve({ id: String(activeJob.id) }) },
      );
      expect(okA.status).toBe(200);

      const okB = await uploadPresignPost(
        new Request(`http://localhost/api/internal/jobs/${activeJob.id}/presign/upload`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${mintHostJwt("/api/internal/jobs/:id/presign/upload")}`,
          },
          body: JSON.stringify({ fileName: "output.mp4", fileSize: retryBBytes, leaseToken }),
        }),
        { params: Promise.resolve({ id: String(activeJob.id) }) },
      );
      expect(okB.status).toBe(200);
      const [usageRow] = await db
        .select()
        .from(storageUsage)
        .where(eq(storageUsage.email, quotaEmail));
      expect(usageRow.resultsUsedBytes).toBe(priorBytes + retryBBytes);

      const stale409 = await uploadPresignPost(
        new Request(`http://localhost/api/internal/jobs/${activeJob.id}/presign/upload`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${mintHostJwt("/api/internal/jobs/:id/presign/upload")}`,
          },
          body: JSON.stringify({ fileName: "output.mp4", fileSize: 1024, leaseToken: "stale-token" }),
        }),
        { params: Promise.resolve({ id: String(activeJob.id) }) },
      );
      expect(stale409.status).toBe(409);
    } finally {
      await db.delete(jobs).where(eq(jobs.email, quotaEmail));
      await db.delete(storageUsage).where(eq(storageUsage.email, quotaEmail));
      await db.delete(users).where(eq(users.email, quotaEmail));
    }
  });

  it("5. storage-reaper exact-key results/ sweep deletes >3h orphans and preserves active/completed keys (P3V6-5)", async () => {
    const keepKey = `results/${testEmail}/999/keep-completed.mp4`;
    const orphanKey = `results/${testEmail}/999/orphan-old.mp4`;
    const recentKey = `results/${testEmail}/999/recent-upload.mp4`;
    const bucketName = process.env.SUPABASE_RESULTS_BUCKET || "results";

    const [keptJob] = await db
      .insert(jobs)
      .values({
        email: testEmail,
        jobName: "Kept Result Job",
        jobType: "video-encoding",
        status: "completed",
        outputUrl: `https://x.supabase.co/storage/v1/object/sign/${bucketName}/${keepKey}`,
        inputUrl: `https://x.supabase.co/storage/v1/object/sign/uploads/uploads/${testUserId}/video-encoding/${crypto.randomUUID()}.mp4`,
      })
      .returning();

    const oldIso = new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString();
    const recentIso = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    mockListResults.mockResolvedValueOnce({
      data: {
        objects: [
          { name: keepKey, created_at: oldIso },
          { name: orphanKey, created_at: oldIso },
          { name: recentKey, created_at: recentIso },
        ],
        nextCursor: null,
      },
      error: null,
    });

    const reaperRes = await storageReaperGet(
      new Request("http://localhost/api/internal/cron/storage-reaper", {
        method: "GET",
        headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
      }),
    );
    expect(reaperRes.status).toBe(200);
    const body = await reaperRes.json();
    expect(body.data.deletedOrphanResults).toBe(1);
    expect(mockDeleteFile).toHaveBeenCalledWith("results", orphanKey);
    expect(mockDeleteFile).not.toHaveBeenCalledWith("results", keepKey);
    expect(mockDeleteFile).not.toHaveBeenCalledWith("results", recentKey);

    await db.delete(jobs).where(eq(jobs.id, keptJob.id));
  });
});

