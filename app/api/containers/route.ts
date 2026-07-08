import { logger } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { containers } from "@/drizzle/schema";
import { ok, fail } from "@/types/api";
import { eq, desc } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user?.email) return Response.json(fail("Unauthorized", 401), { status: 401 });

  try {
    const list = await db
      .select()
      .from(containers)
      .where(eq(containers.email, session.user.email))
      .orderBy(desc(containers.startedAt));

    const mapped = list.map(c => {
      const start = c.startedAt ? c.startedAt.getTime() : Date.now();
      const end = c.stoppedAt ? c.stoppedAt.getTime() : Date.now();
      const hoursUsed = Math.max(0, (end - start) / 3600000);
      
      return {
        id: c.id,
        containerId: c.containerId,
        tunnelUrl: c.tunnelUrl,
        status: c.status,
        startedAt: c.startedAt ? c.startedAt.toISOString() : null,
        hoursUsed,
        gpu: "NVIDIA RTX 4090", // Standard spec for this phase
        cost: hoursUsed * 0.5, // Display fake cost
        containerName: c.containerId ? `gpu-node-${c.containerId.substring(0, 8)}` : `Instance #${c.id}`,
      };
    });

    return Response.json(ok(mapped, "Fetched containers"), { status: 200 });
  } catch (err) {
    logger.error({ err }, "[containers/GET]");
    return Response.json(fail("Internal server error", 500), { status: 500 });
  }
}
