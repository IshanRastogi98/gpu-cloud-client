import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { hostNodes } from "@/drizzle/schema";
import { ok, fail } from "@/types/api";
import { verifyHostTokenWithNonce } from "@/lib/jwt";
import { TUNNEL_URL_REGEX } from "@/lib/host-proxy";
import { z } from "zod";

const RegisterSchema = z.object({
  tunnelUrl: z
    .string()
    .regex(TUNNEL_URL_REGEX, "Invalid tunnel domain"),
  gpuName: z.string().optional(),
  vramMb: z.number().int().positive().optional(),
});

export async function POST(req: Request) {
  if (!(await verifyHostTokenWithNonce(req, "/api/host/register"))) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    const parsed = RegisterSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        fail("Invalid payload", 400, parsed.error.issues[0]?.message),
        { status: 400 },
      );
    }

    const { tunnelUrl, gpuName, vramMb } = parsed.data;

    await db
      .insert(hostNodes)
      .values({
        id: 1,
        tunnelUrl,
        gpuName: gpuName || "NVIDIA RTX 4090",
        vramMb: vramMb || 24576,
        status: "online",
        lastSeen: new Date(),
      })
      .onConflictDoUpdate({
        target: hostNodes.id,
        set: {
          tunnelUrl,
          gpuName: gpuName || "NVIDIA RTX 4090",
          vramMb: vramMb || 24576,
          status: "online",
          lastSeen: new Date(),
        },
      });

    return NextResponse.json(ok(null, "Host registered successfully", 200), {
      status: 200,
    });
  } catch (err) {
    logger.error(formatApiError(req, err), "[host/register]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
