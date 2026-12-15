import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { verifyHostTokenWithNonceIdentity } from "@/lib/jwt";
import { deleteFile } from "@/lib/supabase";
import { extractKeyFromUrl } from "@/lib/storage-shared";
import { ENABLED_JOB_TYPES, normalizeJobType } from "@/lib/job-catalog";
import { z } from "zod";

const MAX_REJECTION_SWEEPS = 10;

const DequeueBodySchema = z
  .object({
    acceptedJobTypes: z.array(z.string().min(1).max(64)).max(16).optional(),
  })
  .strict();

type DequeuedRow = Record<string, unknown> & {
  id: number;
  email: string;
  job_type: string;
  params: unknown;
  status: string;
  input_url: string | null;
  output_url: string | null;
  progress: number | null;
  file_size: number | null;
  lease_token: string | null;
  is_verified: boolean | null;
  credits_balance_paise: number | null;
  debt_paise: number | null;
};

export async function POST(req: Request) {
  const hostAuth = await verifyHostTokenWithNonceIdentity(
    req,
    "/api/internal/jobs/dequeue",
  );
  if (!hostAuth.ok) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }
  const hostId = hostAuth.hostId;

  try {
    let acceptedTypes: string[] = [...ENABLED_JOB_TYPES];
    const rawText = await req.text();
    if (rawText.trim().length > 0) {
      let bodyJson: unknown;
      try {
        bodyJson = JSON.parse(rawText);
      } catch {
        return NextResponse.json(fail("Invalid JSON body", 400), {
          status: 400,
        });
      }

      const parsed = DequeueBodySchema.safeParse(bodyJson);
      if (!parsed.success) {
        return NextResponse.json(
          fail("Validation failed", 400, parsed.error.issues[0]?.message),
          { status: 400 },
        );
      }

      if (parsed.data.acceptedJobTypes !== undefined) {
        const normalized = Array.from(
          new Set(parsed.data.acceptedJobTypes.map(normalizeJobType)),
        );
        const invalid = normalized.filter(
          (t) => !ENABLED_JOB_TYPES.includes(t as (typeof ENABLED_JOB_TYPES)[number]),
        );
        if (invalid.length > 0) {
          return NextResponse.json(
            fail(`Unsupported job type(s): ${invalid.join(", ")}`, 400),
            { status: 400 },
          );
        }
        acceptedTypes = normalized;
      }
    }

    if (acceptedTypes.length === 0) {
      return NextResponse.json(
        ok({ job: null }, "No accepted job types enabled on host", 200),
        { status: 200 },
      );
    }

    // Reclaim expired leases, banking prior active compute up to last heartbeat without billing idle gap (P3V3-4)
    await db.execute(sql`
      UPDATE jobs
      SET
        accumulated_compute_seconds = accumulated_compute_seconds + CASE
          WHEN compute_started_at IS NOT NULL THEN
            GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (
              LEAST(COALESCE(last_heartbeat_at, lease_expires_at, NOW()), NOW()) - compute_started_at
            ))))::integer
          ELSE 0
        END,
        status = 'queued',
        attempts = attempts + 1,
        lease_token = NULL,
        lease_expires_at = NULL,
        leased_host_id = NULL,
        compute_started_at = NULL,
        last_heartbeat_at = NULL,
        compute_mode = NULL,
        effective_rate_paise = NULL,
        updated_at = NOW()
      WHERE status IN ('starting', 'processing')
        AND (
          (lease_expires_at IS NOT NULL AND lease_expires_at < NOW())
          OR (lease_expires_at IS NULL AND updated_at < NOW() - INTERVAL '30 minutes')
        );
    `);

    const typeListSql = sql.join(
      acceptedTypes.map((t) => sql`${t}`),
      sql`, `,
    );

    for (let i = 0; i < MAX_REJECTION_SWEEPS; i++) {
      const picked = await db.execute<DequeuedRow>(sql`
        WITH next_job AS (
          SELECT id
          FROM jobs
          WHERE status = 'queued'
            AND lower(replace(trim(job_type), ' ', '-')) IN (${typeListSql})
          ORDER BY created_at ASC
          LIMIT 1
          FOR UPDATE SKIP LOCKED
        ),
        claimed AS (
          UPDATE jobs j
          SET
            status = 'starting',
            started_at = COALESCE(j.started_at, NOW()),
            lease_token = gen_random_uuid()::text,
            lease_expires_at = NOW() + INTERVAL '5 minutes',
            leased_host_id = ${hostId},
            updated_at = NOW()
          FROM next_job nj
          WHERE j.id = nj.id
          RETURNING
            j.id,
            j.email,
            j.job_type,
            j.params,
            j.status,
            j.input_url,
            j.output_url,
            j.progress,
            j.file_size,
            j.lease_token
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
              lease_token = NULL,
              lease_expires_at = NULL,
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
              params: row.params ?? {},
              status: row.status,
              input_url: row.input_url,
              output_url: row.output_url,
              progress: row.progress ?? 0,
              lease_token: row.lease_token,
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
