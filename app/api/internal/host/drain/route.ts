import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { hostNodes, jobs } from "@/drizzle/schema";
import { eq, inArray, sql } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { verifyHostTokenWithNonce } from "@/lib/jwt";

export async function POST(req: Request) {
  if (!(await verifyHostTokenWithNonce(req, "/api/internal/host/drain"))) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    await db
      .update(hostNodes)
      .set({ status: "offline", lastSeen: new Date() })
      .where(eq(hostNodes.id, 1));

    // Requeue active batch jobs without deleting inputs so they resume on next host boot (F15)
    const requeued = await db
      .update(jobs)
      .set({
        status: "queued",
        attempts: sql`${jobs.attempts} + 1`,
        updatedAt: new Date(),
      })
      .where(inArray(jobs.status, ["starting", "processing"]))
      .returning({ id: jobs.id });

    logger.info(
      { requeuedCount: requeued.length },
      "[internal/host/drain] Host marked offline and active jobs requeued",
    );

    return NextResponse.json(
      ok(
        { requeuedJobIds: requeued.map((j) => j.id) },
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

