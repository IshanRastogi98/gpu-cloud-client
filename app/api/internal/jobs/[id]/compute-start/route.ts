import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { ok, fail } from "@/types/api";
import { verifyHostTokenWithNonceIdentity } from "@/lib/jwt";
import { HOURLY_RATE_PAISE } from "@/lib/container-lifecycle";
import { computeEffectiveRatePaise } from "@/lib/job-catalog";
import { sql } from "drizzle-orm";
import { z } from "zod";

const ComputeStartSchema = z
  .object({
    leaseToken: z.string().min(1),
    computeMode: z.enum(["gpu", "cpu"]),
  })
  .strict();

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const hostAuth = await verifyHostTokenWithNonceIdentity(
    req,
    "/api/internal/jobs/:id/compute-start",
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

    const parsed = ComputeStartSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        fail("Validation failed", 400, parsed.error.issues[0]?.message),
        { status: 400 },
      );
    }

    const { leaseToken, computeMode } = parsed.data;
    const effectiveRatePaise = computeEffectiveRatePaise(
      HOURLY_RATE_PAISE,
      computeMode,
    );

    const updated = await db.execute<{
      id: number;
      status: string;
      compute_started_at: string;
      effective_rate_paise: number;
    }>(sql`
      UPDATE jobs
      SET
        status = 'processing',
        compute_started_at = COALESCE(compute_started_at, NOW()),
        last_heartbeat_at = NOW(),
        lease_expires_at = NOW() + INTERVAL '5 minutes',
        compute_mode = ${computeMode},
        effective_rate_paise = COALESCE(effective_rate_paise, ${effectiveRatePaise}),
        updated_at = NOW()
      WHERE id = ${jobId}
        AND lease_token = ${leaseToken}
        AND leased_host_id = ${hostId}
        AND status IN ('starting', 'processing')
      RETURNING id, status, compute_started_at, effective_rate_paise;
    `);

    const row = updated.rows[0];
    if (!row) {
      return NextResponse.json(
        fail("Job lease expired, reclaimed, or cancelled", 409),
        { status: 409 },
      );
    }

    return NextResponse.json(
      ok(
        {
          jobId: row.id,
          computeMode,
          effectiveRatePaise: row.effective_rate_paise,
        },
        "Compute started",
        200,
      ),
      { status: 200 },
    );
  } catch (err) {
    logger.error(formatApiError(req, err), "[internal/jobs/compute-start]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}

