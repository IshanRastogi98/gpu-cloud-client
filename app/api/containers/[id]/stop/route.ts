import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { containers, users } from "@/drizzle/schema";
import { ok, fail } from "@/types/api";
import { eq, and } from "drizzle-orm";
import axios from "axios";
import { getOnlineHostUrl } from "@/lib/host-proxy";
import { mintScopedToken } from "@/lib/jwt";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.email)
    return Response.json(fail("Unauthorized", 401), { status: 401 });

  try {
    const { id: containerId } = await params;

    const [container] = await db
      .select()
      .from(containers)
      .where(
        and(
          eq(containers.containerId, containerId),
          eq(containers.email, session.user.email),
        ),
      )
      .limit(1);

    if (!container)
      return Response.json(fail("Container not found", 404), { status: 404 });
    if (container.status !== "running")
      return Response.json(fail("Container is not running", 400), {
        status: 400,
      });

    const hostUrl = await getOnlineHostUrl();
    if (hostUrl) {
      try {
        const token = mintScopedToken(containerId, "stop", 60);
        await axios.post(
          `${hostUrl}/containers/${containerId}/stop`,
          {},
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );
      } catch (err: any) {
        // Even if host fails (e.g. Host crash/offline), we still want to mark it stopped in DB to stop billing
        logger.error(
          {
            err,
          },
          "[containers/stop] Host API failed to stop. Proceeding to mark stopped anyway to halt billing.",
        );
      }
    } else {
      logger.warn(
        { containerId },
        "[containers/stop] No host online to stop physical container, but marking stopped in DB.",
      );
    }

    // Mark as stopped
    const stoppedAt = new Date();
    await db
      .update(containers)
      .set({ status: "stopped", stoppedAt })
      .where(eq(containers.id, container.id));

    // Calculate compute minutes billed
    const startedAt = container.startedAt || new Date();
    const minutes = Math.max(
      1,
      Math.ceil((stoppedAt.getTime() - startedAt.getTime()) / 60000),
    );

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, session.user.email))
      .limit(1);
    await db
      .update(users)
      .set({ usedComputeMinutes: (user.usedComputeMinutes || 0) + minutes })
      .where(eq(users.email, session.user.email));

    return Response.json(ok(null, "Container stopped", 200), { status: 200 });
  } catch (err) {
    logger.error(
      {
        err,
      },
      "[containers/stop]",
    );
    return Response.json(fail("Internal server error", 500), { status: 500 });
  }
}
