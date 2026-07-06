"use server";

import { hostNodes } from "@/drizzle/schema";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { serializeObject } from "@/lib/utils";
import { ApiResponse, fail, ok } from "@/types";
import { HostNode } from "@/types/host_nodes";
import { desc } from "drizzle-orm";

export async function getHostsList(): Promise<ApiResponse<HostNode[]>> {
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
  } catch (error: any) {
    return fail(error.message ?? "Error fetching hosts", 500, error);
  }
}

export async function refreshHostStatus(
  tunnelUrl: string,
): Promise<ApiResponse<any>> {
  try {
    const { hostHttp } = await import("@/lib/host");

    // 1. health
    const healthRes = await hostHttp.get(`${tunnelUrl}/health`);
    const okStatus = healthRes.data?.ok ?? false;

    // 2. system
    const systemRes = await hostHttp.get(`${tunnelUrl}/system/`);
    const systemData = systemRes.data?.data;

    // 3. gpu
    const gpuInfoRes = await hostHttp.get(`${tunnelUrl}/gpu/info`);
    const gpuAvailRes = await hostHttp.get(`${tunnelUrl}/gpu/available`);
    let gpuInfo = null;
    let gpuAvailable = false;
    if (gpuInfoRes.status === 200 && gpuAvailRes.status === 200) {
      gpuInfo = gpuInfoRes.data?.data;
      gpuAvailable = gpuAvailRes.data?.data?.available ?? false;
    }

    // 4. containers
    let containers = null;
    try {
      const containersRes = await hostHttp.get(`${tunnelUrl}/containers`);
      if (containersRes.status === 200) {
        containers = containersRes.data?.data?.containers ?? [];
      }
    } catch (err: any) {
      if (err?.response?.status !== 501) {
        console.error("Error fetching containers:", err);
      }
    }
    const data = {
      ok: okStatus,
      system: systemData,
      gpuInfo,
      gpuAvailable,
      containers: containers as any[] | null,
    };

    return ok(
      {
        ...data,
      },
      "Refreshed successfully",
      200,
    );
  } catch (error: any) {
    logger.error({ error }, "Error refreshing host");
    return fail(error.message ?? "Error refreshing host", 500);
  }
}
