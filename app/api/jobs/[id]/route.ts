import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { jobs, storageUsage } from "@/drizzle/schema";
import { eq, and, sql, ne, or, lt } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { deleteFile } from "@/lib/supabase";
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
    const staleStartingCutoff = new Date(Date.now() - 5 * 60_000);
    const deleted = await db
      .delete(jobs)
      .where(
        and(
          eq(jobs.id, jobId),
          eq(jobs.email, session.user.email.toLowerCase().trim()),
          ne(jobs.status, "processing"),
          or(
            ne(jobs.status, "starting"),
            lt(jobs.updatedAt, staleStartingCutoff),
          ),
        ),
      )
      .returning();

    if (!deleted.length) {
      return NextResponse.json(fail("Job not found", 404), { status: 404 });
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

    return NextResponse.json(ok(null, "Job deleted"), { status: 200 });
  } catch (err) {
    logger.error(formatApiError(req, err), "[jobs/[id] DELETE]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
