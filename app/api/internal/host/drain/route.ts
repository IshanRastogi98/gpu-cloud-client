import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { verifyHostTokenWithNonceIdentity } from "@/lib/jwt";

export async function POST(req: Request) {
  const hostAuth = await verifyHostTokenWithNonceIdentity(
    req,
    "/api/internal/host/drain",
  );
  if (!hostAuth.ok) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }
  const authenticatedHostId = hostAuth.hostId;

  try {
    // Reject caller-supplied hostId mismatches if diagnostic body is sent
    const rawText = await req.text();
    if (rawText.trim().length > 0) {
      let body: unknown;
      try {
        body = JSON.parse(rawText);
      } catch {
        return NextResponse.json(fail("Invalid JSON body", 400), {
          status: 400,
        });
      }
      if (
        body &&
        typeof body === "object" &&
        "hostId" in body &&
        (body as { hostId?: unknown }).hostId !== undefined &&
        Number((body as { hostId?: unknown }).hostId) !== authenticatedHostId
      ) {
        return NextResponse.json(
          fail("Forbidden: hostId mismatch with host credentials", 403),
          { status: 403 },
        );
      }
    }

    const now = new Date();
    const nowIso = now.toISOString();

    // Single-statement CTE keeps host offline transition and owned-job drain atomic on neon-http
    const drainResult = await db.execute<{ id: number }>(sql`
      WITH host_down AS (
        UPDATE host_nodes
        SET
          status = 'offline',
          last_seen = ${nowIso}::timestamptz
        WHERE id = ${authenticatedHostId}
        RETURNING id
      ),
      requeued AS (
        UPDATE jobs
        SET
          accumulated_compute_seconds = accumulated_compute_seconds + CASE
            WHEN compute_started_at IS NOT NULL THEN
              GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (
                LEAST(${nowIso}::timestamptz, COALESCE(last_heartbeat_at, compute_started_at)) - compute_started_at
              ))))::integer
            ELSE 0
          END,
          status = 'queued',
          attempts = attempts + 1,
          lease_token = NULL,
          lease_expires_at = NULL,
          leased_host_id = NULL,
          last_heartbeat_at = NULL,
          compute_started_at = NULL,
          compute_mode = NULL,
          effective_rate_paise = NULL,
          updated_at = ${nowIso}::timestamptz
        WHERE leased_host_id = ${authenticatedHostId}
          AND status IN ('starting', 'processing')
          AND (EXISTS (SELECT 1 FROM host_down) OR TRUE)
        RETURNING id
      )
      SELECT id FROM requeued;
    `);
    const drainOutcome = drainResult.rows.map((r) => r.id);

    logger.info(
      { hostId: authenticatedHostId, requeuedCount: drainOutcome.length },
      "[internal/host/drain] Host marked offline and owned active jobs atomically drained",
    );

    return NextResponse.json(
      ok(
        { requeuedJobIds: drainOutcome },
        "Host drained successfully",
        200,
      ),
      { status: 200 },
    );
  } catch (err) {
    logger.error(formatApiError(req, err), "[internal/host/drain]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
