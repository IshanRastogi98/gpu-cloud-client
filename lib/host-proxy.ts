import { db } from "@/lib/db";
import { hostNodes } from "@/drizzle/schema";
import { and, eq, gt, sql } from "drizzle-orm";
import { getMockResponse } from "@/lib/mocks/gpu.mock";
import { mintScopedToken } from "@/lib/jwt";

export const TUNNEL_URL_REGEX = /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/;

export function isValidTunnelUrl(url: string | null | undefined): url is string {
  return typeof url === "string" && TUNNEL_URL_REGEX.test(url);
}

export async function getOnlineHostUrl(): Promise<string | null> {
  const rows = await db
    .select({ url: hostNodes.tunnelUrl })
    .from(hostNodes)
    .where(
      and(
        eq(hostNodes.id, 1),
        eq(hostNodes.status, "online"),
        gt(hostNodes.lastSeen, sql`NOW() - INTERVAL '90 seconds'`),
      ),
    )
    .limit(1);
  const url = rows[0]?.url;
  return isValidTunnelUrl(url) ? url : null;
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
    .where(
      and(
        eq(hostNodes.id, 1),
        eq(hostNodes.status, "online"),
        gt(hostNodes.lastSeen, sql`NOW() - INTERVAL '90 seconds'`),
      ),
    )
    .limit(1);

  const rawUrl = rows[0]?.url;
  return {
    id: rows[0]?.id ?? 1,
    gpuName: rows[0]?.gpuName ?? "default",
    vramMb: rows[0]?.vramMb ?? 0,
    url: isValidTunnelUrl(rawUrl) ? rawUrl : null,
  };
}

export async function proxyToHost(
  path: string,
  options?: RequestInit,
): Promise<Response> {
  if (
    process.env.MOCK_GPU === "true" &&
    process.env.NODE_ENV !== "production"
  ) {
    return getMockResponse(path);
  }

  const tunnelUrl = await getOnlineHostUrl();
  if (!tunnelUrl) {
    return Response.json(
      { success: false, status: 503, message: "No GPU host online" },
      { status: 503 },
    );
  }

  const token = mintScopedToken(null, path.replace(/^\//, ""), 60);
  return fetch(`${tunnelUrl}${path}`, {
    ...options,
    headers: {
      ...options?.headers,
      Authorization: `Bearer ${token}`,
    },
  });
}
