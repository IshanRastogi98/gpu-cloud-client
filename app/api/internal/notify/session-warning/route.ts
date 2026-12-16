import { NextResponse } from "next/server";
import { z } from "zod";
import { ok, fail } from "@/types/api";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { containers, users } from "@/drizzle/schema";
import { and, eq } from "drizzle-orm";
import { sendWarningEmail } from "@/lib/mailer";
import { verifyScopedTokenWithNonce } from "@/lib/jwt";
import {
  HOURLY_RATE_PAISE,
  SESSION_CAP_MINUTES,
} from "@/lib/container-lifecycle";

const BodySchema = z.object({
  containerId: z.number().int(),
  reason: z.enum(["balance", "session_cap"]),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = BodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        fail("Validation failed", 400, parsed.error.issues[0]?.message),
        { status: 400 },
      );
    }

    const { containerId, reason } = parsed.data;

    if (
      !(await verifyScopedTokenWithNonce(
        req,
        String(containerId),
        "/api/internal/notify/session-warning",
      ))
    ) {
      return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
    }

    // Atomic flip prevents duplicate emails under concurrent triggers (F19)
    const flipped = await db
      .update(containers)
      .set({ warningSent: true })
      .where(
        and(
          eq(containers.id, containerId),
          eq(containers.status, "running"),
          eq(containers.warningSent, false),
        ),
      )
      .returning({
        email: containers.email,
        startedAt: containers.startedAt,
        runningAt: containers.runningAt,
      });

    const row = flipped[0];
    if (!row) {
      const [existing] = await db
        .select({ status: containers.status, warningSent: containers.warningSent })
        .from(containers)
        .where(eq(containers.id, containerId))
        .limit(1);

      if (!existing) {
        return NextResponse.json(fail("Container not found", 404), {
          status: 404,
        });
      }
      if (existing.status !== "running") {
        return NextResponse.json(
          fail("Container is not in a running state", 409),
          { status: 409 },
        );
      }
      return NextResponse.json(ok({}, "Already notified", 200), {
        status: 200,
      });
    }

    const [user] = await db
      .select({
        name: users.name,
        creditsBalancePaise: users.creditsBalancePaise,
      })
      .from(users)
      .where(eq(users.email, row.email))
      .limit(1);
    if (!user) {
      logger.warn(
        { containerId, email: row.email },
        "[notify] container references no matching user, skipping send",
      );
      return NextResponse.json(fail("User not found", 404), { status: 404 });
    }

    const startRef = row.runningAt ?? row.startedAt ?? new Date();
    const elapsedMinutes = Math.floor(
      (Date.now() - new Date(startRef).getTime()) / 60000,
    );
    const balanceMinutes = Math.floor(
      ((user.creditsBalancePaise ?? 0) / HOURLY_RATE_PAISE) * 60,
    );
    const remainingByBalance = balanceMinutes - elapsedMinutes;
    const remainingByCap = SESSION_CAP_MINUTES - elapsedMinutes;
    const minutesRemaining = Math.max(
      0,
      Math.min(remainingByBalance, remainingByCap),
    );
    const hoursRemaining = (minutesRemaining / 60).toFixed(1);

    await sendWarningEmail(
      row.email,
      user.name ?? "Developer",
      "GPU Session",
      parseFloat(hoursRemaining),
    );

    logger.info(
      { email: row.email, reason, minutesRemaining },
      "[notify/session-warning] Warning email sent",
    );
    return NextResponse.json(ok({}, "Warning email sent", 200), {
      status: 200,
    });
  } catch (err) {
    logger.error(formatApiError(req, err), "[notify/session-warning POST]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
