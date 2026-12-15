import { NextResponse } from "next/server";
import { getResultUploadUrl, getFinalUrl } from "@/lib/supabase";
import { logger, formatApiError } from "@/lib/logger";
import { fail, ok } from "@/types/api";
import { verifyHostTokenWithNonceIdentity } from "@/lib/jwt";
import { db } from "@/lib/db";
import { jobs } from "@/drizzle/schema";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { randomUUID } from "crypto";
import { DEFAULT_MAX_OUTPUT_MB, getMaxOutputBytes } from "@/lib/job-catalog";

const MAX_RESULTS_BYTES = getMaxOutputBytes();
// Supabase createSignedUploadUrl tokens are valid for 2 hours; pad 5m for clock skew (P3V4-2)
const SUPABASE_UPLOAD_URL_TTL_MS = (120 + 5) * 60 * 1000;

const UploadSchema = z
  .object({
    fileName: z.string().min(1),
    fileSize: z.number().int().positive().max(MAX_RESULTS_BYTES),
    leaseToken: z.string().min(1),
  })
  .strict();

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const hostAuth = await verifyHostTokenWithNonceIdentity(
    req,
    "/api/internal/jobs/:id/presign/upload",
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

    const parsed = UploadSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        fail("Invalid payload", 400, parsed.error.issues[0]?.message),
        { status: 400 },
      );
    }

    const { fileName, fileSize, leaseToken } = parsed.data;

    const rawExt =
      fileName
        .split(".")
        .pop()
        ?.toLowerCase()
        .replace(/[^a-z0-9]/g, "") ?? "";
    const ext = rawExt.slice(0, 8);
    if (ext !== "mp4" && ext !== "png") {
      return NextResponse.json(
        fail("Unsupported result file extension (expected .mp4 or .png)", 400),
        { status: 400 },
      );
    }

    // Minimal non-racing preflight (no volatile quota projection — CTE is sole quota authority, P3V9-1)
    const [preflight] = await db
      .select({
        email: jobs.email,
        status: jobs.status,
        leaseToken: jobs.leaseToken,
        leasedHostId: jobs.leasedHostId,
      })
      .from(jobs)
      .where(eq(jobs.id, jobId))
      .limit(1);

    if (!preflight) {
      return NextResponse.json(fail("Job not active for upload", 404), {
        status: 404,
      });
    }
    if (
      preflight.status !== "processing" ||
      preflight.leaseToken === null ||
      preflight.leaseToken !== leaseToken ||
      preflight.leasedHostId !== hostId
    ) {
      return NextResponse.json(
        fail("Lease expired, reclaimed, or job not processing", 409),
        { status: 409 },
      );
    }

    // Sign before DB commit with unique presignOpId; signing failures leave DB untouched (P3V8-1)
    const presignOpId = randomUUID();
    const key = `results/${preflight.email}/${jobId}/${leaseToken}-${presignOpId}.${ext}`;
    const signedUrl = await getResultUploadUrl(key);
    const finalUrl = getFinalUrl(key, "results");
    const expiresAtIso = new Date(
      Date.now() + SUPABASE_UPLOAD_URL_TTL_MS,
    ).toISOString();

    const leaseMatchSql = sql`(lease_token = ${leaseToken} AND leased_host_id = ${hostId})`;

    // Dependency-ordered atomic CTE: pre (FOR UPDATE) -> res (quota) -> upd (jobs) (P3V7-1, P3V8-3, P3V9-2)
    const cteResult = await db.execute<{
      job_matched: boolean;
      quota_ok: boolean;
      updated: boolean;
    }>(sql`
      WITH pre AS (
        SELECT id, email, result_size
        FROM jobs
        WHERE id = ${jobId}
          AND status = 'processing'
          AND ${leaseMatchSql}
        FOR UPDATE
      ),
      existing_user_reserved AS (
        SELECT COALESCE(SUM(GREATEST(0, COALESCE(j.result_size, 0))), 0)::bigint AS total
        FROM jobs j, pre p
        WHERE lower(j.email) = lower(p.email)
          AND j.id <> p.id
          AND j.result_size IS NOT NULL
          AND j.result_size > 0
          AND (
            j.status IN ('queued', 'starting', 'processing', 'running', 'completed')
            OR (j.status = 'cancelled' AND j.output_cleanup_after IS NOT NULL)
          )
      ),
      res AS (
        INSERT INTO storage_usage (email, uploads_used_bytes, results_used_bytes, general_used_bytes)
        SELECT
          p.email,
          0,
          GREATEST(0, COALESCE(eur.total, 0) + ${fileSize}),
          0
        FROM pre p
        LEFT JOIN existing_user_reserved eur ON true
        LEFT JOIN storage_usage cur ON cur.email = p.email
        WHERE cur.email IS NOT NULL
          OR GREATEST(0, COALESCE(eur.total, 0) + ${fileSize}) <= ${MAX_RESULTS_BYTES}
        ON CONFLICT (email) DO UPDATE
          SET results_used_bytes = GREATEST(
            0,
            COALESCE(storage_usage.results_used_bytes, 0) + (${fileSize} - COALESCE((SELECT result_size FROM pre), 0))
          )
          WHERE COALESCE(storage_usage.results_used_bytes, 0) + (${fileSize} - COALESCE((SELECT result_size FROM pre), 0)) <= ${MAX_RESULTS_BYTES}
        RETURNING storage_usage.email
      ),
      upd AS (
        UPDATE jobs j
        SET
          output_url = ${finalUrl},
          result_size = ${fileSize},
          output_presign_expires_at = ${expiresAtIso}::timestamptz,
          updated_at = NOW()
        FROM res r, pre p
        WHERE j.id = p.id
        RETURNING j.id
      )
      SELECT
        EXISTS(SELECT 1 FROM pre) AS job_matched,
        EXISTS(SELECT 1 FROM res) AS quota_ok,
        EXISTS(SELECT 1 FROM upd) AS updated;
    `);

    const outcome = cteResult.rows[0];
    if (!outcome?.job_matched) {
      return NextResponse.json(
        fail("Lease expired, reclaimed, or job no longer processing", 409),
        { status: 409 },
      );
    }

    if (!outcome.quota_ok || !outcome.updated) {
      return NextResponse.json(
        fail(
          `Results storage quota exceeded (${process.env.MAX_RESULTS_MB ?? DEFAULT_MAX_OUTPUT_MB}MB)`,
          413,
        ),
        { status: 413 },
      );
    }

    return NextResponse.json(
      ok({ signedUrl, outputUrl: finalUrl, key }, "Upload URL ready", 200),
      { status: 200 },
    );
  } catch (err) {
    logger.error(formatApiError(req, err), "[internal/jobs/presign/upload]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
