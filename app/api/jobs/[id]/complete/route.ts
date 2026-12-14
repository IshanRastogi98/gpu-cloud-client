import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { jobs } from "@/drizzle/schema";
import { eq, sql } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { deleteFile } from "@/lib/supabase";
import { extractKeyFromUrl } from "@/lib/storage-shared";
import { verifyHostTokenWithNonce } from "@/lib/jwt";
import { HOURLY_RATE_PAISE, SESSION_CAP_MINUTES } from "@/lib/container-lifecycle";
import { z } from "zod";

const CompleteJobSchema = z.object({
  status: z.enum(["completed", "failed"]),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await verifyHostTokenWithNonce(req, "/api/jobs/:id/complete"))) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    const { id } = await params;
    const jobId = parseInt(id, 10);
    if (isNaN(jobId)) {
      return NextResponse.json(fail("Invalid job ID", 400), { status: 400 });
    }

    const parsed = CompleteJobSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        fail("Validation failed", 400, parsed.error.issues[0]?.message),
        { status: 400 },
      );
    }

    const { status } = parsed.data;
    const completedAt = new Date();
    const completedAtIso = completedAt.toISOString();

    // Atomic single-roundtrip completion, quota cleanup gate, and authoritative duration billing (F4, F6, F11)
    const updateResult = await db.execute<{
      file_size: number | null;
      input_url: string | null;
      email: string;
      should_decrement: boolean;
      bill_amount_paise: number;
      elapsed_minutes: number;
    }>(sql`
      WITH pre AS (
        SELECT id, input_deleted_at IS NULL AS had_input
        FROM jobs
        WHERE id = ${jobId}
      ),
      target_job AS (
        UPDATE jobs j
        SET
          status = ${status},
          completed_at = ${completedAtIso}::timestamptz,
          updated_at = ${completedAtIso}::timestamptz,
          progress = CASE WHEN ${status} = 'completed' THEN 100 ELSE j.progress END,
          input_deleted_at = COALESCE(j.input_deleted_at, ${completedAtIso}::timestamptz)
        FROM pre
        WHERE j.id = pre.id
          AND j.status IN ('starting', 'processing', 'running')
        RETURNING j.id, j.email, j.file_size, j.input_url, j.started_at, pre.had_input AS should_decrement
      ),
      billing_calc AS (
        SELECT
          tj.id,
          tj.email,
          tj.file_size,
          tj.input_url,
          tj.should_decrement,
          CASE
            WHEN ${status} = 'completed' AND tj.started_at IS NOT NULL THEN
              LEAST(
                GREATEST(1, CEIL(EXTRACT(EPOCH FROM (${completedAtIso}::timestamptz - tj.started_at)) / 60)),
                ${SESSION_CAP_MINUTES}
              )::integer
            ELSE 0
          END AS elapsed_minutes,
          CASE
            WHEN ${status} = 'completed' AND tj.started_at IS NOT NULL THEN
              CEIL(
                (
                  LEAST(
                    GREATEST(1, CEIL(EXTRACT(EPOCH FROM (${completedAtIso}::timestamptz - tj.started_at)) / 60)),
                    ${SESSION_CAP_MINUTES}
                  ) * ${HOURLY_RATE_PAISE}
                )::numeric / 60
              )::integer
            ELSE 0
          END AS bill_amount_paise
        FROM target_job tj
      ),
      user_debit AS (
        UPDATE users u
        SET
          credits_balance_paise = GREATEST(0, COALESCE(u.credits_balance_paise, 0) - bc.bill_amount_paise),
          debt_paise = u.debt_paise + GREATEST(0, bc.bill_amount_paise - COALESCE(u.credits_balance_paise, 0)),
          used_compute_minutes = COALESCE(u.used_compute_minutes, 0) + bc.elapsed_minutes
        FROM billing_calc bc
        WHERE u.email = bc.email
          AND bc.elapsed_minutes > 0
      ),
      wallet_tx AS (
        INSERT INTO wallet_transactions (email, type, amount_paise)
        SELECT bc.email, 'debit', -bc.bill_amount_paise
        FROM billing_calc bc
        WHERE bc.bill_amount_paise > 0
      ),
      quota_cleanup AS (
        UPDATE storage_usage su
        SET uploads_used_bytes = GREATEST(0, COALESCE(su.uploads_used_bytes, 0) - COALESCE(bc.file_size, 0))
        FROM billing_calc bc
        WHERE su.email = bc.email
          AND bc.should_decrement = true
        RETURNING su.email
      )
      SELECT
        bc.file_size,
        bc.input_url,
        bc.email,
        bc.should_decrement,
        bc.bill_amount_paise,
        bc.elapsed_minutes
      FROM billing_calc bc;
    `);

    const row = updateResult.rows[0];
    if (!row) {
      const [existing] = await db
        .select({ status: jobs.status })
        .from(jobs)
        .where(eq(jobs.id, jobId))
        .limit(1);

      if (!existing) {
        return NextResponse.json(fail("Job not found", 404), { status: 404 });
      }
      return NextResponse.json(ok(null, "Job already finalized", 200), {
        status: 200,
      });
    }

    if (row.should_decrement && row.input_url) {
      try {
        const inputKey = extractKeyFromUrl(row.input_url);
        await deleteFile("uploads", inputKey);
        logger.info(
          { jobId, inputKey },
          "[jobs/complete] Cleaned up input file from Supabase",
        );
      } catch (cleanupErr) {
        logger.error(
          { err: cleanupErr, jobId },
          "[jobs/complete] Failed to delete input file",
        );
      }
    }

    return NextResponse.json(
      ok(
        {
          billedAmountPaise: Number(row.bill_amount_paise),
          elapsedMinutes: Number(row.elapsed_minutes),
        },
        `Job marked as ${status}`,
        200,
      ),
      { status: 200 },
    );
  } catch (err) {
    logger.error(formatApiError(req, err), "[jobs/complete]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
