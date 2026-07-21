import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { jobs, storageUsage } from "@/drizzle/schema";
import { eq, sql } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { extractKeyFromUrl } from "@/app/api/jobs/[id]/route";
import { deleteFile, getPublicUrl } from "@/lib/supabase";
import { z } from "zod";
import { NextResponse } from "next/server";

const CompleteJobSchema = z.object({
  status: z.enum(["completed", "failed"]),
  outputKey: z.string().optional(), // Only present if completed successfully
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  // 1. Machine-to-Machine Auth (AGENT_SECRET)
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.AGENT_SECRET}`) {
    return NextResponse.json(fail("Unauthorized agent", 401), { status: 401 });
  }

  const { id } = await params;
  const jobId = Number(id);
  if (isNaN(jobId))
    return NextResponse.json(fail("Invalid job ID", 400), { status: 400 });

  const parsed = CompleteJobSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      fail("Validation failed", 400, parsed.error.issues[0]?.message),
      { status: 400 },
    );
  }

  const { status, outputKey } = parsed.data;

  try {
    // 2. Fetch job to get inputUrl and fileSize
    const jobRows = await db
      .select()
      .from(jobs)
      .where(eq(jobs.id, jobId))
      .limit(1);
    const job = jobRows[0];

    if (!job) {
      return NextResponse.json(fail("Job not found", 404), { status: 404 });
    }

    if (job.status === "completed" || job.status === "failed") {
      return NextResponse.json(fail("Job already completed", 400), {
        status: 400,
      });
    }

    const outputUrl = outputKey ? getPublicUrl(outputKey) : null;

    // 3. Update job status
    await db
      .update(jobs)
      .set({
        status,
        outputUrl,
        completedAt: new Date(),
        progress: status === "completed" ? 100 : job.progress,
      })
      .where(eq(jobs.id, jobId));

    // 4. Cleanup input file from Supabase and decrement DB quota
    if (job.inputUrl) {
      try {
        const inputKey = extractKeyFromUrl(job.inputUrl);
        await deleteFile("uploads", inputKey);

        let outputFileSize = 0;
        if (outputKey) {
          try {
            const { supabase, RESULTS_BUCKET } = await import("@/lib/supabase");
            const fileName = outputKey.split("/").pop() || "";
            // Depending on how worker structures it, outputKey might just be "jobId.ext" or "results/email/jobId.ext"
            // The file was already uploaded to RESULTS_BUCKET.
            // list() takes a prefix folder, so we look in results/email/
            const { data: objects } = await supabase.storage
              .from(RESULTS_BUCKET)
              .list(`results/${job.email}`, { search: fileName });

            const fileObj = objects?.find((o) => o.name === fileName);
            outputFileSize = fileObj?.metadata?.size ?? 0;
          } catch (e) {
            logger.warn(
              { err: e },
              "[jobs/complete] Failed to get output file size",
            );
          }
        }

        await db
          .insert(storageUsage)
          .values({
            email: job.email,
            uploadsUsedBytes: 0,
            resultsUsedBytes: outputFileSize,
          })
          .onConflictDoUpdate({
            target: storageUsage.email,
            set: {
              uploadsUsedBytes: sql`GREATEST(0, ${storageUsage.uploadsUsedBytes} - ${job.fileSize ?? 0})`,
              resultsUsedBytes: sql`${storageUsage.resultsUsedBytes} + ${outputFileSize}`,
            },
          });

        logger.info(
          { jobId, inputKey },
          "[jobs/complete] cleaned up input file",
        );
      } catch (cleanupErr) {
        // Non-fatal if cleanup fails, the job itself was marked as completed
        logger.error(
          formatApiError(req, cleanupErr),
          "[jobs/complete] input cleanup failed",
        );
      }
    }

    return NextResponse.json(ok(null, `Job marked as ${status}`), {
      status: 200,
    });
  } catch (err) {
    logger.error(formatApiError(req, err), "[jobs/complete]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
