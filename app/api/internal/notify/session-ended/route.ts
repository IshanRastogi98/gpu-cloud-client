import { NextResponse } from "next/server";
import { z } from "zod";
import { ok, fail } from "@/types";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { users, containers } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { sendSessionEndedEmail } from "@/lib/mailer";

const BodySchema = z.object({
  containerId: z.number().int(), // reference only -- everything else is derived server-side
  reason: z.enum(["balance", "session_cap", "manual", "crash_reconciled"]),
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

    // Scope the token to THIS specific container, same pattern as /containers/:id/stop --
    // not a blanket "Host can call this action for anyone" capability.
    const { verifyScopedToken } = await import("@/lib/jwt");

    if (
      !verifyScopedToken(
        req,
        String(containerId),
        "/api/internal/notify/session-ended",
      )
    ) {
      return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
    }

    // Derive email from the authoritative row -- never trust a caller-supplied
    // email directly, same reasoning as the presign-broker fix (§9.5).
    const [row] = await db
      .select({
        email: containers.email,
        status: containers.status,
        notifiedAt: containers.sessionEndedNotifiedAt,
      })
      .from(containers)
      .where(eq(containers.id, containerId))
      .limit(1);

    if (!row) {
      return NextResponse.json(fail("Container not found", 404), {
        status: 404,
      });
    }
    if (!["stopped", "failed"].includes(row.status!)) {
      return NextResponse.json(
        fail("Container is not in a terminal state yet", 409),
        { status: 409 },
      );
    }
    if (row.notifiedAt) {
      return NextResponse.json(ok({}, "Already notified", 200), {
        status: 200,
      }); // idempotent no-op, safe to retry
    }

    const [user] = await db
      .select({ name: users.name })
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

    await sendSessionEndedEmail(row.email, user.name, reason);
    await db
      .update(containers)
      .set({ sessionEndedNotifiedAt: new Date() })
      .where(eq(containers.id, containerId));

    logger.info(
      { containerId, email: row.email, reason },
      "[notify/session-ended] sent",
    );
    return NextResponse.json(ok({}, "Session-ended email sent", 200), {
      status: 200,
    });
  } catch (err) {
    logger.error(formatApiError(req, err), "[notify/session-ended POST]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
