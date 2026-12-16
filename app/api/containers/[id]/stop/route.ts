import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { containers } from "@/drizzle/schema";
import { ok, fail } from "@/types/api";
import { eq, and, inArray, sql } from "drizzle-orm";
import axios from "axios";
import { getOnlineHostUrl } from "@/lib/host-proxy";
import { mintScopedToken } from "@/lib/jwt";
import { closeOutContainerInDb } from "@/lib/container-lifecycle";
import { normalizeEmail } from "@/lib/user";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    const { id: containerId } = await params;
    const email = normalizeEmail(session.user.email);

    const [container] = await db
      .select()
      .from(containers)
      .where(
        and(
          eq(containers.containerId, containerId),
          eq(containers.email, email),
        ),
      )
      .limit(1);

    if (!container) {
      return NextResponse.json(fail("Container not found", 404), {
        status: 404,
      });
    }
    if (container.status !== "running" && container.status !== "stopping") {
      return NextResponse.json(fail("Container is not running", 400), {
        status: 400,
      });
    }

    // Preserve first stop_requested_at across repeated stop clicks (F12)
    await db
      .update(containers)
      .set({
        status: "stopping",
        stopRequestedAt: sql`COALESCE(${containers.stopRequestedAt}, NOW())`,
      })
      .where(
        and(
          eq(containers.id, container.id),
          inArray(containers.status, ["running", "stopping"]),
        ),
      );

    const hostUrl = await getOnlineHostUrl();
    if (!hostUrl) {
      logger.warn(
        { containerId },
        "[containers/stop] No online host; leaving container in stopping state for reconciler",
      );
      return NextResponse.json(
        ok(
          { status: "stopping" },
          "Stop requested; host offline, teardown pending reconciliation",
          202,
        ),
        { status: 202 },
      );
    }

    try {
      const token = mintScopedToken(containerId, "stop", 60);
      await axios.post(
        `${hostUrl}/containers/${containerId}/stop`,
        {},
        {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 8000,
        },
      );
    } catch (err) {
      logger.warn(
        { err: formatApiError(req, err), containerId },
        "[containers/stop] Host teardown timed out or failed; keeping stopping state",
      );
      return NextResponse.json(
        ok(
          { status: "stopping" },
          "Stop requested; container teardown is in progress",
          202,
        ),
        { status: 202 },
      );
    }

    const closeout = await closeOutContainerInDb(
      container.id,
      "USER_STOPPED",
      1,
    );
    if (!closeout.success) {
      return NextResponse.json(
        fail("Failed to finalize container billing", 500),
        { status: 500 },
      );
    }

    return NextResponse.json(ok(null, "Container stopped successfully", 200), {
      status: 200,
    });
  } catch (err) {
    logger.error(formatApiError(req, err), "[containers/stop]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
