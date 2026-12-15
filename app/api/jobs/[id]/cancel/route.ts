import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { jobs } from "@/drizzle/schema";
import { eq, sql } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { deleteFile } from "@/lib/supabase";
import { extractKeyFromUrl } from "@/lib/storage-shared";
import { HOURLY_RATE_PAISE, SESSION_CAP_MINUTES } from "@/lib/container-lifecycle";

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

  const email = session.user.email.toLowerCase().trim();
  const nowIso = new Date().toISOString();

  try {
    const cancelResult = await db.execute<{
      id: number;
      email: string;
      file_size: number | null;
      input_url: string | null;
      should_decrement: boolean;
      bill_amount_paise: number;
      elapsed_minutes: number;
    }>(sql`
      WITH pre AS (
        SELECT id, input_deleted_at IS NULL AS had_input
        FROM jobs
        WHERE id = ${jobId}
          AND lower(email) = ${email}
          AND status IN ('queued', 'starting', 'processing')
      ),
      cancelled_job AS (
        UPDATE jobs j
        SET
          status = 'cancelled',
          cancelled_at = ${nowIso}::timestamptz,
          lease_token = NULL,
          lease_expires_at = NULL,
          updated_at = ${nowIso}::timestamptz,
          input_deleted_at = COALESCE(j.input_deleted_at, ${nowIso}::timestamptz),
          output_cleanup_after = CASE
            WHEN j.output_url IS NOT NULL OR j.output_presign_expires_at IS NOT NULL THEN
              GREATEST(${nowIso}::timestamptz, COALESCE(j.output_presign_expires_at, ${nowIso}::timestamptz))
            ELSE NULL
          END
        FROM pre
        WHERE j.id = pre.id
        RETURNING
          j.id,
          j.email,
          j.file_size,
          j.input_url,
          j.compute_started_at,
          j.accumulated_compute_seconds,
          j.effective_rate_paise,
          pre.had_input AS should_decrement
      ),
      billing_calc AS (
        SELECT
          cj.id,
          cj.email,
          cj.file_size,
          cj.input_url,
          cj.should_decrement,
          CASE
            WHEN cj.compute_started_at IS NOT NULL OR cj.accumulated_compute_seconds > 0 THEN
              LEAST(
                GREATEST(
                  1,
                  CEIL(
                    (
                      cj.accumulated_compute_seconds +
                      CASE
                        WHEN cj.compute_started_at IS NOT NULL THEN
                          GREATEST(0, EXTRACT(EPOCH FROM (${nowIso}::timestamptz - cj.compute_started_at)))
                        ELSE 0
                      END
                    ) / 60.0
                  )
                ),
                ${SESSION_CAP_MINUTES}
              )::integer
            ELSE 0
          END AS elapsed_minutes,
          COALESCE(cj.effective_rate_paise, ${HOURLY_RATE_PAISE}) AS rate_paise
        FROM cancelled_job cj
      ),
      amount_calc AS (
        SELECT
          bc.*,
          CASE
            WHEN bc.elapsed_minutes > 0 THEN
              CEIL((bc.elapsed_minutes * bc.rate_paise)::numeric / 60)::integer
            ELSE 0
          END AS bill_amount_paise
        FROM billing_calc bc
      ),
      user_debit AS (
        UPDATE users u
        SET
          credits_balance_paise = GREATEST(0, COALESCE(u.credits_balance_paise, 0) - ac.bill_amount_paise),
          debt_paise = u.debt_paise + GREATEST(0, ac.bill_amount_paise - COALESCE(u.credits_balance_paise, 0)),
          used_compute_minutes = COALESCE(u.used_compute_minutes, 0) + ac.elapsed_minutes
        FROM amount_calc ac
        WHERE u.email = ac.email
          AND ac.elapsed_minutes > 0
      ),
      wallet_tx AS (
        INSERT INTO wallet_transactions (email, type, amount_paise)
        SELECT ac.email, 'debit', -ac.bill_amount_paise
        FROM amount_calc ac
        WHERE ac.bill_amount_paise > 0
      ),
      quota_cleanup AS (
        UPDATE storage_usage su
        SET uploads_used_bytes = GREATEST(0, COALESCE(su.uploads_used_bytes, 0) - COALESCE(ac.file_size, 0))
        FROM amount_calc ac
        WHERE su.email = ac.email
          AND ac.should_decrement = true
      )
      SELECT
        ac.id,
        ac.email,
        ac.file_size,
        ac.input_url,
        ac.should_decrement,
        ac.bill_amount_paise,
        ac.elapsed_minutes
      FROM amount_calc ac;
    `);

    const row = cancelResult.rows[0];
    if (!row) {
      const [existing] = await db
        .select({ status: jobs.status, email: jobs.email })
        .from(jobs)
        .where(eq(jobs.id, jobId))
        .limit(1);

      if (!existing || existing.email.toLowerCase().trim() !== email) {
        return NextResponse.json(fail("Job not found", 404), { status: 404 });
      }
      return NextResponse.json(
        fail(`Job cannot be cancelled from status '${existing.status}'`, 409),
        { status: 409 },
      );
    }

    if (row.should_decrement && row.input_url) {
      try {
        const key = extractKeyFromUrl(row.input_url);
        await deleteFile("uploads", key);
      } catch (cleanupErr) {
        logger.warn(
          { err: cleanupErr, jobId },
          "[jobs/cancel] Failed to delete input object",
        );
      }
    }

    return NextResponse.json(
      ok(
        {
          jobId: row.id,
          status: "cancelled",
          billedAmountPaise: Number(row.bill_amount_paise),
          elapsedMinutes: Number(row.elapsed_minutes),
        },
        "Job cancelled",
        200,
      ),
      { status: 200 },
    );
  } catch (err) {
    logger.error(formatApiError(req, err), "[jobs/cancel]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}

