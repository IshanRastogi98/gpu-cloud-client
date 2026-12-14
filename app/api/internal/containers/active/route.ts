import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { containers, users } from "@/drizzle/schema";
import { and, eq, inArray, sql } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { verifyHostToken } from "@/lib/jwt";
import { logger, formatApiError } from "@/lib/logger";
import { sendWarningEmail } from "@/lib/mailer";
import {
  HOURLY_RATE_PAISE,
  SESSION_CAP_MINUTES,
} from "@/lib/container-lifecycle";

const WARNING_THRESHOLD_MINUTES = 120;

export async function GET(req: Request) {
  if (!verifyHostToken(req, "/api/internal/containers/active")) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    const activeRows = await db
      .select({
        id: containers.id,
        email: containers.email,
        containerId: containers.containerId,
        gpuId: containers.gpuId,
        status: containers.status,
        startedAt: containers.startedAt,
        runningAt: containers.runningAt,
        stopRequestedAt: containers.stopRequestedAt,
        warningSent: containers.warningSent,
        userName: users.name,
        creditsBalancePaise: users.creditsBalancePaise,
      })
      .from(containers)
      .innerJoin(users, eq(users.email, containers.email))
      .where(
        and(
          eq(containers.hostId, 1),
          inArray(containers.status, ["booting", "running", "stopping"]),
        ),
      );

    const nowMs = Date.now();
    const responseItems = [];

    for (const row of activeRows) {
      let shouldStop = row.status === "stopping";
      let stopReason: string | null =
        row.status === "stopping" ? "USER_STOPPED" : null;

      if (row.status === "running" && row.runningAt) {
        const elapsedMinutes = Math.floor(
          (nowMs - new Date(row.runningAt).getTime()) / 60000,
        );
        const balance = row.creditsBalancePaise ?? 0;
        const remainingByBalance = Math.floor(
          (balance / HOURLY_RATE_PAISE) * 60 - elapsedMinutes,
        );
        const remainingByCap = SESSION_CAP_MINUTES - elapsedMinutes;
        const effectiveRemaining = Math.min(remainingByBalance, remainingByCap);

        if (effectiveRemaining <= 0) {
          shouldStop = true;
          stopReason =
            remainingByBalance < remainingByCap
              ? "BALANCE_EXHAUSTED"
              : "MAX_DURATION_EXCEEDED";
        } else if (
          effectiveRemaining <= WARNING_THRESHOLD_MINUTES &&
          !row.warningSent
        ) {
          // Atomic flip guarantees warning email is sent strictly once per container (F19)
          const flipped = await db
            .update(containers)
            .set({ warningSent: true })
            .where(
              and(eq(containers.id, row.id), eq(containers.warningSent, false)),
            )
            .returning({ id: containers.id });

          if (flipped.length > 0) {
            const hoursRemaining = Number((effectiveRemaining / 60).toFixed(1));
            try {
              await sendWarningEmail(
                row.email,
                row.userName ?? "Developer",
                "GPU Session",
                hoursRemaining,
              );
            } catch (mailErr) {
              logger.error(
                { err: mailErr, containerRowId: row.id },
                "[internal/containers/active] Failed to send warning email",
              );
            }
          }
        }
      }

      // Guard against stale stopping rows left beyond 180s if host repeatedly missed closeout
      const staleStopSeconds =
        row.status === "stopping" && row.stopRequestedAt
          ? Math.floor((nowMs - new Date(row.stopRequestedAt).getTime()) / 1000)
          : 0;

      responseItems.push({
        id: row.id,
        containerId: row.containerId,
        gpuId: row.gpuId,
        status: row.status,
        startedAt: row.startedAt ? row.startedAt.toISOString() : null,
        runningAt: row.runningAt ? row.runningAt.toISOString() : null,
        stopRequestedAt: row.stopRequestedAt
          ? row.stopRequestedAt.toISOString()
          : null,
        shouldStop,
        stopReason,
        emergencyGraceExpired: staleStopSeconds >= 180,
      });
    }

    return NextResponse.json(
      ok(
        {
          containers: responseItems,
          serverTime: new Date(nowMs).toISOString(),
        },
        "Active containers fetched",
        200,
      ),
      { status: 200 },
    );
  } catch (err) {
    logger.error(formatApiError(req, err), "[internal/containers/active]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
