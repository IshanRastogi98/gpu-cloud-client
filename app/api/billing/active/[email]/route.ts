import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { containers } from "@/drizzle/schema";
import { eq, and } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import type { ActiveBilling } from "@/types/billing";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ email: string }> },
) {
  const session = await auth();
  if (!session?.user?.email)
    return Response.json(fail("Unauthorized", 401), { status: 401 });

  const { email } = await params;
  if (session.user.email !== decodeURIComponent(email)) {
    return Response.json(fail("Forbidden", 403), { status: 403 });
  }

  try {
    const rows = await db
      .select()
      .from(containers)
      .where(
        and(
          eq(containers.email, decodeURIComponent(email)),
          eq(containers.status, "running"),
        ),
      );

    const data: ActiveBilling[] = rows.map((r) => {
      const start = r.startedAt ? r.startedAt.getTime() : Date.now();
      const end = r.stoppedAt ? r.stoppedAt.getTime() : Date.now();
      const hoursUsed = Math.max(0, (end - start) / 3600000);
      return {
        container: r.containerId
          ? `gpu-node-${r.containerId.substring(0, 8)}`
          : `Instance #${r.id}`,
        gpu: "NVIDIA RTX 4090",
        hours: hoursUsed,
        rate: 0.5,
        bill: hoursUsed * 0.5,
        status: r.status ?? "running",
      };
    });

    return Response.json(ok(data, "Active billing fetched"), { status: 200 });
  } catch (err) {
    logger.error(
      {
        err,
      },
      "[billing/active]",
    );
    return Response.json(fail("Internal server error", 500), { status: 500 });
  }
}
