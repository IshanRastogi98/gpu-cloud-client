import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { jobs } from "@/drizzle/schema";
import { sql } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { verifyCronSecret } from "@/lib/cron-auth";
import {
  supabase,
  UPLOADS_BUCKET,
  RESULTS_BUCKET,
  deleteFile,
} from "@/lib/supabase";
import { extractKeyFromUrl } from "@/lib/storage-shared";

const MAX_DELETIONS_PER_RUN = 50;
const ORPHAN_MIN_AGE_MS = 2 * 60 * 60 * 1000;
const RESULTS_ORPHAN_MIN_AGE_MS = 3 * 60 * 60 * 1000;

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

    // 4. Process async cancelled-job result cleanup outbox once presigned PUT URLs have expired (P3V3-5)
    const pendingResultCleanups = await db.execute<{
      id: number;
      email: string;
      output_url: string | null;
      result_size: number | null;
    }>(sql`
      SELECT id, email, output_url, result_size
      FROM jobs
      WHERE output_cleanup_after IS NOT NULL
        AND output_cleanup_after <= NOW()
      LIMIT ${MAX_DELETIONS_PER_RUN};
    `);

    let cleanedCancelledResults = 0;
    for (const row of pendingResultCleanups.rows) {
      if (row.output_url) {
        try {
          const key = extractKeyFromUrl(row.output_url);
          await deleteFile("results", key);
        } catch (delErr) {
          logger.warn(
            { err: delErr, jobId: row.id },
            "[cron/storage-reaper] Failed to delete cancelled job result",
          );
        }
      }

      const refundBytes = Math.max(0, Number(row.result_size ?? 0));
      await db.execute(sql`
        WITH cleared AS (
          UPDATE jobs
          SET
            output_url = NULL,
            result_size = NULL,
            output_cleanup_after = NULL,
            output_presign_expires_at = NULL,
            updated_at = NOW()
          WHERE id = ${row.id}
            AND output_cleanup_after IS NOT NULL
          RETURNING email
        )
        UPDATE storage_usage su
        SET results_used_bytes = GREATEST(0, COALESCE(su.results_used_bytes, 0) - ${refundBytes})
        FROM cleared c
        WHERE su.email = c.email
          AND ${refundBytes} > 0;
      `);
      cleanedCancelledResults++;
    }

    // 5. Exact-key orphan sweep on results/ for slow in-flight uploads or superseded retries >3h old (P3V5-5, P3V6-5)
    const validResultRows = await db.execute<{ output_url: string }>(sql`
      SELECT output_url
      FROM jobs
      WHERE output_url IS NOT NULL
        AND (
          status IN ('completed', 'queued', 'starting', 'processing', 'running')
          OR (status = 'cancelled' AND output_cleanup_after IS NOT NULL AND output_cleanup_after > NOW())
        );
    `);

    const activeResultKeys = new Set<string>();
    for (const r of validResultRows.rows) {
      try {
        activeResultKeys.add(extractKeyFromUrl(r.output_url));
      } catch {
        // Ignore unparseable legacy URL
      }
    }

    const resultCutoffMs = Date.now() - RESULTS_ORPHAN_MIN_AGE_MS;
    const orphanResultKeys: string[] = [];
    let resultCursor: string | undefined;

    if (RESULTS_BUCKET) {
      do {
        const { data, error } = await supabase.storage
          .from(RESULTS_BUCKET)
          .listV2({ prefix: "results/", limit: 100, cursor: resultCursor });

        if (error) {
          logger.warn({ error }, "[cron/storage-reaper] results listV2 warning");
          break;
        }

        const objects = data?.objects ?? [];
        for (const obj of objects) {
          if (orphanResultKeys.length >= MAX_DELETIONS_PER_RUN) break;
          if (!obj.name || obj.name.endsWith("/")) continue;

          const createdAtMs = obj.created_at
            ? new Date(obj.created_at).getTime()
            : 0;
          if (!createdAtMs || createdAtMs > resultCutoffMs) continue;

          if (!activeResultKeys.has(obj.name)) {
            orphanResultKeys.push(obj.name);
          }
        }

        resultCursor = data?.nextCursor ?? undefined;
      } while (resultCursor && orphanResultKeys.length < MAX_DELETIONS_PER_RUN);
    }

    let deletedOrphanResults = 0;
    for (const key of orphanResultKeys) {
      try {
        await deleteFile("results", key);
        deletedOrphanResults++;
      } catch (delErr) {
        logger.warn(
          { err: delErr, key },
          "[cron/storage-reaper] Failed to delete orphan result",
        );
      }
    }

    logger.info(
      {
        refundedGrants,
        deletedObjects,
        reconciledUsers: reconciled.rowCount,
        cleanedCancelledResults,
        deletedOrphanResults,
      },
      "[cron/storage-reaper] Storage reaper complete",
    );

    return NextResponse.json(
      ok(
        {
          refundedGrants,
          deletedObjects,
          reconciled: reconciled.rowCount,
          cleanedCancelledResults,
          deletedOrphanResults,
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

