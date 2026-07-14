import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { jobs, storageUsage } from "@/drizzle/schema";
import { ok, fail } from "@/types/api";
import { eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import {
  deleteFile,
  extractKeyFromUrl,
  RESULTS_BUCKET,
  supabase,
} from "@/lib/supabase";

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  // 1. Auth check for host
  const authHeader = req.headers.get("Authorization");
  const expectedAuth = `Bearer ${process.env.AGENT_SECRET}`;
  if (!authHeader || authHeader !== expectedAuth) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    // 2. validate req.
    const { id } = await params;
    const jobId = Number(id);
    if (isNaN(jobId))
      return NextResponse.json(fail("Invalid job ID", 400), { status: 400 });

    // 3.find job
    logger.error({ jobId }, "finding job");
    const rows = await db
      .select()
      .from(jobs)
      .where(eq(jobs.id, jobId))
      .limit(1);
    if (!rows?.length) {
      return Response.json(fail("Job not found", 404), { status: 404 });
    }
    const job = rows[0];
    const outputUrl = job.outputUrl;
    logger.error({ job }, "job ");
    // 4. handle failure with non-empty outputurl
    if (
      (job.status === "failed" || job.status === "cancelled") &&
      outputUrl &&
      outputUrl.length != 0
    ) {
      try {
        logger.error({ outputUrl }, "deleting at outputUrl ");
        // 4.1 Delete from supabase storage
        const key = extractKeyFromUrl(outputUrl, "results");
        const fileName = key.split("/").pop() || "";

        const { data: objects } = await supabase.storage
          .from(RESULTS_BUCKET)
          .list(`${job.email}/${jobId}`, { search: fileName });
        logger.error({ objects }, "objects found");
        const fileSize =
          objects?.find((o) => o.name === fileName)?.metadata?.size ?? 0;
        logger.error({ fileSize }, "fileSize comes");
        await deleteFile("results", key);
        logger.error({ key }, "deleted at outputUrl ");
        // 4.1.5 Decrement storage usage
        if (fileSize > 0) {
          logger.error({ fileSize }, "updating storage");
          await db
            .update(storageUsage)
            .set({
              resultsUsedBytes: sql`GREATEST(0, ${storageUsage.resultsUsedBytes} - ${fileSize})`,
            })
            .where(eq(storageUsage.email, job.email!));
          logger.error({ fileSize }, "storage updated");
        }
      } catch (err) {
        // supress if not found
        logger.error(
          {
            err,
          },
          "[jobs/delete-job-output]",
        );
      }
      // 4.2 reset job's outputUrl
      const rows = await db
        .update(jobs)
        .set({
          outputUrl: null,
          updatedAt: new Date(),
        })
        .where(eq(jobs.id, jobId))
        .returning();
      logger.error({ job: rows[0] }, "job output reset");
    }

    return Response.json(ok({ jobId: job.id }, "Job output deleted", 204));
  } catch (err) {
    logger.error(
      {
        err,
      },
      "[jobs/delete-job-output]",
    );
    return Response.json(fail("Internal server error", 500), { status: 500 });
  }
}
