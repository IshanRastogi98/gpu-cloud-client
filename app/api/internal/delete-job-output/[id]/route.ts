import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { jobs } from "@/drizzle/schema";
import { ok, fail } from "@/types/api";
import { eq, sql } from "drizzle-orm";
import { deleteFile, getObjectInfo } from "@/lib/supabase";
import { extractKeyFromUrl } from "@/lib/storage-shared";
import { verifyHostTokenWithNonceIdentity } from "@/lib/jwt";
import { finalizeClaimedOutputCleanup } from "@/lib/terminal-output-cleanup";

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const hostAuth = await verifyHostTokenWithNonceIdentity(
    req,
    "/api/internal/delete-job-output/:id",
  );
  if (!hostAuth.ok) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }
  const authenticatedHostId = hostAuth.hostId;

  try {
    const { id } = await params;
    const jobId = Number(id);
    if (isNaN(jobId)) {
      return NextResponse.json(fail("Invalid job ID", 400), { status: 400 });
    }

    const suppliedLeaseToken =
      req.headers.get("x-lease-token") ??
      new URL(req.url).searchParams.get("leaseToken");

    // 1. Pre-check row ownership/status and already-cleaned cases
    const [existing] = await db
      .select({
        id: jobs.id,
        status: jobs.status,
        leasedHostId: jobs.leasedHostId,
        leaseToken: jobs.leaseToken,
        outputUrl: jobs.outputUrl,
        outputCleanupAfter: jobs.outputCleanupAfter,
      })
      .from(jobs)
      .where(eq(jobs.id, jobId))
      .limit(1);

    if (!existing) {
      return NextResponse.json(fail("Job not found", 404), { status: 404 });
    }

    if (
      (existing.status !== "failed" && existing.status !== "cancelled") ||
      existing.leasedHostId === null ||
      existing.leasedHostId !== authenticatedHostId ||
      (existing.leaseToken !== null && existing.leaseToken !== suppliedLeaseToken)
    ) {
      return NextResponse.json(
        fail("Forbidden, non-terminal status, or lease mismatch", 409),
        { status: 409 },
      );
    }

    if (!existing.outputUrl || existing.outputUrl.length === 0) {
      return NextResponse.json(
        ok({ jobId: existing.id, alreadyCleaned: true }, "Job output already cleaned", 200),
        { status: 200 },
      );
    }

    // 2. Atomically claim exclusive cleanup lock BEFORE calling Supabase (Rev6 P5-1)
    const tokenCond = suppliedLeaseToken
      ? sql`(lease_token IS NULL OR lease_token = ${suppliedLeaseToken})`
      : sql`lease_token IS NULL`;

    const claimRes = await db.execute<{
      id: number;
      output_url: string;
      result_size: number | null;
    }>(sql`
      UPDATE jobs
      SET
        output_cleanup_after = NOW() + INTERVAL '60 seconds',
        updated_at = NOW()
      WHERE id = ${jobId}
        AND status IN ('failed', 'cancelled')
        AND leased_host_id = ${authenticatedHostId}
        AND ${tokenCond}
        AND output_url IS NOT NULL
        AND (output_cleanup_after IS NULL OR output_cleanup_after <= NOW())
      RETURNING id, output_url, result_size;
    `);

    const claimed = claimRes.rows[0];
    if (!claimed) {
      const [recheck] = await db
        .select({
          status: jobs.status,
          leasedHostId: jobs.leasedHostId,
          outputUrl: jobs.outputUrl,
          outputCleanupAfter: jobs.outputCleanupAfter,
        })
        .from(jobs)
        .where(eq(jobs.id, jobId))
        .limit(1);

      if (
        recheck &&
        (recheck.status === "failed" || recheck.status === "cancelled") &&
        recheck.leasedHostId === authenticatedHostId &&
        (!recheck.outputUrl ||
          (recheck.outputCleanupAfter &&
            recheck.outputCleanupAfter.getTime() > Date.now()))
      ) {
        return NextResponse.json(
          ok({ jobId, alreadyCleaned: true }, "Cleanup already handled or in progress", 200),
          { status: 200 },
        );
      }
      return NextResponse.json(
        fail("Cleanup conflict: job retried, reclaimed, or unauthorized", 409),
        { status: 409 },
      );
    }

    // 3. Delete object in Supabase first; on failure retain URL + size and schedule reaper retry
    let measuredBytes = 0;
    try {
      const key = extractKeyFromUrl(claimed.output_url);
      if (claimed.result_size === null) {
        const info = await getObjectInfo("results", key);
        measuredBytes = info?.size ?? 0;
      }
      await deleteFile("results", key);
    } catch (delErr) {
      logger.error(
        formatApiError(req, delErr),
        "[internal/delete-job-output] Supabase deletion failed; scheduling reaper retry",
      );
      await db
        .update(jobs)
        .set({ outputCleanupAfter: new Date(), updatedAt: new Date() })
        .where(eq(jobs.id, jobId));
      return NextResponse.json(
        fail("Object storage cleanup deferred to reaper", 500),
        { status: 500 },
      );
    }

    // 4. Finalize DB row and decrement quota strictly once using pre-update result_size
    await finalizeClaimedOutputCleanup({
      jobId,
      claimedOutputUrl: claimed.output_url,
      measuredBytes,
      requireHostId: authenticatedHostId,
      requireTerminalStatus: true,
    });

    return NextResponse.json(
      ok({ jobId, alreadyCleaned: false }, "Job output deleted", 200),
      { status: 200 },
    );
  } catch (err) {
    logger.error(formatApiError(req, err), "[internal/delete-job-output]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
