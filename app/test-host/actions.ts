"use server";

import { hostNodes } from "@/drizzle/schema";
import { db } from "@/lib/db";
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
  // return fail("Error fetching hosts", 500, error);
}
