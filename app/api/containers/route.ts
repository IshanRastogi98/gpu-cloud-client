import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { containers, hostNodes } from "@/drizzle/schema";
import { ok, fail } from "@/types/api";
import { eq, desc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { normalizeEmail } from "@/lib/user";

const HOURLY_RATE_PAISE = 2500;

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.email)
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });

  try {
    const email = normalizeEmail(session.user.email);
    const list = await db
      .select({
        container: containers,
        hostGpuName: hostNodes.gpuName,
      })
      .from(containers)
      .leftJoin(hostNodes, eq(containers.hostId, hostNodes.id))
      .where(eq(containers.email, email))
      .orderBy(desc(containers.startedAt));

    const mapped = list.map(({ container: c, hostGpuName }) => {
      const start = c.startedAt ? c.startedAt.getTime() : Date.now();
      const end = c.stoppedAt ? c.stoppedAt.getTime() : Date.now();
      const hoursUsed = Math.max(0, (end - start) / 3600000);

      return {
        id: c.id,
        email: c.email,
        containerId: c.containerId,
        tunnelUrl: c.tunnelUrl,
        jupyterToken: c.jupyterToken,
        status: c.status,
        startedAt: c.startedAt ? c.startedAt.toISOString() : null,
        stoppedAt: c.stoppedAt ? c.stoppedAt.toISOString() : null,
        warningSent: c.warningSent,
        hoursUsed,
        gpu: hostGpuName?.trim() || "Unknown Compute Node",
        cost: hoursUsed * HOURLY_RATE_PAISE,
        containerName: c.containerId
          ? `gpu-node-${c.containerId.substring(0, 8)}`
          : `Instance #${c.id}`,
      };
    });

    return NextResponse.json(ok(mapped, "Fetched containers"), { status: 200 });
  } catch (err) {
    logger.error(formatApiError(req, err), "[containers/GET]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
