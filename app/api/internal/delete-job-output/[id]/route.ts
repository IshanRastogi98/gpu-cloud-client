import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { jobs, storageUsage } from "@/drizzle/schema";
import { ok, fail } from "@/types/api";
import { eq, sql } from "drizzle-orm";
import { deleteFile, getObjectInfo } from "@/lib/supabase";
import { extractKeyFromUrl } from "@/lib/storage-shared";
import { verifyHostTokenWithNonce } from "@/lib/jwt";

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (
    !(await verifyHostTokenWithNonce(
      req,
      "/api/internal/delete-job-output/:id",
    ))
  ) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    const { id } = await params;
    const jobId = Number(id);
    if (isNaN(jobId)) {
      return NextResponse.json(fail("Invalid job ID", 400), { status: 400 });
    }

    const leaseToken =
      req.headers.get("x-lease-token") ??
      new URL(req.url).searchParams.get("leaseToken");

    const rows = await db
      .select()
      .from(jobs)
      .where(eq(jobs.id, jobId))
      .limit(1);
    if (!rows.length) {
      return NextResponse.json(fail("Job not found", 404), { status: 404 });
    }

    const job = rows[0];
    if (job.leaseToken !== null && job.leaseToken !== leaseToken) {
      return NextResponse.json(
        fail("Lease expired or reclaimed", 409),
        { status: 409 },
      );
    }
    const outputUrl = job.outputUrl;

    if (
      (job.status === "failed" || job.status === "cancelled") &&
      outputUrl &&
      outputUrl.length > 0
    ) {
      try {
        const key = extractKeyFromUrl(outputUrl);
        const info = await getObjectInfo("results", key);
        await deleteFile("results", key);

        if (info && info.size > 0) {
          await db
            .update(storageUsage)
            .set({
              resultsUsedBytes: sql`GREATEST(0, COALESCE(${storageUsage.resultsUsedBytes}, 0) - ${info.size})`,
            })
            .where(eq(storageUsage.email, job.email));
        }
      } catch (err) {
        logger.warn(
          { err, jobId },
          "[internal/delete-job-output] Cleanup warning",
        );
      }

      await db
        .update(jobs)
        .set({
          outputUrl: null,
          updatedAt: new Date(),
        })
        .where(eq(jobs.id, jobId));
    }

    return NextResponse.json(ok({ jobId: job.id }, "Job output deleted", 200), {
      status: 200,
    });
  } catch (err) {
    logger.error(formatApiError(req, err), "[internal/delete-job-output]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
