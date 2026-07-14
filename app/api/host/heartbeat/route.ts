import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { hostNodes } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { z } from "zod";

const Schema = z.object({ tunnelUrl: z.string().url() });

export async function POST(req: Request) {
  const { verifyHostToken } = await import("@/lib/jwt");
  if (!verifyHostToken(req, "/api/host/heartbeat")) {
    return Response.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success)
      return Response.json(fail("Invalid payload", 400), { status: 400 });

    await db
      .update(hostNodes)
      .set({
        tunnelUrl: parsed.data.tunnelUrl,
        status: "online",
        lastSeen: new Date(),
      })
      .where(eq(hostNodes.status, "online"));

    return Response.json(ok(null, "Heartbeat received"), { status: 200 });
  } catch (err) {
    logger.error(
      {
        err,
      },
      "[host/heartbeat]",
    );
    return Response.json(fail("Internal server error", 500), { status: 500 });
  }
}
