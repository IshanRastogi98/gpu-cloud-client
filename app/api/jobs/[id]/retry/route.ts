import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { jobs, storageUsage } from "@/drizzle/schema";
import { ok, fail } from "@/types/api";
import { and, eq, isNull, sql } from "drizzle-orm";
import { deleteFile, getObjectInfo } from "@/lib/supabase";
import { extractKeyFromUrl } from "@/lib/storage-shared";

export async function POST(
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
    const rows = await db
      .select()
      .from(jobs)
      .where(eq(jobs.id, jobId))
      .limit(1);

    if (!rows.length) {
      return NextResponse.json(fail("Job not found", 404), { status: 404 });
    }

    const job = rows[0];
    if (job.email.toLowerCase().trim() !== session.user.email.toLowerCase().trim()) {
      return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
    }

    if (job.status === "completed") {
      return NextResponse.json(fail("Job already completed", 400), {
        status: 400,
      });
    }

    if (job.status !== "failed") {
      return NextResponse.json(
        fail(`Job cannot be retried from status '${job.status}'`, 409),
        { status: 409 },
      );
    }

    // Serialize against in-flight delete-job-output or pending reaper cleanup (Rev6 P5-1)
    if (job.outputCleanupAfter !== null) {
      return NextResponse.json(
        fail("Output cleanup in progress; retry momentarily", 409),
        { status: 409 },
      );
    }

    // Cannot retry if input was already purged on completion/failure (F6)
    if (job.inputDeletedAt !== null || !job.inputUrl) {
      return NextResponse.json(
        fail("Job input has already been deleted; please re-upload and submit a new job", 400),
        { status: 400 },
      );
    }

    const inputKey = extractKeyFromUrl(job.inputUrl);
    const inputInfo = await getObjectInfo("uploads", inputKey);
    if (!inputInfo) {
      return NextResponse.json(
        fail("Job input file is missing from storage; please re-upload", 400),
        { status: 400 },
      );
    }

    let measuredOutBytes = 0;
    if (job.outputUrl && job.outputUrl.length > 0) {
      const outKey = extractKeyFromUrl(job.outputUrl);
      if (job.resultSize === null) {
        const outInfo = await getObjectInfo("results", outKey);
        measuredOutBytes = outInfo?.size ?? 0;
      }
      await deleteFile("results", outKey);
    }

    // Atomically require status = 'failed' and output_cleanup_after IS NULL, clearing stale resultSize
    const requeued = await db.execute<{
      dec_bytes: number;
      email: string;
    }>(sql`
      WITH old AS (
        SELECT id, email, result_size
        FROM jobs
        WHERE id = ${jobId}
          AND status = 'failed'
          AND output_cleanup_after IS NULL
          AND input_deleted_at IS NULL
        FOR UPDATE
      ),
      upd AS (
        UPDATE jobs j
        SET
          status = 'queued',
          output_url = NULL,
          result_size = NULL,
          output_presign_expires_at = NULL,
          output_cleanup_after = NULL,
          progress = 0,
          updated_at = NOW(),
          queue_progress = 0,
          validation_progress = 0,
          gpu_progress = 0,
          render_progress = 0,
          packaging_progress = 0
        FROM old
        WHERE j.id = old.id
        RETURNING old.email AS email, GREATEST(0, COALESCE(old.result_size, ${measuredOutBytes}, 0))::bigint AS dec_bytes
      ),
      quota_dec AS (
        UPDATE storage_usage su
        SET results_used_bytes = GREATEST(0, COALESCE(su.results_used_bytes, 0) - u.dec_bytes)
        FROM upd u
        WHERE lower(su.email) = lower(u.email)
          AND u.dec_bytes > 0
      )
      SELECT email, dec_bytes FROM upd;
    `);

    if (requeued.rows.length === 0) {
      return NextResponse.json(
        fail("Output cleanup in progress or job state changed; retry momentarily", 409),
        { status: 409 },
      );
    }

    // Keep unused imports silent if any — none left (using db.execute CTE)
    void and;
    void isNull;
    void storageUsage;

    return NextResponse.json(ok({ jobId: job.id }, "Job queued", 200), {
      status: 200,
    });
  } catch (err) {
    logger.error(formatApiError(req, err), "[jobs/retry]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
