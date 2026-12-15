import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { jobs, storageUsage } from "@/drizzle/schema";
import { eq, and, sql, ne, or, lt, isNull } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { deleteFile, getObjectInfo } from "@/lib/supabase";
import { extractKeyFromUrl } from "@/lib/storage-shared";

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  const { id } = await params;
  const jobId = Number(id);
  if (isNaN(jobId)) {
    return NextResponse.json(fail("Invalid job ID", 400), { status: 400 });
  }

  try {
    const now = new Date();
    const staleStartingCutoff = new Date(now.getTime() - 5 * 60_000);

    // Permit deleting stale "starting" rows only when unleased or lease has expired (P5-1)
    const deleted = await db
      .delete(jobs)
      .where(
        and(
          eq(jobs.id, jobId),
          eq(jobs.email, session.user.email.toLowerCase().trim()),
          ne(jobs.status, "processing"),
          or(
            ne(jobs.status, "starting"),
            and(
              lt(jobs.updatedAt, staleStartingCutoff),
              or(isNull(jobs.leaseToken), lt(jobs.leaseExpiresAt, now)),
            ),
          ),
        ),
      )
      .returning();

    if (!deleted.length) {
      return NextResponse.json(fail("Job not found or currently active", 404), {
        status: 404,
      });
    }
    const deletedJob = deleted[0];

    if (
      deletedJob.inputDeletedAt === null &&
      deletedJob.fileSize &&
      deletedJob.fileSize > 0
    ) {
      await db
        .update(storageUsage)
        .set({
          uploadsUsedBytes: sql`GREATEST(0, COALESCE(${storageUsage.uploadsUsedBytes}, 0) - ${deletedJob.fileSize})`,
        })
        .where(eq(storageUsage.email, deletedJob.email));
    }

    if (deletedJob.inputDeletedAt === null && deletedJob.inputUrl) {
      try {
        const key = extractKeyFromUrl(deletedJob.inputUrl);
        await deleteFile("uploads", key);
      } catch (cleanupErr) {
        logger.warn(
          { err: cleanupErr, jobId },
          "[jobs/[id] DELETE] Failed to remove input object",
        );
      }
    }

    // Also clean up results/ object & quota if the deleted job still held a result output
    if (deletedJob.outputUrl) {
      let resultBytes = deletedJob.resultSize ?? 0;
      try {
        const outKey = extractKeyFromUrl(deletedJob.outputUrl);
        if (resultBytes <= 0) {
          const info = await getObjectInfo("results", outKey);
          resultBytes = info?.size ?? 0;
        }
        await deleteFile("results", outKey);
      } catch (outCleanupErr) {
        logger.warn(
          { err: outCleanupErr, jobId },
          "[jobs/[id] DELETE] Failed to remove output object",
        );
      }

      if (resultBytes > 0) {
        await db
          .update(storageUsage)
          .set({
            resultsUsedBytes: sql`GREATEST(0, COALESCE(${storageUsage.resultsUsedBytes}, 0) - ${resultBytes})`,
          })
          .where(eq(storageUsage.email, deletedJob.email));
      }
    }

    return NextResponse.json(ok(null, "Job deleted"), { status: 200 });
  } catch (err) {
    logger.error(formatApiError(req, err), "[jobs/[id] DELETE]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
