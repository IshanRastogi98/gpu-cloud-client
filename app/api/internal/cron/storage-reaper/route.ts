import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { jobs } from "@/drizzle/schema";
import { sql } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { verifyCronSecret } from "@/lib/cron-auth";
import { supabase, UPLOADS_BUCKET, deleteFile } from "@/lib/supabase";

const MAX_DELETIONS_PER_RUN = 50;
const ORPHAN_MIN_AGE_MS = 2 * 60 * 60 * 1000;

export async function GET(req: Request) {
  if (!verifyCronSecret(req)) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    // 1. Refund abandoned unconsumed upload_grants that have expired (F8)
    const expiredRefund = await db.execute<{
      refunded_grants: number;
    }>(sql`
      WITH expired AS (
        DELETE FROM upload_grants
        WHERE consumed_at IS NULL
          AND expires_at < NOW()
        RETURNING email, claimed_size_bytes
      ),
      per_user AS (
        SELECT email, SUM(claimed_size_bytes) AS refund_bytes, COUNT(*)::integer AS cnt
        FROM expired
        GROUP BY email
      ),
      updated_usage AS (
        UPDATE storage_usage su
        SET uploads_used_bytes = GREATEST(0, COALESCE(su.uploads_used_bytes, 0) - pu.refund_bytes)
        FROM per_user pu
        WHERE su.email = pu.email
      )
      SELECT COALESCE(SUM(cnt), 0)::integer AS refunded_grants FROM per_user;
    `);
    const refundedGrants = expiredRefund.rows[0]?.refunded_grants ?? 0;

    // 2. Paginated cursor-based Supabase scan for unreferenced objects older than 2 hours
    const referencedRows = await db
      .select({ inputUrl: jobs.inputUrl })
      .from(jobs);
    const referencedUrls = referencedRows
      .map((r) => r.inputUrl)
      .filter((u): u is string => typeof u === "string" && u.length > 0);

    const cutoffMs = Date.now() - ORPHAN_MIN_AGE_MS;
    const orphanKeys: string[] = [];
    let cursor: string | undefined;

    do {
      const { data, error } = await supabase.storage
        .from(UPLOADS_BUCKET)
        .listV2({ prefix: "uploads/", limit: 100, cursor });

      if (error) {
        logger.warn({ error }, "[cron/storage-reaper] listV2 warning");
        break;
      }

      const objects = data?.objects ?? [];
      for (const obj of objects) {
        if (orphanKeys.length >= MAX_DELETIONS_PER_RUN) break;
        if (!obj.name || obj.name.endsWith("/")) continue;

        const createdAtMs = obj.created_at ? new Date(obj.created_at).getTime() : 0;
        if (!createdAtMs || createdAtMs > cutoffMs) continue;

        const isReferenced = referencedUrls.some((url) =>
          url.includes(obj.name),
        );
        if (!isReferenced) {
          orphanKeys.push(obj.name);
        }
      }

      cursor = data?.nextCursor ?? undefined;
    } while (cursor && orphanKeys.length < MAX_DELETIONS_PER_RUN);

    // Dry-run audit log before executing capped deletions
    logger.info(
      { candidateCount: orphanKeys.length, candidates: orphanKeys },
      "[cron/storage-reaper] Orphan deletion audit",
    );

    let deletedObjects = 0;
    for (const key of orphanKeys) {
      try {
        await deleteFile("uploads", key);
        deletedObjects++;
      } catch (delErr) {
        logger.warn(
          { err: delErr, key },
          "[cron/storage-reaper] Failed to delete orphan",
        );
      }
    }

    // 3. Reconcile storage_usage.uploads_used_bytes to active jobs + active unexpired grants
    const reconciled = await db.execute(sql`
      WITH active_jobs AS (
        SELECT email, COALESCE(SUM(COALESCE(file_size, 0)), 0) AS total
        FROM jobs
        WHERE status IN ('queued', 'starting', 'processing', 'running')
          AND input_deleted_at IS NULL
        GROUP BY email
      ),
      active_grants AS (
        SELECT email, COALESCE(SUM(claimed_size_bytes), 0) AS total
        FROM upload_grants
        WHERE consumed_at IS NULL
          AND expires_at > NOW()
        GROUP BY email
      ),
      expected AS (
        SELECT
          su.email,
          COALESCE(aj.total, 0) + COALESCE(ag.total, 0) AS expected_bytes
        FROM storage_usage su
        LEFT JOIN active_jobs aj ON aj.email = su.email
        LEFT JOIN active_grants ag ON ag.email = su.email
      )
      UPDATE storage_usage su
      SET uploads_used_bytes = e.expected_bytes
      FROM expected e
      WHERE su.email = e.email
        AND COALESCE(su.uploads_used_bytes, 0) <> e.expected_bytes;
    `);

    logger.info(
      {
        refundedGrants,
        deletedObjects,
        reconciledUsers: reconciled.rowCount,
      },
      "[cron/storage-reaper] Storage reaper complete",
    );

    return NextResponse.json(
      ok(
        {
          refundedGrants,
          deletedObjects,
          reconciled: reconciled.rowCount,
        },
        "Storage reaper completed",
        200,
      ),
      { status: 200 },
    );
  } catch (err) {
    logger.error(formatApiError(req, err), "[cron/storage-reaper]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}

