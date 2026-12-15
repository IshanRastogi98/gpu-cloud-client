import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { jobs } from "@/drizzle/schema";
import { eq, sql } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { deleteFile } from "@/lib/supabase";
import { extractKeyFromUrl } from "@/lib/storage-shared";
import { verifyHostTokenWithNonceIdentity } from "@/lib/jwt";
import { HOURLY_RATE_PAISE, SESSION_CAP_MINUTES } from "@/lib/container-lifecycle";
import { z } from "zod";

const CompleteJobSchema = z
  .object({
    status: z.enum(["completed", "failed"]),
    leaseToken: z.string().min(1),
  })
  .strict();

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const hostAuth = await verifyHostTokenWithNonceIdentity(
    req,
    "/api/jobs/:id/complete",
  );
  if (!hostAuth.ok) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }
  const hostId = hostAuth.hostId;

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

    const { status, leaseToken } = parsed.data;
    const completedAt = new Date();
    const completedAtIso = completedAt.toISOString();

    const leaseMatchSql = sql`(j.lease_token = ${leaseToken} AND j.leased_host_id = ${hostId})`;

    // Atomic single-roundtrip completion, lease fencing, quota cleanup, and compute-interval billing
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
          lease_token = NULL,
          lease_expires_at = NULL,
          completed_at = ${completedAtIso}::timestamptz,
          updated_at = ${completedAtIso}::timestamptz,
          progress = CASE WHEN ${status} = 'completed' THEN 100 ELSE j.progress END,
          input_deleted_at = COALESCE(j.input_deleted_at, ${completedAtIso}::timestamptz)
        FROM pre
        WHERE j.id = pre.id
          AND j.status IN ('starting', 'processing', 'running')
          AND ${leaseMatchSql}
        RETURNING
          j.id,
          j.email,
          j.file_size,
          j.input_url,
          j.started_at,
          j.compute_started_at,
          j.accumulated_compute_seconds,
          j.effective_rate_paise,
          pre.had_input AS should_decrement
      ),
      billing_calc AS (
        SELECT
          tj.id,
          tj.email,
          tj.file_size,
          tj.input_url,
          tj.should_decrement,
          CASE
            WHEN tj.compute_started_at IS NOT NULL OR tj.accumulated_compute_seconds > 0 THEN
              LEAST(
                GREATEST(
                  1,
                  CEIL(
                    (
                      tj.accumulated_compute_seconds +
                      CASE
                        WHEN tj.compute_started_at IS NOT NULL THEN
                          GREATEST(0, EXTRACT(EPOCH FROM (${completedAtIso}::timestamptz - tj.compute_started_at)))
                        ELSE 0
                      END
                    ) / 60.0
                  )
                ),
                ${SESSION_CAP_MINUTES}
              )::integer
            WHEN ${status} = 'completed' AND tj.started_at IS NOT NULL THEN
              LEAST(
                GREATEST(1, CEIL(EXTRACT(EPOCH FROM (${completedAtIso}::timestamptz - tj.started_at)) / 60)),
                ${SESSION_CAP_MINUTES}
              )::integer
            ELSE 0
          END AS elapsed_minutes,
          COALESCE(tj.effective_rate_paise, ${HOURLY_RATE_PAISE}) AS rate_paise
        FROM target_job tj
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
        RETURNING su.email
      )
      SELECT
        ac.file_size,
        ac.input_url,
        ac.email,
        ac.should_decrement,
        ac.bill_amount_paise,
        ac.elapsed_minutes
      FROM amount_calc ac;
    `);

    const row = updateResult.rows[0];
    if (!row) {
      const [existing] = await db
        .select({
          status: jobs.status,
          leaseToken: jobs.leaseToken,
          leasedHostId: jobs.leasedHostId,
        })
        .from(jobs)
        .where(eq(jobs.id, jobId))
        .limit(1);

      if (!existing) {
        return NextResponse.json(fail("Job not found", 404), { status: 404 });
      }
      if (
        existing.status === "cancelled" ||
        existing.leaseToken === null ||
        existing.leaseToken !== leaseToken ||
        existing.leasedHostId !== hostId
      ) {
        return NextResponse.json(
          fail("Job cancelled or lease reclaimed", 409),
          { status: 409 },
        );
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
