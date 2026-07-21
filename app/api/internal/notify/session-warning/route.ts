import { NextResponse } from "next/server";
import { z } from "zod";
import { ok, fail } from "@/types";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { containers, users } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { sendWarningEmail } from "@/lib/mailer";

const BodySchema = z.object({
  containerId: z.number().int(),
  reason: z.enum(["balance", "session_cap"]),
});

const SESSION_CAP_MINUTES = 240;
const HOURLY_RATE_PAISE = 2500; // ₹25/hr in paise; must match reconciler.service.ts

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

    const { verifyScopedToken } = await import("@/lib/jwt");
    if (
      !verifyScopedToken(
        req,
        String(containerId),
        "/api/internal/notify/session-warning",
      )
    ) {
      return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
    }
    //

    // Derive email from the authoritative row -- never trust a caller-supplied
    // email directly, same reasoning as the presign-broker fix (§9.5).
    const [row] = await db
      .select({
        email: containers.email,
        status: containers.status,
        startedAt: containers.startedAt, // needed for elapsed time
        warningSent: containers.warningSent,
      })
      .from(containers)
      .where(eq(containers.id, containerId))
      .limit(1);

    if (!row) {
      return NextResponse.json(fail("Container not found", 404), {
        status: 404,
      });
    }
    if (row.status !== "running") {
      return NextResponse.json(
        fail("Container is not in a running state", 409),
        { status: 409 },
      );
    }
    if (row.warningSent) {
      return NextResponse.json(ok({}, "Already notified", 200), {
        status: 200,
      }); // idempotent no-op, safe to retry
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

    // Same live calculation as the reconciler's enforceSessionLimits (§5D) --
    // this MUST mirror that function exactly, or the email and the actual
    // cutoff can disagree.
    const elapsedMinutes = Math.floor(
      (Date.now() - new Date(row.startedAt!).getTime()) / 60000,
    );
    const balanceMinutes = Math.floor(
      (user.creditsBalancePaise! / HOURLY_RATE_PAISE) * 60,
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
    // Mark as notified so retries do not send duplicates
    await db
      .update(containers)
      .set({ warningSent: true })
      .where(eq(containers.id, containerId));

    logger.info(
      { email: row.email, reason, minutesRemaining },
      "[notify/session-warning] Warning email sent",
    );
    return NextResponse.json(ok({}, "Warning email sent", 200), {
      status: 200,
    });
  } catch (err) {
    logger.error(
      {
        err,
      },
      "[notify/session-warning POST]",
    );
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
