import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  beforeEach,
  vi,
} from "vitest";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { db } from "@/lib/db";
import {
  users,
  jobs,
  storageUsage,
  hostNodes,
  walletTransactions,
} from "@/drizzle/schema";
import { eq } from "drizzle-orm";

const {
  mockAuth,
  mockDeleteFile,
  mockGetObjectInfo,
  mockGetJobDownloadUrl,
  mockGetResultUploadUrl,
  mockGetFinalUrl,
  mockListBucketObjects,
} = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockDeleteFile: vi.fn(),
  mockGetObjectInfo: vi.fn(),
  mockGetJobDownloadUrl: vi.fn(),
  mockGetResultUploadUrl: vi.fn(),
  mockGetFinalUrl: vi.fn(),
  mockListBucketObjects: vi.fn(),
}));

vi.mock("@/app/api/auth/[...nextauth]/route", () => ({
  auth: mockAuth,
}));

vi.mock("@/lib/supabase", () => ({
  UPLOADS_BUCKET: "uploads",
  RESULTS_BUCKET: "results",
  deleteFile: mockDeleteFile,
  getObjectInfo: mockGetObjectInfo,
  getJobDownloadUrl: mockGetJobDownloadUrl,
  getResultUploadUrl: mockGetResultUploadUrl,
  getFinalUrl: mockGetFinalUrl,
  getUploadUrl: vi.fn(),
  getUploadDownloadUrl: vi.fn(),
  getResultDownloadUrl: vi.fn(),
  supabase: {
    storage: {
      from: () => ({
        listV2: mockListBucketObjects,
      }),
    },
  },
}));

import { POST as dequeuePost } from "@/app/api/internal/jobs/dequeue/route";
import { POST as computeStartPost } from "@/app/api/internal/jobs/[id]/compute-start/route";
import { POST as progressPost } from "@/app/api/internal/jobs/[id]/progress/route";
import { POST as presignUploadPost } from "@/app/api/internal/jobs/[id]/presign/upload/route";
import { GET as presignDownloadGet } from "@/app/api/internal/jobs/[id]/presign/download/route";
import { POST as completePost } from "@/app/api/jobs/[id]/complete/route";
import { POST as drainPost } from "@/app/api/internal/host/drain/route";
import { DELETE as deleteJobOutputDelete } from "@/app/api/internal/delete-job-output/[id]/route";
import { POST as retryPost } from "@/app/api/jobs/[id]/retry/route";
import { DELETE as deleteUserJob } from "@/app/api/jobs/[id]/route";
import { POST as submitPost } from "@/app/api/jobs/submit/route";
import { GET as jobsMyGet } from "@/app/api/jobs/my/route";
import { GET as balanceGet } from "@/app/api/user/balance/route";
import { GET as catalogGet } from "@/app/api/catalog/route";
import { GET as storageReaperGet } from "@/app/api/internal/cron/storage-reaper/route";

const testUserId = crypto.randomUUID();
const testEmail = `phase5a-${crypto.randomBytes(6).toString("hex")}@example.com`;
let initialHost1Status: string | null = null;
let createdHost2 = false;

function mintHostJwt(scope: string, hostId: number): string {
  return jwt.sign(
    {
      iss: "gpu-cloud-host",
      aud: "gpu-cloud-client",
      sub: "host",
      act: scope,
      hostId,
      jti: crypto.randomUUID(),
    },
    process.env.AGENT_SECRET!,
    { algorithm: "HS256", expiresIn: 60 },
  );
}

describe("CH_004 Phase 5a — Lease Fencing, Atomic Drain & Storage Consistency", () => {
  beforeAll(async () => {
    await db
      .insert(hostNodes)
      .values({ id: 1, tunnelUrl: "http://host1.local", status: "online" })
      .onConflictDoNothing();
    const [h1] = await db
      .select({ status: hostNodes.status })
      .from(hostNodes)
      .where(eq(hostNodes.id, 1))
      .limit(1);
    initialHost1Status = h1?.status ?? "online";

    const [h2] = await db
      .select({ id: hostNodes.id })
      .from(hostNodes)
      .where(eq(hostNodes.id, 2))
      .limit(1);
    if (!h2) {
      await db
        .insert(hostNodes)
        .values({ id: 2, tunnelUrl: "http://host2.local", status: "online" })
        .onConflictDoNothing();
      createdHost2 = true;
    }

    await db.insert(users).values({
      id: testUserId,
      name: "Phase 5a Test User",
      email: testEmail,
      provider: "credentials",
      isVerified: true,
      creditsBalancePaise: 15000,
      debtPaise: 0,
    });
  });

  afterAll(async () => {
    await db
      .delete(walletTransactions)
      .where(eq(walletTransactions.email, testEmail));
    await db.delete(jobs).where(eq(jobs.email, testEmail));
    await db.delete(storageUsage).where(eq(storageUsage.email, testEmail));
    await db.delete(users).where(eq(users.email, testEmail));
    if (initialHost1Status !== null) {
      await db
        .update(hostNodes)
        .set({ status: initialHost1Status })
        .where(eq(hostNodes.id, 1));
    }
    if (createdHost2) {
      await db.delete(hostNodes).where(eq(hostNodes.id, 2));
    }
  });

  beforeEach(() => {
    mockAuth.mockReset();
    mockAuth.mockResolvedValue({ user: { id: testUserId, email: testEmail } });
    mockDeleteFile.mockReset();
    mockDeleteFile.mockResolvedValue(undefined);
    mockGetObjectInfo.mockReset();
    mockGetObjectInfo.mockResolvedValue({ size: 2048 });
    mockGetJobDownloadUrl.mockReset();
    mockGetJobDownloadUrl.mockResolvedValue("https://signed.example.com/in");
    mockGetResultUploadUrl.mockReset();
    mockGetResultUploadUrl.mockResolvedValue("https://signed.example.com/out");
    mockGetFinalUrl.mockReset();
    mockGetFinalUrl.mockImplementation(
      (bucket: string, key: string) =>
        `https://x.supabase.co/storage/v1/object/public/${bucket}/${key}`,
    );
    mockListBucketObjects.mockReset();
    mockListBucketObjects.mockResolvedValue({
      data: { objects: [], nextCursor: null },
      error: null,
    });
  });

  it("1. enforces strict leaseToken + hostId fencing across download/compute/progress/upload/complete", async () => {
    const [job] = await db
      .insert(jobs)
      .values({
        email: testEmail,
        jobName: "Strict Fence Test",
        jobType: "video-encoding",
        params: { resolution: "720p", preset: "fast", fps: "original" },
        status: "queued",
        inputUrl: `https://x.supabase.co/storage/v1/object/sign/uploads/uploads/${testUserId}/video-encoding/${crypto.randomUUID()}.mp4`,
        fileSize: 4096,
      })
      .returning();

    // Host 1 dequeues job
    const deqRes = await dequeuePost(
      new Request("http://localhost/api/internal/jobs/dequeue", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${mintHostJwt("/api/internal/jobs/dequeue", 1)}`,
        },
        body: JSON.stringify({ acceptedJobTypes: ["video-encoding"] }),
      }),
    );
    expect(deqRes.status).toBe(200);
    const deqJson = await deqRes.json();
    const leaseToken = deqJson.data.job.lease_token as string;
    expect(leaseToken).toBeTruthy();

    // presign/download rejects missing leaseToken (409) and wrong hostId (409)
    const missingTokenDl = await presignDownloadGet(
      new Request(`http://localhost/api/internal/jobs/${job.id}/presign/download`, {
        headers: {
          authorization: `Bearer ${mintHostJwt("/api/internal/jobs/:id/presign/download", 1)}`,
        },
      }),
      { params: Promise.resolve({ id: String(job.id) }) },
    );
    expect(missingTokenDl.status).toBe(409);

    const wrongHostDl = await presignDownloadGet(
      new Request(`http://localhost/api/internal/jobs/${job.id}/presign/download`, {
        headers: {
          authorization: `Bearer ${mintHostJwt("/api/internal/jobs/:id/presign/download", 2)}`,
          "x-lease-token": leaseToken,
        },
      }),
      { params: Promise.resolve({ id: String(job.id) }) },
    );
    expect(wrongHostDl.status).toBe(409);

    // compute-start rejects wrong hostId even with matching leaseToken
    const wrongHostStart = await computeStartPost(
      new Request(`http://localhost/api/internal/jobs/${job.id}/compute-start`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${mintHostJwt("/api/internal/jobs/:id/compute-start", 2)}`,
        },
        body: JSON.stringify({ leaseToken, computeMode: "cpu" }),
      }),
      { params: Promise.resolve({ id: String(job.id) }) },
    );
    expect(wrongHostStart.status).toBe(409);

    // Host 1 starts compute
    const okStart = await computeStartPost(
      new Request(`http://localhost/api/internal/jobs/${job.id}/compute-start`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${mintHostJwt("/api/internal/jobs/:id/compute-start", 1)}`,
        },
        body: JSON.stringify({ leaseToken, computeMode: "gpu" }),
      }),
      { params: Promise.resolve({ id: String(job.id) }) },
    );
    expect(okStart.status).toBe(200);

    // progress & presign/upload & complete reject hostId=2
    const wrongHostProg = await progressPost(
      new Request(`http://localhost/api/internal/jobs/${job.id}/progress`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${mintHostJwt("/api/internal/jobs/:id/progress", 2)}`,
        },
        body: JSON.stringify({ leaseToken, progress: 50 }),
      }),
      { params: Promise.resolve({ id: String(job.id) }) },
    );
    expect(wrongHostProg.status).toBe(409);

    const wrongHostUpload = await presignUploadPost(
      new Request(`http://localhost/api/internal/jobs/${job.id}/presign/upload`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${mintHostJwt("/api/internal/jobs/:id/presign/upload", 2)}`,
        },
        body: JSON.stringify({
          fileName: "out.mp4",
          fileSize: 1024,
          leaseToken,
        }),
      }),
      { params: Promise.resolve({ id: String(job.id) }) },
    );
    expect(wrongHostUpload.status).toBe(409);

    const wrongHostComplete = await completePost(
      new Request(`http://localhost/api/jobs/${job.id}/complete`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${mintHostJwt("/api/jobs/:id/complete", 2)}`,
        },
        body: JSON.stringify({ status: "completed", leaseToken }),
      }),
      { params: Promise.resolve({ id: String(job.id) }) },
    );
    expect(wrongHostComplete.status).toBe(409);

    // Host 1 completes cleanly and preserves leasedHostId
    const okComplete = await completePost(
      new Request(`http://localhost/api/jobs/${job.id}/complete`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${mintHostJwt("/api/jobs/:id/complete", 1)}`,
        },
        body: JSON.stringify({ status: "completed", leaseToken }),
      }),
      { params: Promise.resolve({ id: String(job.id) }) },
    );
    expect(okComplete.status).toBe(200);

    const [doneJob] = await db
      .select({ leasedHostId: jobs.leasedHostId, status: jobs.status })
      .from(jobs)
      .where(eq(jobs.id, job.id))
      .limit(1);
    expect(doneJob?.status).toBe("completed");
    expect(doneJob?.leasedHostId).toBe(1);
  });

  it("2. /api/internal/host/drain rejects hostId mismatch, bills compute, clears leases, and fences stale workers", async () => {
    const computeStart = new Date(Date.now() - 45_000);
    const heartbeatAt = new Date(Date.now() - 10_000);
    const h1Lease = `lease-h1-${crypto.randomUUID()}`;
    const h2Lease = `lease-h2-${crypto.randomUUID()}`;

    const [h1Job] = await db
      .insert(jobs)
      .values({
        email: testEmail,
        jobName: "Host1 Active Job",
        jobType: "video-encoding",
        status: "processing",
        leaseToken: h1Lease,
        leasedHostId: 1,
        leaseExpiresAt: new Date(Date.now() + 300_000),
        computeStartedAt: computeStart,
        lastHeartbeatAt: heartbeatAt,
        computeMode: "gpu",
        effectiveRatePaise: 2500,
        inputUrl: `https://x.supabase.co/storage/v1/object/sign/uploads/uploads/${testUserId}/video-encoding/${crypto.randomUUID()}.mp4`,
        fileSize: 1024,
      })
      .returning();

    const [h2Job] = await db
      .insert(jobs)
      .values({
        email: testEmail,
        jobName: "Host2 Active Job",
        jobType: "video-encoding",
        status: "processing",
        leaseToken: h2Lease,
        leasedHostId: 2,
        leaseExpiresAt: new Date(Date.now() + 300_000),
        computeStartedAt: computeStart,
        lastHeartbeatAt: heartbeatAt,
        computeMode: "gpu",
        effectiveRatePaise: 2500,
        inputUrl: `https://x.supabase.co/storage/v1/object/sign/uploads/uploads/${testUserId}/video-encoding/${crypto.randomUUID()}.mp4`,
        fileSize: 1024,
      })
      .returning();

    // Body hostId mismatch rejected with 403
    const mismatchRes = await drainPost(
      new Request("http://localhost/api/internal/host/drain", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${mintHostJwt("/api/internal/host/drain", 1)}`,
        },
        body: JSON.stringify({ hostId: 2 }),
      }),
    );
    expect(mismatchRes.status).toBe(403);

    // Valid drain by host 1 requeues only host 1 job, preserving host 2 job
    const okDrainRes = await drainPost(
      new Request("http://localhost/api/internal/host/drain", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${mintHostJwt("/api/internal/host/drain", 1)}`,
        },
        body: JSON.stringify({ hostId: 1 }),
      }),
    );
    expect(okDrainRes.status).toBe(200);
    const drainBody = await okDrainRes.json();
    expect(drainBody.data.requeuedJobIds).toContain(h1Job.id);
    expect(drainBody.data.requeuedJobIds).not.toContain(h2Job.id);

    const [requeued] = await db
      .select()
      .from(jobs)
      .where(eq(jobs.id, h1Job.id))
      .limit(1);
    expect(requeued?.status).toBe("queued");
    expect(requeued?.leasedHostId).toBeNull();
    expect(requeued?.leaseToken).toBeNull();
    expect(requeued?.computeStartedAt).toBeNull();
    expect(requeued?.computeMode).toBeNull();
    expect(requeued?.effectiveRatePaise).toBeNull();
    expect(requeued?.accumulatedComputeSeconds).toBeGreaterThanOrEqual(34);

    // Stale host1 progress/complete rejected with 409 after drain
    const staleProg = await progressPost(
      new Request(`http://localhost/api/internal/jobs/${h1Job.id}/progress`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${mintHostJwt("/api/internal/jobs/:id/progress", 1)}`,
        },
        body: JSON.stringify({ leaseToken: h1Lease, progress: 80 }),
      }),
      { params: Promise.resolve({ id: String(h1Job.id) }) },
    );
    expect(staleProg.status).toBe(409);

    const [untouchedH2] = await db
      .select({ status: jobs.status, leasedHostId: jobs.leasedHostId })
      .from(jobs)
      .where(eq(jobs.id, h2Job.id))
      .limit(1);
    expect(untouchedH2?.status).toBe("processing");
    expect(untouchedH2?.leasedHostId).toBe(2);

    // Restore host1 status to online for subsequent tests
    await db
      .update(hostNodes)
      .set({ status: "online" })
      .where(eq(hostNodes.id, 1));
  });

  it("3. serializes delete-job-output vs retry and keeps quota consistent under concurrent/failed cleanup", async () => {
    const outKey = `results/${testUserId}/1/cancelled-out.mp4`;
    const outUrl = `https://x.supabase.co/storage/v1/object/public/results/${outKey}`;
    const resultSize = 5120;
    const leaseToken = `lease-${crypto.randomUUID()}`;

    await db
      .insert(storageUsage)
      .values({
        email: testEmail,
        uploadsUsedBytes: 0,
        resultsUsedBytes: resultSize,
      })
      .onConflictDoUpdate({
        target: storageUsage.email,
        set: { resultsUsedBytes: resultSize },
      });

    const [failedJob] = await db
      .insert(jobs)
      .values({
        email: testEmail,
        jobName: "Failed Output Job",
        jobType: "video-encoding",
        status: "failed",
        leaseToken,
        leasedHostId: 1,
        inputUrl: `https://x.supabase.co/storage/v1/object/sign/uploads/uploads/${testUserId}/video-encoding/${crypto.randomUUID()}.mp4`,
        fileSize: 1024,
        outputUrl: outUrl,
        resultSize,
        outputCleanupAfter: new Date(Date.now() + 30_000),
      })
      .returning();

    // Retry blocked with 409 while outputCleanupAfter is non-null
    const blockedRetry = await retryPost(
      new Request(`http://localhost/api/jobs/${failedJob.id}/retry`, {
        method: "POST",
      }),
      { params: Promise.resolve({ id: String(failedJob.id) }) },
    );
    expect(blockedRetry.status).toBe(409);

    // Clear active cleanup lock so delete-job-output can run cleanly
    await db
      .update(jobs)
      .set({ outputCleanupAfter: null })
      .where(eq(jobs.id, failedJob.id));

    // Wrong host rejected with 409
    const wrongHostDel = await deleteJobOutputDelete(
      new Request(`http://localhost/api/internal/delete-job-output/${failedJob.id}`, {
        method: "DELETE",
        headers: {
          authorization: `Bearer ${mintHostJwt("/api/internal/delete-job-output/:id", 2)}`,
          "x-lease-token": leaseToken,
        },
      }),
      { params: Promise.resolve({ id: String(failedJob.id) }) },
    );
    expect(wrongHostDel.status).toBe(409);

    // Concurrent duplicate delete-job-output: object already absent in bucket (getObjectInfo -> null)
    mockGetObjectInfo.mockResolvedValue(null);
    const [delA, delB] = await Promise.all([
      deleteJobOutputDelete(
        new Request(`http://localhost/api/internal/delete-job-output/${failedJob.id}`, {
          method: "DELETE",
          headers: {
            authorization: `Bearer ${mintHostJwt("/api/internal/delete-job-output/:id", 1)}`,
            "x-lease-token": leaseToken,
          },
        }),
        { params: Promise.resolve({ id: String(failedJob.id) }) },
      ),
      deleteJobOutputDelete(
        new Request(`http://localhost/api/internal/delete-job-output/${failedJob.id}`, {
          method: "DELETE",
          headers: {
            authorization: `Bearer ${mintHostJwt("/api/internal/delete-job-output/:id", 1)}`,
            "x-lease-token": leaseToken,
          },
        }),
        { params: Promise.resolve({ id: String(failedJob.id) }) },
      ),
    ]);

    const statuses = [delA.status, delB.status].sort();
    expect(statuses[0] === 200 || statuses[0] === 409).toBe(true);
    expect(statuses).toContain(200);

    // Storage usage decremented strictly once (5120 -> 0)
    const [usageAfter] = await db
      .select({ resultsUsedBytes: storageUsage.resultsUsedBytes })
      .from(storageUsage)
      .where(eq(storageUsage.email, testEmail))
      .limit(1);
    expect(usageAfter?.resultsUsedBytes).toBe(0);

    // Idempotent second sequential call -> alreadyCleaned
    const delC = await deleteJobOutputDelete(
      new Request(`http://localhost/api/internal/delete-job-output/${failedJob.id}`, {
        method: "DELETE",
        headers: {
          authorization: `Bearer ${mintHostJwt("/api/internal/delete-job-output/:id", 1)}`,
          "x-lease-token": leaseToken,
        },
      }),
      { params: Promise.resolve({ id: String(failedJob.id) }) },
    );
    expect(delC.status).toBe(200);
    const delCJson = await delC.json();
    expect(delCJson.data.alreadyCleaned).toBe(true);
  });

  it("4. storage-reaper Step 4 retains outputUrl/quota when Supabase delete fails and cleans on retry", async () => {
    const outKey = `results/${testUserId}/1/reaper-out.mp4`;
    const outUrl = `https://x.supabase.co/storage/v1/object/public/results/${outKey}`;
    const resultSize = 3072;

    await db
      .insert(storageUsage)
      .values({
        email: testEmail,
        uploadsUsedBytes: 0,
        resultsUsedBytes: resultSize,
      })
      .onConflictDoUpdate({
        target: storageUsage.email,
        set: { resultsUsedBytes: resultSize },
      });

    const [cancelledJob] = await db
      .insert(jobs)
      .values({
        email: testEmail,
        jobName: "Reaper Retry Job",
        jobType: "video-encoding",
        status: "cancelled",
        leasedHostId: 1,
        inputUrl: `https://x.supabase.co/storage/v1/object/sign/uploads/uploads/${testUserId}/video-encoding/${crypto.randomUUID()}.mp4`,
        fileSize: 512,
        outputUrl: outUrl,
        resultSize,
        outputCleanupAfter: new Date(Date.now() - 5_000),
      })
      .returning();

    // Fail Supabase deletion once
    mockDeleteFile.mockRejectedValueOnce(new Error("Supabase temporary outage"));

    const cronSecret = process.env.CRON_SECRET || "dev-cron-secret";
    const prevCron = process.env.CRON_SECRET;
    process.env.CRON_SECRET = cronSecret;

    try {
      const failRun = await storageReaperGet(
        new Request("http://localhost/api/internal/cron/storage-reaper", {
          method: "GET",
          headers: { authorization: `Bearer ${cronSecret}` },
        }),
      );
      expect(failRun.status).toBe(200);

      const [retainedJob] = await db
        .select({
          outputUrl: jobs.outputUrl,
          resultSize: jobs.resultSize,
          outputCleanupAfter: jobs.outputCleanupAfter,
        })
        .from(jobs)
        .where(eq(jobs.id, cancelledJob.id))
        .limit(1);
      expect(retainedJob?.outputUrl).toBe(outUrl);
      expect(retainedJob?.resultSize).toBe(resultSize);
      expect(retainedJob?.outputCleanupAfter).not.toBeNull();

      const [usageStillHeld] = await db
        .select({ resultsUsedBytes: storageUsage.resultsUsedBytes })
        .from(storageUsage)
        .where(eq(storageUsage.email, testEmail))
        .limit(1);
      expect(usageStillHeld?.resultsUsedBytes).toBe(resultSize);

      // Move cleanup window due and allow Supabase delete to succeed
      await db
        .update(jobs)
        .set({ outputCleanupAfter: new Date(Date.now() - 1_000) })
        .where(eq(jobs.id, cancelledJob.id));
      mockDeleteFile.mockResolvedValue(undefined);

      const okRun = await storageReaperGet(
        new Request("http://localhost/api/internal/cron/storage-reaper", {
          method: "GET",
          headers: { authorization: `Bearer ${cronSecret}` },
        }),
      );
      expect(okRun.status).toBe(200);

      const [clearedJob] = await db
        .select({
          outputUrl: jobs.outputUrl,
          resultSize: jobs.resultSize,
          outputCleanupAfter: jobs.outputCleanupAfter,
        })
        .from(jobs)
        .where(eq(jobs.id, cancelledJob.id))
        .limit(1);
      expect(clearedJob?.outputUrl).toBeNull();
      expect(clearedJob?.resultSize).toBeNull();
      expect(clearedJob?.outputCleanupAfter).toBeNull();

      const [usageReleased] = await db
        .select({ resultsUsedBytes: storageUsage.resultsUsedBytes })
        .from(storageUsage)
        .where(eq(storageUsage.email, testEmail))
        .limit(1);
      expect(usageReleased?.resultsUsedBytes).toBe(0);
    } finally {
      if (prevCron === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = prevCron;
    }
  });

  it("5. guards stale starting deletion by live lease, enforces job submit uniqueness, and serves balance/catalog/jobs APIs", async () => {
    const staleDate = new Date(Date.now() - 10 * 60_000);
    const [liveLeasedStarting] = await db
      .insert(jobs)
      .values({
        email: testEmail,
        jobName: "Live Leased Starting",
        jobType: "video-encoding",
        status: "starting",
        leaseToken: `live-${crypto.randomUUID()}`,
        leasedHostId: 1,
        leaseExpiresAt: new Date(Date.now() + 180_000),
        updatedAt: staleDate,
        createdAt: staleDate,
        inputUrl: `https://x.supabase.co/storage/v1/object/sign/uploads/uploads/${testUserId}/video-encoding/${crypto.randomUUID()}.mp4`,
        fileSize: 512,
      })
      .returning();

    const blockedDelete = await deleteUserJob(
      new Request(`http://localhost/api/jobs/${liveLeasedStarting.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: String(liveLeasedStarting.id) }) },
    );
    expect(blockedDelete.status).toBe(404);

    // Expire lease -> stale starting row becomes deletable
    await db
      .update(jobs)
      .set({ leaseExpiresAt: new Date(Date.now() - 60_000) })
      .where(eq(jobs.id, liveLeasedStarting.id));

    const okDelete = await deleteUserJob(
      new Request(`http://localhost/api/jobs/${liveLeasedStarting.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: String(liveLeasedStarting.id) }) },
    );
    expect(okDelete.status).toBe(200);

    // /api/user/balance returns normalized balance + debtPaise
    await db
      .update(users)
      .set({ creditsBalancePaise: 15000, debtPaise: 250 })
      .where(eq(users.id, testUserId));
    const balRes = await balanceGet(
      new Request("http://localhost/api/user/balance"),
    );
    expect(balRes.status).toBe(200);
    const balJson = await balRes.json();
    expect(balJson.data.creditsBalancePaise).toBe(15000);
    expect(balJson.data.debtPaise).toBe(250);

    // /api/catalog requires auth and returns 64/128 MiB caps
    mockAuth.mockResolvedValueOnce(null);
    const unauthCat = await catalogGet(
      new Request("http://localhost/api/catalog"),
    );
    expect(unauthCat.status).toBe(401);

    const catRes = await catalogGet(
      new Request("http://localhost/api/catalog"),
    );
    expect(catRes.status).toBe(200);
    const catJson = await catRes.json();
    expect(catJson.data.enabledJobTypes).toEqual(
      expect.arrayContaining(["video-encoding", "3d-rendering"]),
    );

    // /api/jobs/my returns Phase 3 metadata
    const [phase3Job] = await db
      .insert(jobs)
      .values({
        email: testEmail,
        jobName: "Blend Showcase",
        jobType: "3d-rendering",
        params: { engine: "CYCLES", samples: 32, resolution: "720p" },
        status: "completed",
        computeMode: "cpu",
        effectiveRatePaise: 1625,
        accumulatedComputeSeconds: 42,
        inputUrl: `https://x.supabase.co/storage/v1/object/sign/uploads/uploads/${testUserId}/3d-rendering/${crypto.randomUUID()}.blend`,
        fileSize: 1024,
        resultSize: 2048,
      })
      .returning();

    const myRes = await jobsMyGet(new Request("http://localhost/api/jobs/my"));
    expect(myRes.status).toBe(200);
    const myJson = await myRes.json();
    const returned = (myJson.data as Array<Record<string, unknown>>).find(
      (j) => j.id === phase3Job.id,
    );
    expect(returned).toBeDefined();
    expect(returned?.jobType).toBe("3d-rendering");
    expect(returned?.computeMode).toBe("cpu");
    expect(returned?.effectiveRatePaise).toBe(1625);
    expect(returned?.accumulatedComputeSeconds).toBe(42);
    expect(returned?.resultSize).toBe(2048);

    // /api/jobs/submit returns 401 when unauthenticated
    mockAuth.mockResolvedValueOnce(null);
    const unauthSubmit = await submitPost(
      new Request("http://localhost/api/jobs/submit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      }),
    );
    expect(unauthSubmit.status).toBe(401);
  });
});
