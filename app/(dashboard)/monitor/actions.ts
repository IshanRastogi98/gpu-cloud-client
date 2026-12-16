"use server";

import { hostNodes } from "@/drizzle/schema";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { mintScopedToken } from "@/lib/jwt";
import { isValidTunnelUrl } from "@/lib/host-proxy";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { ApiResponse, fail, ok } from "@/types";
import { HostNode } from "@/types/host_nodes";
import { desc } from "drizzle-orm";

export async function getHostsList(): Promise<ApiResponse<HostNode[]>> {
  const session = await auth();
  if (!session?.user?.email) {
    return fail("Unauthorized", 401);
  }

  try {
    const hostRows = await db
      .select()
      .from(hostNodes)
      .orderBy(desc(hostNodes.id));
    if (hostRows.length === 0) {
      return fail("No hosts found", 404);
    }
    return ok<HostNode[]>(
      hostRows as HostNode[],
      "Hosts fetched successfully",
      200,
    );
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Error fetching hosts";
    return fail(msg, 500);
  }
}

export async function refreshHostStatus(
  tunnelUrl: string,
): Promise<ApiResponse<Record<string, unknown>>> {
  const session = await auth();
  if (!session?.user?.email) {
    return fail("Unauthorized", 401);
  }

  try {
    if (!isValidTunnelUrl(tunnelUrl)) {
      return fail("Invalid host tunnel URL", 400);
    }

    const { hostHttp } = await import("@/lib/host");

    const healthRes = await hostHttp.get(`${tunnelUrl}/health`);
    const okStatus =
      healthRes.data?.status === "ok" || healthRes.data?.ok === true;

    const systemRes = await hostHttp.get(`${tunnelUrl}/system/`, {
      headers: {
        Authorization: `Bearer ${mintScopedToken(null, "/system/info")}`,
      },
    });
    const systemData = systemRes.data?.data;

    const gpuInfoRes = await hostHttp.get(`${tunnelUrl}/gpu/info`, {
      headers: {
        Authorization: `Bearer ${mintScopedToken(null, "gpu/info")}`,
      },
    });
    const gpuAvailRes = await hostHttp.get(`${tunnelUrl}/gpu/available`, {
      headers: {
        Authorization: `Bearer ${mintScopedToken(null, "gpu/available")}`,
      },
    });

    let gpuInfo = null;
    let gpuAvailable = false;
    if (gpuInfoRes.status === 200 && gpuAvailRes.status === 200) {
      gpuInfo = gpuInfoRes.data?.data;
      gpuAvailable = gpuAvailRes.data?.data?.available ?? false;
    }

    let containers = null;
    try {
      const containersRes = await hostHttp.get(`${tunnelUrl}/containers`, {
        headers: {
          Authorization: `Bearer ${mintScopedToken(null, "list")}`,
        },
      });
      if (containersRes.status === 200) {
        containers = containersRes.data?.data?.containers ?? [];
      }
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response
        ?.status;
      if (status !== 501) {
        logger.warn({ err }, "[monitor] Error fetching containers");
      }
    }

    return ok(
      {
        ok: okStatus,
        system: systemData,
        gpuInfo,
        gpuAvailable,
        containers,
      },
      "Refreshed successfully",
      200,
    );
  } catch (error: unknown) {
    logger.error({ error }, "Error refreshing host");
    const msg =
      error instanceof Error ? error.message : "Error refreshing host";
    return fail(msg, 500);
  }
}
