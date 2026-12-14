import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { verifyHostTokenWithNonce } from "@/lib/jwt";
import { deleteFile } from "@/lib/supabase";
import { extractKeyFromUrl } from "@/lib/storage-shared";

const MAX_REJECTION_SWEEPS = 10;

type DequeuedRow = Record<string, unknown> & {
  id: number;
  email: string;
  job_type: string;
  status: string;
  input_url: string | null;
  output_url: string | null;
  progress: number | null;
  file_size: number | null;
  is_verified: boolean | null;
  credits_balance_paise: number | null;
  debt_paise: number | null;
};

export async function POST(req: Request) {
  if (!(await verifyHostTokenWithNonce(req, "/api/internal/jobs/dequeue"))) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    // Reclaim stale leases where a host stalled or died without draining (F15)
    await db.execute(sql`
      UPDATE jobs
      SET
        status = 'queued',
        attempts = attempts + 1,
        updated_at = NOW()
      WHERE status IN ('starting', 'processing')
        AND updated_at < NOW() - INTERVAL '30 minutes';
    `);

    for (let i = 0; i < MAX_REJECTION_SWEEPS; i++) {
      const picked = await db.execute<DequeuedRow>(sql`
        WITH next_job AS (
          SELECT id
          FROM jobs
          WHERE status = 'queued'
          ORDER BY created_at ASC
          LIMIT 1
          FOR UPDATE SKIP LOCKED
        ),
        claimed AS (
          UPDATE jobs j
          SET
            status = 'starting',
            started_at = COALESCE(j.started_at, NOW()),
            updated_at = NOW()
          FROM next_job nj
          WHERE j.id = nj.id
          RETURNING j.id, j.email, j.job_type, j.status, j.input_url, j.output_url, j.progress, j.file_size
        )
        SELECT
          c.*,
          u.is_verified,
          u.credits_balance_paise,
          u.debt_paise
        FROM claimed c
        LEFT JOIN users u ON u.email = c.email;
      `);

      const row = picked.rows[0];
      if (!row) {
        return NextResponse.json(ok({ job: null }, "No queued jobs", 200), {
          status: 200,
        });
      }

      const eligible =
        row.is_verified === true &&
        (row.credits_balance_paise ?? 0) > 0 &&
        (row.debt_paise ?? 0) === 0;

      if (!eligible) {
        // Reject ineligible job, clean up its input, and refund uploads quota once (F15)
        const rejected = await db.execute<{
          input_url: string | null;
          should_decrement: boolean;
        }>(sql`
          WITH pre AS (
            SELECT id, input_deleted_at IS NULL AS had_input
            FROM jobs
            WHERE id = ${row.id}
          ),
          fail_job AS (
            UPDATE jobs j
            SET
              status = 'failed',
              completed_at = NOW(),
              updated_at = NOW(),
              input_deleted_at = COALESCE(j.input_deleted_at, NOW())
            FROM pre
            WHERE j.id = pre.id
            RETURNING j.email, j.file_size, j.input_url, pre.had_input AS should_decrement
          ),
          refund AS (
            UPDATE storage_usage su
            SET uploads_used_bytes = GREATEST(0, COALESCE(su.uploads_used_bytes, 0) - COALESCE(fj.file_size, 0))
            FROM fail_job fj
            WHERE su.email = fj.email
              AND fj.should_decrement = true
          )
          SELECT fj.input_url, fj.should_decrement FROM fail_job fj;
        `);

        const rejectedRow = rejected.rows[0];
        if (rejectedRow?.should_decrement && rejectedRow.input_url) {
          try {
            const key = extractKeyFromUrl(rejectedRow.input_url);
            await deleteFile("uploads", key);
          } catch (delErr) {
            logger.warn(
              { err: delErr, jobId: row.id },
              "[jobs/dequeue] Failed to delete rejected job input",
            );
          }
        }
        continue;
      }

      return NextResponse.json(
        ok(
          {
            job: {
              id: row.id,
              email: row.email,
              job_type: row.job_type,
              status: row.status,
              input_url: row.input_url,
              output_url: row.output_url,
              progress: row.progress ?? 0,
            },
          },
          "Job dequeued",
          200,
        ),
        { status: 200 },
      );
    }

    return NextResponse.json(ok({ job: null }, "No eligible queued jobs", 200), {
      status: 200,
    });
  } catch (err) {
    logger.error(formatApiError(req, err), "[internal/jobs/dequeue]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}

