import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { hostNodes } from "@/drizzle/schema";
import { ok, fail } from "@/types/api";
import { z } from "zod";

const Schema = z.object({
  tunnelUrl: z.string().url(),
  gpuName: z.string().optional(),
  vramMb: z.number().int().optional(),
});

export async function POST(req: Request) {
  const { verifyHostToken } = await import("@/lib/jwt");
  if (!verifyHostToken(req, "/api/host/register")) {
    return Response.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success)
      return Response.json(fail("Invalid payload", 400), { status: 400 });

    const { tunnelUrl, gpuName, vramMb } = parsed.data;

    // Mark all existing nodes offline first, then upsert this one
    await db.update(hostNodes).set({ status: "offline" });
    await db
      .insert(hostNodes)
      .values({
        tunnelUrl,
        gpuName,
        vramMb,
        status: "online",
        lastSeen: new Date(),
      });

    return Response.json(ok(null, "Host registered"), { status: 200 });
  } catch (err) {
    logger.error(
      {
        err,
      },
      "[host/register]",
    );
    return Response.json(fail("Internal server error", 500), { status: 500 });
  }
}
