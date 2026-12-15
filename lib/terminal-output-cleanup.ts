import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

export interface FinalizeCleanupOptions {
  jobId: number;
  claimedOutputUrl: string | null;
  measuredBytes?: number | null;
  requireHostId?: number;
  requireTerminalStatus?: boolean;
  clearPresignExpiresAt?: boolean;
}

/**
 * Atomically captures pre-update `result_size` under `FOR UPDATE`, clears output
 * fields & cleanup claim on `jobs`, and decrements `storage_usage.results_used_bytes`
 * strictly once inside a single SQL statement (Rev4/Rev5/Rev7 P5-1).
 */
export async function finalizeClaimedOutputCleanup({
  jobId,
  claimedOutputUrl,
  measuredBytes = 0,
  requireHostId,
  requireTerminalStatus = false,
  clearPresignExpiresAt = false,
}: FinalizeCleanupOptions): Promise<{ cleaned: boolean; decrementedBytes: number }> {
  const statusCond = requireTerminalStatus
    ? sql`AND status IN ('failed', 'cancelled')`
    : sql``;
  const hostCond =
    requireHostId !== undefined
      ? sql`AND leased_host_id = ${requireHostId}`
      : sql``;
  const urlCond =
    claimedOutputUrl !== null
      ? sql`AND output_url = ${claimedOutputUrl}`
      : sql`AND output_url IS NULL`;
  const presignSet = clearPresignExpiresAt
    ? sql`, output_presign_expires_at = NULL`
    : sql``;
  const fallbackBytes = Math.max(0, Number(measuredBytes ?? 0));

  const res = await db.execute<{
    dec_bytes: number;
  }>(sql`
    WITH old AS (
      SELECT id, email, result_size
      FROM jobs
      WHERE id = ${jobId}
        ${statusCond}
        ${hostCond}
        ${urlCond}
        AND output_cleanup_after IS NOT NULL
      FOR UPDATE
    ),
    cleared AS (
      UPDATE jobs j
      SET
        output_url = NULL,
        result_size = NULL,
        output_cleanup_after = NULL
        ${presignSet},
        updated_at = NOW()
      FROM old
      WHERE j.id = old.id
      RETURNING
        old.email AS email,
        GREATEST(0, COALESCE(old.result_size, ${fallbackBytes}, 0))::bigint AS dec_bytes
    ),
    quota_dec AS (
      UPDATE storage_usage su
      SET results_used_bytes = GREATEST(0, COALESCE(su.results_used_bytes, 0) - c.dec_bytes)
      FROM cleared c
      WHERE lower(su.email) = lower(c.email)
        AND c.dec_bytes > 0
      RETURNING su.email
    )
    SELECT dec_bytes FROM cleared;
  `);

  const row = res.rows[0];
  if (!row) {
    return { cleaned: false, decrementedBytes: 0 };
  }
  return { cleaned: true, decrementedBytes: Number(row.dec_bytes ?? 0) };
}

