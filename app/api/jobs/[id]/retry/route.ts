import { logger } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { jobs, storageUsage } from "@/drizzle/schema";
import { ok, fail, ApiResponse } from "@/types/api";
import { eq, sql } from "drizzle-orm";
import axios from "axios";
import {
  deleteFile,
  extractKeyFromUrl,
  RESULTS_BUCKET,
  supabase,
} from "@/lib/supabase";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  // 1. auth
  const session = await auth();
  if (!session?.user?.email)
    return Response.json(fail("Unauthorized", 401), { status: 401 });
  const { id } = await params;

  // 2. validate job id.
  const jobId = Number(id);
  if (isNaN(jobId))
    return Response.json(fail("Invalid job ID", 400), { status: 400 });

  try {
    // 3. find job
    const rows = await db
      .select()
      .from(jobs)
      .where(eq(jobs.id, jobId))
      .limit(1);
    if (!rows?.length) {
      return Response.json(fail("Job not found", 404), { status: 404 });
    }

    // 4. check authorization
    const job = rows[0];
    if (job.email !== session.user.email) {
      return Response.json(fail("Unauthorized", 401), { status: 401 });
    }

    // 5. check job status
    if (job.status === "completed") {
      return Response.json(fail("Job already completed", 400), { status: 400 });
    }

    // 6. handle failed job
    if (job.status === "failed") {
      // 6.1 delete previous output
      if (job.outputUrl && job.outputUrl.length != 0) {
        try {
          const key = extractKeyFromUrl(job.outputUrl, "results");
          const fileName = key.split("/").pop() || "";

          const { data: objects } = await supabase.storage
            .from(RESULTS_BUCKET)
            .list(`${job.email}/${jobId}`, { search: fileName });

          const fileSize =
            objects?.find((o) => o.name === fileName)?.metadata?.size ?? 0;

          await deleteFile("results", key);

          if (fileSize > 0) {
            await db
              .update(storageUsage)
              .set({
                resultsUsedBytes: sql`GREATEST(0, ${storageUsage.resultsUsedBytes} - ${fileSize})`,
              })
              .where(eq(storageUsage.email, job.email!));
          }

          logger.info({ key: key }, "[jobs/retry deletion at this key]");
        } catch (err) {
          // supress and log it anyway
          logger.error(
            {
              err,
            },
            "[jobs/retry]",
          );
        }
      }
      // 6.2 reset job
      const rows = await db
        .update(jobs)
        .set({
          status: "queued",
          outputUrl: null,
          progress: 0,
          updatedAt: new Date(),
          queueProgress: 0,
          validationProgress: 0,
          gpuProgress: 0,
          renderProgress: 0,
          packagingProgress: 0,
        })
        .where(eq(jobs.id, jobId))
        .returning();
    }

    // 7. respond approriataley
    return Response.json(ok({ jobId: job.id }, "Job queued", 200), {
      status: 200,
    });
  } catch (err) {
    logger.error(
      {
        err,
      },
      "[jobs/retry]",
    );
    return Response.json(fail("Internal server error", 500), { status: 500 });
  }
}
