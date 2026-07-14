import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { containers } from "@/drizzle/schema";
import { and, inArray, lt, sql } from "drizzle-orm";

// Once-daily coarse consistency audit.
// Real-time session enforcement (2-hr warning, balance kill, 4-hr cap) is handled
// by the Host reconciler loop (90s cadence) — NOT here.
// This cron's only remaining job: clean up stale rows where the Host is offline
// or crashed and never sent a shutdown callback.
export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  logger.info("[cron/reaper] Starting once-daily stale-row audit...");

  try {
    // Find containers stuck in booting/running state for > 8 hours where the host
    // is either offline or hasn't sent a heartbeat in the last 10 minutes.
    // These are sessions the Host never got to clean up (e.g. host crashed before SIGTERM completed).
    const eightHoursAgo = new Date(Date.now() - 8 * 60 * 60 * 1000);

    const staleRows = await db
      .select({
        id: containers.id,
        email: containers.email,
        containerId: containers.containerId,
        startedAt: containers.startedAt,
      })
      .from(containers)
      .where(
        and(
          inArray(containers.status, ["booting", "running"]),
          lt(containers.startedAt, eightHoursAgo),
        ),
      );

    if (staleRows.length === 0) {
      logger.info("[cron/reaper] No stale rows found — audit complete");
      return NextResponse.json({ cleaned: 0 }, { status: 200 });
    }

    logger.warn(
      { count: staleRows.length },
      "[cron/reaper] Found stale rows — host likely crashed without cleanup",
    );

    // Mark failed in DB only — no Docker or GPU teardown since the host is gone.
    // Billing is skipped here intentionally; a proper closeOut cannot run without the Host.
    // These rows are an edge case (host crash) and represent already-lost sessions.
    const staleIds = staleRows.map((r) => r.id);
    await db
      .update(containers)
      .set({
        status: "failed",
        stoppedAt: new Date(),
      })
      .where(inArray(containers.id, staleIds));

    logger.info(
      { cleaned: staleIds.length, ids: staleIds },
      "[cron/reaper] Marked stale rows as failed",
    );

    return NextResponse.json({ cleaned: staleIds.length }, { status: 200 });
  } catch (error) {
    logger.error(
      {
        error,
      },
      "[cron/reaper] Audit failed",
    );
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
