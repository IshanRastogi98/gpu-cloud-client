import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { jobs, storageUsage } from "@/drizzle/schema";
import { eq, and, sql, ne } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { deleteFile } from "@/lib/supabase";

// helper
export function extractKeyFromUrl(fileUrl: string): string {
  const { pathname } = new URL(fileUrl);
  // /storage/v1/object/public/gpucloud-general/uploads/.../file.docx
  const parts = pathname.split("/");
  return parts.slice(6).join("/");
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.email)
    return Response.json(fail("Unauthorized", 401), { status: 401 });

  const { id } = await params;
  const jobId = Number(id);
  if (isNaN(jobId))
    return Response.json(fail("Invalid job ID", 400), { status: 400 });

  let deletedJob = null;
  let storageAdjusted = false;

  try {
    // 1. Delete job (ownership-checked)
    const deleted = await db
      .delete(jobs)
      .where(
        and(
          eq(jobs.id, jobId),
          eq(jobs.email, session.user.email),
          ne(jobs.status, "processing"),
          ne(jobs.status, "starting"),
        ),
      )
      .returning();

    if (!deleted.length) {
      return Response.json(fail("Job not found", 404), { status: 404 });
    }
    deletedJob = deleted[0];

    // 2. Adjust storage usage
    try {
      await db
        .insert(storageUsage)
        .values({ email: session.user.email, uploadsUsedBytes: 0 })
        .onConflictDoUpdate({
          target: storageUsage.email,
          set: {
            uploadsUsedBytes: sql`GREATEST(0, ${storageUsage.uploadsUsedBytes} - ${deletedJob.fileSize})`,
          },
        });
      storageAdjusted = true;
    } catch (err) {
      throw new Error("storage-usage");
    }

    // 3. Delete file (irreversible — do it last)
    try {
      const extractedUrl = extractKeyFromUrl(deletedJob.inputUrl!);
      await deleteFile("uploads", extractedUrl);
    } catch (err) {
      throw new Error("file-deletion");
    }

    return Response.json(ok(null, "Job deleted"), { status: 200 });
  } catch (err: any) {
    // Compensate in reverse order of what actually succeeded

    if (storageAdjusted && deletedJob) {
      // undo the byte decrement — add fileSize back
      await db
        .update(storageUsage)
        .set({
          uploadsUsedBytes: sql`${storageUsage.uploadsUsedBytes} + ${deletedJob.fileSize}`,
        })
        .where(eq(storageUsage.email, deletedJob.email));
    }

    if (deletedJob) {
      await db.insert(jobs).values({
        id: deletedJob.id, // preserve original id — omitting this creates a new row/id
        email: deletedJob.email,
        jobName: deletedJob.jobName,
        jobType: deletedJob.jobType,
        fileSize: deletedJob.fileSize,
        inputUrl: deletedJob.inputUrl,
        status: deletedJob.status,
        progress: deletedJob.progress,
        queueProgress: deletedJob.queueProgress,
        validationProgress: deletedJob.validationProgress,
        gpuProgress: deletedJob.gpuProgress,
        renderProgress: deletedJob.renderProgress,
        packagingProgress: deletedJob.packagingProgress,
        createdAt: deletedJob.createdAt,
        completedAt: deletedJob.completedAt,
        downloadedAt: deletedJob.downloadedAt,
      });
    }

    logger.error(
      {
        err,
      },
      "[jobs/[id] DELETE]",
    );
    return Response.json(fail("Internal server error", 500), { status: 500 });
  }
}
