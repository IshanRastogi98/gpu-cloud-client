import { db } from "@/lib/db";
import { hostNodes } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { getMockResponse } from "@/lib/mocks/gpu.mock";

export async function getOnlineHostUrl(): Promise<string | null> {
  const rows = await db
    .select({ url: hostNodes.tunnelUrl })
    .from(hostNodes)
    .where(eq(hostNodes.status, "online"))
    .limit(1);
  return rows[0]?.url ?? null;
}
export async function getOnlineHostDetails(): Promise<{
  id: number;
  gpuName: string;
  vramMb: number;
  url: string | null;
}> {
  const rows = await db
    .select({
      id: hostNodes.id,
      gpuName: hostNodes.gpuName,
      vramMb: hostNodes.vramMb,
      url: hostNodes.tunnelUrl,
    })
    .from(hostNodes)
    .where(eq(hostNodes.status, "online"))
    .limit(1);
  return {
    id: rows[0]?.id ?? 1,
    gpuName: rows[0]?.gpuName ?? "default",
    vramMb: rows[0]?.vramMb ?? 0,
    url: rows[0]?.url ?? null,
  };
}

export async function proxyToHost(
  path: string,
  options?: RequestInit,
): Promise<Response> {
  if (process.env.MOCK_GPU === "true") {
    return getMockResponse(path);
  }

  const tunnelUrl = await getOnlineHostUrl();
  if (!tunnelUrl) {
    return Response.json(
      { success: false, status: 503, message: "No GPU host online" },
      { status: 503 },
    );
  }

  return fetch(`${tunnelUrl}${path}`, {
    ...options,
    headers: {
      ...options?.headers,
      Authorization: `Bearer ${process.env.AGENT_SECRET}`,
    },
  });
}
